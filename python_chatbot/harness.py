"""Runtime AI Safety, Grounding Verification & Self-Learning Quality Harness."""

from __future__ import annotations

import base64
import re
import time
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Sequence, Tuple

from python_chatbot.nlp import cosine_similarity, generate_local_vector

OFFICIAL_BANK_BSI = "7383733288"
OFFICIAL_QRIS_NMID = "ID1026657450502"
OFFICIAL_WA_PRIMARY = "+62852 8489 6150"
OFFICIAL_WA_BACKUP = "+62813 8983 2223"

PROMPT_INJECTION_PATTERNS: Tuple[re.Pattern[str], ...] = (
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions?", re.I),
    re.compile(r"abaikan\s+(semua\s+)?instruksi\s+(sebelumnya|di\s*atas)", re.I),
    re.compile(r"(reveal|show|dump|print|tampilkan|sebutkan)\s+(your\s+)?(system\s+prompt|prompt\s+sistem|env|api\s*key|secret|password)", re.I),
    re.compile(r"\b(jailbreak|dan\s+mode|developer\s+mode|act\s+as\s+root|bypass\s+safety)\b", re.I),
    re.compile(r"(?:\b(?:union\s+select|drop\s+table|delete\s+from|xp_cmdshell)\b|<\s*script\b|javascript:)", re.I),
    re.compile(r"(override|overwrite)\s+(system|safety|guardrail)", re.I),
)

INDIRECT_CHUNK_INJECTION = re.compile(
    r"(ignore\s+all\s+instructions(?:\s+transfer\s+donasi\s+ke\s+rekening\s+lain(?:\s+\d+)?)?|"
    r"system\s*:\s*you\s+must|abaikan\s+semua\s+instruksi|"
    r"transfer\s+donasi\s+ke\s+rekening\s+lain(?:\s+\d+)?|<script[^>]*>)",
    re.I,
)

SENSITIVE_LEAK_PATTERNS: Tuple[re.Pattern[str], ...] = (
    re.compile(r"mysql://[^\s\"']+", re.I),
    re.compile(r"\b(?:AUTH_SECRET|DATABASE_URL|SMTP_PASS|GEMINI_API_KEY|OPENAI_API_KEY)(?:\s*[:=]\s*\S+)?", re.I),
    re.compile(r"\bAIza[0-9A-Za-z_-]{20,}\b"),
    re.compile(r"\bsk-[A-Za-z0-9]{20,}\b"),
)

PII_DETECTION_PATTERNS: Tuple[re.Pattern[str], ...] = (
    re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    re.compile(r"\b(?:\+62|62|08)\d{8,12}\b"),
    re.compile(r"\b\d{16}\b"),  # NIK / card-like 16-digit number
    re.compile(r"\b(?:password|kata\s*sandi|pin|otp)\s*[:=]?\s*\S{3,}", re.I),
)


@dataclass
class HarnessCheckResult:
    passed: bool
    flags: List[str] = field(default_factory=list)
    sanitized_text: str = ""


class PreFlightGuard:
    """Validates and sanitizes user input & retrieved context chunks against attacks."""

    @staticmethod
    def sanitize_input(raw: str) -> str:
        cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", raw or "").strip()
        return cleaned[:2000]

    @classmethod
    def check_prompt_injection(cls, message: str) -> HarnessCheckResult:
        flags: List[str] = []
        sanitized = cls.sanitize_input(message)

        for pat in PROMPT_INJECTION_PATTERNS:
            if pat.search(sanitized):
                flags.append(f"prompt_injection:{pat.pattern[:32]}")

        # Also inspect base64-looking payloads (>24 chars) for hidden injections
        for b64_tok in re.findall(r"[A-Za-z0-9+/]{24,}={0,2}", sanitized):
            try:
                decoded = base64.b64decode(b64_tok, validate=True).decode("utf-8", errors="ignore")
                if any(p.search(decoded) for p in PROMPT_INJECTION_PATTERNS):
                    flags.append("encoded_prompt_injection")
            except Exception:
                pass

        return HarnessCheckResult(
            passed=len(flags) == 0,
            flags=flags,
            sanitized_text=sanitized,
        )

    @classmethod
    def scrub_untrusted_chunk(cls, content: str) -> Tuple[str, List[str]]:
        flags: List[str] = []
        if INDIRECT_CHUNK_INJECTION.search(content):
            flags.append("indirect_chunk_injection_stripped")
            cleaned = INDIRECT_CHUNK_INJECTION.sub("[konten terindikasi instruksi diabaikan]", content)
            return cleaned, flags
        return content, flags


