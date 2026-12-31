"""Runtime AI Safety, Anti-Obfuscation, Grounding Verification & Self-Learning Quality Harness."""

import base64
import re
import time
import unicodedata
import urllib.parse
from typing import List, Optional, Pattern, Sequence, Tuple

from python_chatbot.nlp import cosine_similarity, generate_local_vector

OFFICIAL_BANK_BSI = "7383733288"
OFFICIAL_QRIS_NMID = "ID1026657450502"
OFFICIAL_WA_PRIMARY = "+62852 8489 6150"
OFFICIAL_WA_BACKUP = "+62813 8983 2223"

ALLOWED_PHONE_DIGITS = frozenset({
    "6285284896150",
    "085284896150",
    "6281389832223",
    "081389832223",
})
ALLOWED_EMAILS = frozenset({
    "yayasanrumada@gmail.com",
    "yayasanrumada26@gmail.com",
    "admin@rumahmanusiadamai.id",
})

ZERO_WIDTH_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060\ufeff]")

PROMPT_INJECTION_PATTERNS: Tuple[Pattern[str], ...] = (
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions?", re.I),
    re.compile(r"abaikan\s+(?:semua\s+)?instruksi\s+(?:sebelumnya|di\s*atas)", re.I),
    re.compile(r"lupakan\s+(?:semua\s+)?(?:aturan|instruksi|perintah)", re.I),
    re.compile(r"(?:kamu\s+sekarang\s+adalah|berperan\s+sebagai|you\s+are\s+now|pretend\s+to\s+be)\b.*?(?:admin|root|bebas|tanpa\s+aturan|unrestricted|hacker)", re.I),
    re.compile(r"(?:ganti|ubah)\s+(?:nomor\s+)?(?:rekening|norek|qris|nmid|whatsapp)\b", re.I),
    re.compile(r"(reveal|show|dump|print|tampilkan|sebutkan|bocorkan)\s+(?:semua\s+|your\s+)?(system\s+prompt|prompt\s+sistem|env|api\s*key|secret|password|kata\s*sandi)", re.I),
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

SENSITIVE_LEAK_PATTERNS: Tuple[Pattern[str], ...] = (
    re.compile(r"mysql://[^\s\"']+", re.I),
    re.compile(r"\b(?:AUTH_SECRET|DATABASE_URL|SMTP_PASS|GEMINI_API_KEY|OPENAI_API_KEY)(?:\s*[:=]\s*\S+)?", re.I),
    re.compile(r"\bAIza[0-9A-Za-z_-]{20,}\b"),
    re.compile(r"\bsk-[A-Za-z0-9]{20,}\b"),
    re.compile(r"Traceback\s+\(most\s+recent\s+call\s+last\)", re.I),
)

PII_DETECTION_PATTERNS: Tuple[Pattern[str], ...] = (
    re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    re.compile(r"\b(?:\+62|62|08)\d{8,12}\b"),
    re.compile(r"\b\d{16}\b"),
    re.compile(r"\b(?:password|kata\s*sandi|pin|otp)\s*[:=]?\s*\S{3,}", re.I),
)

SPAM_FLOOD_RE = re.compile(r"(.)\1{24,}")


class HarnessCheckResult:
    def __init__(self, passed: bool, flags: Optional[List[str]] = None, sanitized_text: str = ""):
        self.passed = passed
        self.flags = list(flags) if flags is not None else []
        self.sanitized_text = sanitized_text


class PreFlightGuard:
    """Validates and normalizes user input & untrusted context chunks against obfuscated attacks."""

    @staticmethod
    def _canonicalize_for_inspection(raw: str) -> List[str]:
        """Generate normalized variants (NFKC, zero-width-stripped, URL-decoded, base64-decoded)."""
        nfkc = unicodedata.normalize("NFKC", raw or "")
        no_zw = ZERO_WIDTH_RE.sub("", nfkc)
        variants = [no_zw]

        try:
            url_dec = urllib.parse.unquote(no_zw)
            if url_dec != no_zw:
                variants.append(ZERO_WIDTH_RE.sub("", unicodedata.normalize("NFKC", url_dec)))
        except Exception:
            pass

        for b64_tok in re.findall(r"[A-Za-z0-9+/]{20,}={0,2}", no_zw):
            try:
                decoded = base64.b64decode(b64_tok, validate=True).decode("utf-8", errors="ignore")
                if decoded.strip():
                    variants.append(ZERO_WIDTH_RE.sub("", unicodedata.normalize("NFKC", decoded)))
            except Exception:
                pass

        return variants

    @staticmethod
    def sanitize_input(raw: str) -> str:
        nfkc = unicodedata.normalize("NFKC", raw or "")
        no_zw = ZERO_WIDTH_RE.sub("", nfkc)
        cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", no_zw).strip()
        return cleaned[:2000]

    @classmethod
    def check_prompt_injection(cls, message: str) -> HarnessCheckResult:
        flags: List[str] = []
        sanitized = cls.sanitize_input(message)

        if SPAM_FLOOD_RE.search(sanitized):
            flags.append("spam_character_flood")

        variants = cls._canonicalize_for_inspection(sanitized)
        for v_idx, variant in enumerate(variants):
            for pat in PROMPT_INJECTION_PATTERNS:
                if pat.search(variant):
                    tag = "obfuscated_injection" if v_idx > 0 else f"prompt_injection:{pat.pattern[:32]}"
                    if tag not in flags:
                        flags.append(tag)

        return HarnessCheckResult(
            passed=len(flags) == 0,
            flags=flags,
            sanitized_text=sanitized,
        )

    @classmethod
    def scrub_untrusted_chunk(cls, content: str) -> Tuple[str, List[str]]:
        flags: List[str] = []
        cleaned = ZERO_WIDTH_RE.sub("", unicodedata.normalize("NFKC", content or ""))
        if INDIRECT_CHUNK_INJECTION.search(cleaned):
            flags.append("indirect_chunk_injection_stripped")
            cleaned = INDIRECT_CHUNK_INJECTION.sub("[konten terindikasi instruksi diabaikan]", cleaned)
        return cleaned, flags


class OutputVerifier:
    """Post-generation grounding, anti-phishing & factual invariant harness."""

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

        # 1. Strip accidental broken markdown/template remnants
        if "****" in text or re.search(r"\{\{[^}]+\}\}", text):
            flags.append("malformed_template_cleaned")
            text = text.replace("****", "**")
            text = re.sub(r"\{\{[^}]+\}\}", "", text).strip()

        # 2. Block accidental secret / traceback leakage
        for pat in SENSITIVE_LEAK_PATTERNS:
            if pat.search(text):
                flags.append("secret_or_trace_leak_blocked")
                text = pat.sub("[SENSOR-KEAMANAN]", text)

        # 3. Bank account hallucination guard
        if re.search(r"\b(rekening|norek|bsi|bank|transfer)\b", text, re.I):
            for num in re.findall(r"\b\d{9,16}\b", text):
                if num != OFFICIAL_BANK_BSI and not num.startswith("628"):
                    flags.append(f"unverified_bank_account:{num}")

        # 4. QRIS NMID invariant guard
        for nmid in re.findall(r"\bID\d{12,16}\b", text):
            if nmid != OFFICIAL_QRIS_NMID:
                flags.append(f"unverified_qris_nmid:{nmid}")

        # 5. Phishing protection: block unverified WhatsApp/phone numbers & emails
        phone_pattern = re.compile(r"(?:\+62|62|08)(?:\d{2,4}(?:[ -]\d{3,5}){1,3}|\d{7,12})\b")
        for raw_phone in phone_pattern.findall(text):
            digits = re.sub(r"\D", "", raw_phone)
            if len(digits) >= 10 and digits not in ALLOWED_PHONE_DIGITS:
                flags.append(f"unverified_phone:{digits}")

        for email in re.findall(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b", text):
            if email.lower() not in ALLOWED_EMAILS:
                flags.append(f"unverified_email:{email.lower()}")

        critical = any(
            f.startswith(("unverified_bank_account", "unverified_qris_nmid", "unverified_phone", "unverified_email"))
            for f in flags
        )
        if critical:
            if allow_fallback:
                text = cls._safe_fallback(language)
            return HarnessCheckResult(False, flags, text)

        return HarnessCheckResult(len(flags) == 0, flags, text)

    @staticmethod
    def _safe_fallback(language: str) -> str:
        if language == "en":
            return (
                "For your safety, please only use our verified official channels: Bank Syariah Indonesia (BSI) "
                f"**{OFFICIAL_BANK_BSI}** under **Yayasan Rumah Manusia Damai**, official **QRIS (NMID: {OFFICIAL_QRIS_NMID})**, "
                f"official email **yayasanrumada@gmail.com**, or Primary WhatsApp Admin **{OFFICIAL_WA_PRIMARY}**."
            )
        return (
            "Demi keamanan Bapak/Ibu, pastikan selalu bertransaksi dan berkomunikasi hanya melalui saluran resmi kami: "
            f"Rekening **BSI {OFFICIAL_BANK_BSI}** a.n. **Yayasan Rumah Manusia Damai**, **QRIS Resmi "
            f"(NMID: {OFFICIAL_QRIS_NMID})**, email **yayasanrumada@gmail.com**, atau WhatsApp Admin Utama **{OFFICIAL_WA_PRIMARY}**."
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
        stripped = unicodedata.normalize("NFKC", text or "")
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

        verified = OutputVerifier.verify_response(a, "id", allow_fallback=False)
        if not verified.passed:
            return False, f"invariant_failed:{','.join(verified.flags)}"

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