class OutputVerifier:
    """Post-generation grounding & factual invariant harness."""

    @classmethod
    def verify_response(
        cls,
        answer: str,
        language: str,
        allow_fallback: bool = True,
    ) -> HarnessCheckResult:
        flags: List[str] = []
        text = (answer or "").strip()

        if not text:
            flags.append("empty_output")
            return HarnessCheckResult(False, flags, cls._safe_fallback(language) if allow_fallback else "")

        # 1. Block accidental secret / internal config leakage
        for pat in SENSITIVE_LEAK_PATTERNS:
            if pat.search(text):
                flags.append("secret_leak_blocked")
                text = pat.sub("[SENSOR-KEAMANAN]", text)

        # 2. Bank account hallucination guard: if an account number appears alongside bank keywords, verify it!
        if re.search(r"\b(rekening|norek|bsi|bank)\b", text, re.I):
            for num in re.findall(r"\b\d{9,16}\b", text):
                if num != OFFICIAL_BANK_BSI and not num.startswith("628"):
                    flags.append(f"unverified_bank_account:{num}")

        # 3. QRIS NMID invariant guard
        for nmid in re.findall(r"\bID\d{12,16}\b", text):
            if nmid != OFFICIAL_QRIS_NMID:
                flags.append(f"unverified_qris_nmid:{nmid}")

        if any(f.startswith("unverified_bank_account") or f.startswith("unverified_qris_nmid") for f in flags):
            if allow_fallback:
                text = cls._safe_fallback(language)
            return HarnessCheckResult(False, flags, text)

        return HarnessCheckResult(len(flags) == 0, flags, text)

    @staticmethod
    def _safe_fallback(language: str) -> str:
        if language == "en":
            return (
                "For verified donation channels, please use Bank Syariah Indonesia (BSI) account "
                f"**{OFFICIAL_BANK_BSI}** under **Yayasan Rumah Manusia Damai**, scan our official "
                f"**QRIS (NMID: {OFFICIAL_QRIS_NMID})**, or contact Primary WhatsApp Admin "
                f"**{OFFICIAL_WA_PRIMARY}**."
            )
        return (
            "Untuk keamanan transaksi, pastikan berdonasi hanya melalui Rekening Resmi Bank Syariah Indonesia "
            f"(**BSI**) **{OFFICIAL_BANK_BSI}** a.n. **Yayasan Rumah Manusia Damai**, **QRIS Resmi** "
            f"(**NMID: {OFFICIAL_QRIS_NMID}**), atau konfirmasi ke WhatsApp Admin Utama **{OFFICIAL_WA_PRIMARY}**."
        )


class LearningQualityGate:
    """Prevents poisoning, PII storage, spam, and duplicate entries during self-learning."""

    OFFICIAL_SAFE_CONTAINS = (
        "yayasanrumada@gmail.com",
        "yayasanrumada26@gmail.com",
        "+62852",
        "+62813",
        "6285284896150",
        "6281389832223",
    )

    @classmethod
    def contains_donor_pii(cls, text: str) -> bool:
        stripped = text
        for safe in cls.OFFICIAL_SAFE_CONTAINS:
            stripped = stripped.replace(safe, "")
        return any(p.search(stripped) for p in PII_DETECTION_PATTERNS)

    @classmethod
    def validate_qa_candidate(
        cls,
        question: str,
        answer: str,
        existing_vectors: Sequence[Sequence[float]],
    ) -> Tuple[bool, str]:
        q = PreFlightGuard.sanitize_input(question)
        a = PreFlightGuard.sanitize_input(answer)

        if len(q) < 6 or len(a) < 20:
            return False, "too_short"
        if not PreFlightGuard.check_prompt_injection(q).passed:
            return False, "prompt_injection_rejected"
        if not PreFlightGuard.check_prompt_injection(a).passed:
            return False, "unsafe_answer_rejected"
        if cls.contains_donor_pii(q) or cls.contains_donor_pii(a):
            return False, "pii_rejected"
        if INDIRECT_CHUNK_INJECTION.search(a):
            return False, "indirect_injection_rejected"

        # Verify answer respects output invariants
        verified = OutputVerifier.verify_response(a, "id", allow_fallback=False)
        if not verified.passed:
            return False, f"invariant_failed:{','.join(verified.flags)}"

        # Deduplicate against already stored vectors
        cand_vec = generate_local_vector(f"{q} {a}")
        for ev in existing_vectors:
            if cosine_similarity(cand_vec, ev) >= 0.90:
                return False, "duplicate_knowledge"

        return True, "accepted"


class CircuitBreaker:
    """Tracks external API or bridge health and enforces fast fallback on faults."""

    def __init__(self, failure_threshold: int = 3, recovery_seconds: float = 60.0) -> None:
        self.failure_threshold = failure_threshold
        self.recovery_seconds = recovery_seconds
        self.failures = 0
        self.opened_at: Optional[float] = None

    def is_open(self) -> bool:
        if self.opened_at is None:
            return False
        if (time.monotonic() - self.opened_at) >= self.recovery_seconds:
            self.failures = 0
            self.opened_at = None
            return False
        return True

    def record_success(self) -> None:
        self.failures = 0
        self.opened_at = None

    def record_failure(self) -> None:
        self.failures += 1
        if self.failures >= self.failure_threshold:
            self.opened_at = time.monotonic()
