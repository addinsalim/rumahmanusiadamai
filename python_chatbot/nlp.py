"""Bilingual (ID/EN) NLP, TF-IDF/BM25, trigram vectorization, and dynamic synonym expansion."""

from __future__ import annotations

import hashlib
import math
import re
from collections import Counter
from typing import Dict, Iterable, List, Sequence, Tuple

LOCAL_EMBEDDING_DIM = 384
LOCAL_EMBEDDING_MODEL = "python-hybrid-384"

STOP_WORDS = frozenset({
    "dan", "atau", "yang", "di", "ke", "dari", "untuk", "pada", "dengan", "adalah",
    "ini", "itu", "ada", "saya", "kami", "kita", "anda", "apa", "saja", "aja",
    "bagaimana", "gimana", "dimana", "mana", "berapa", "siapa", "kapan", "apakah",
    "cara", "caranya", "mau", "ingin", "bisa", "dong", "kah", "ya", "kak", "min",
    "minta", "tolong", "kasih", "tahu", "tau", "info", "infonya", "mohon", "coba",
    "the", "a", "an", "is", "are", "in", "on", "at", "to", "for", "of", "and",
    "or", "with", "what", "how", "where", "who",
})

BUILTIN_SYNONYMS: List[Tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(norek|no rek|rekening|rek|bank|bsi|syariah)\b", re.I),
     "rekening bank bsi 7383733288 transfer"),
    (re.compile(r"\b(tf|trf|bayar|pembayaran|metode|scan|barcode)\b", re.I),
     "transfer pembayaran qris rekening bsi"),
    (re.compile(r"\bqris\b", re.I),
     "qris scan barcode nmid yys rumah manusia damai pembayaran donasi"),
    (re.compile(r"\b(wa|watsap|whatsap|whatsapp|telp|telepon|no hp|kontak|cs|email)\b", re.I),
     "whatsapp admin kontak nomor telepon email resmi"),
    (re.compile(r"\b(sosmed|sosial media|medsos|instagram|ig|tiktok|youtube|yt|channel)\b", re.I),
     "media sosial resmi instagram yayasanrumada tiktok youtube rumadachannel"),
    (re.compile(r"\b(daftar|regis|registrasi|bikin akun|buat akun)\b", re.I),
     "daftar registrasi register akun donatur verifikasi otp email"),
    (re.compile(r"\b(login|masuk|sign in|signin|gmail|google)\b", re.I),
     "login masuk akun google gmail password"),
    (re.compile(r"\b(sandi|pw|pass|password|reset)\b", re.I),
     "password lupa reset kata sandi otp"),
    (re.compile(r"\b(verifikasi|otp|kode)\b", re.I),
     "verifikasi kode otp email 6 digit"),
    (re.compile(r"\b(alamat|lokasi|lok|kantor|pusat|cabang|maps|peta|duren sawit|pondok kelapa)\b", re.I),
     "alamat kantor pusat cabang lokasi duren sawit pondok kelapa"),
    (re.compile(r"\b(pengurus|pembina|pengawas|ketua|sekretaris|bendahara|pendiri|pimpinan)\b", re.I),
     "susunan pengurus pembina pengawas ketua sekretaris bendahara"),
    (re.compile(r"\b(legal|legalitas|izin|resmi|sk|kemenkumham|ahu|akta|notaris|bogor|warsyam)\b", re.I),
     "legalitas sk kemenkumham ahu akta notaris pitri warsyam bogor"),
    (re.compile(r"\b(5\s*pilar|lima\s*pilar|pilar\s*program|program\s*apa|daftar\s*program|programnya|bidang\s*apa|main\s*programs?)\b", re.I),
     "5 pilar program utama wakaf al quran air bersih pendidikan kesehatan sosial kemanusiaan"),
    (re.compile(r"\b(alquran|quran|mushaf|ponpes|manahijusadat|salimpaung|sumbar|sumatera barat)\b", re.I),
     "wakaf al quran mushaf santri ponpes manahijusadat salimpaung tanah datar"),
    (re.compile(r"\b(air|sumur|raumah|3t|pelosok)\b", re.I),
     "wakaf air bersih sumur raumah daerah 3t"),
    (re.compile(r"\b(transparan|transparansi|laporan|dana masuk|tersalurkan|audit)\b", re.I),
     "transparansi akuntabilitas laporan dana donasi penyaluran"),
    (re.compile(r"\b(donasi|sedekah|zakat|infaq|infak|wakaf|nyumbang|sumbang|ziswaf)\b", re.I),
     "donasi cara berdonasi campaign qris rekening bsi"),
]


def sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def normalize_text(text: str) -> str:
    cleaned = text.lower().replace("'", "").replace("’", "").replace("`", "")
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def tokenize(text: str) -> List[str]:
    norm = normalize_text(text)
    if not norm:
        return []
    return [
        w for w in norm.split(" ")
        if (len(w) >= 2 or w.isdigit()) and w not in STOP_WORDS
    ]


def expand_query(
    text: str,
    learned_aliases: Dict[str, List[str]] | None = None,
) -> Tuple[str, List[str]]:
    """Expand query using both domain synonyms and donor-learned term associations."""
    extras: List[str] = []
    matched_learned: List[str] = []

    for pattern, expansion in BUILTIN_SYNONYMS:
        if pattern.search(text):
            extras.append(expansion)

    if learned_aliases:
        tokens = set(tokenize(text))
        for tok in tokens:
            mapped = learned_aliases.get(tok)
            if mapped:
                addition = " ".join(mapped[:8])
                extras.append(addition)
                matched_learned.append(tok)

    combined = f"{text} {' '.join(extras)}".strip() if extras else text
    return combined, matched_learned


def detect_language(text: str, fallback: str = "id") -> str:
    lower = f" {text.lower()} "
    id_markers = (
        " apa ", " bagaimana ", " dimana ", " di mana ", " kapan ", " siapa ", " berapa ",
        " mengapa ", " kenapa ", " bisa ", " boleh ", " mau ", " ingin ", " cara ", " daftar ",
        " masuk ", " donasi ", " wakaf ", " yayasan ", " pengurus ", " alamat ", " kantor ",
        " rekening ", " program ", " bantuan ", " admin ", " terima kasih ", " tolong ",
        " halo ", " selamat ", " saya ", " kami ", " anda ", " yang ", " untuk ", " dengan ",
    )
    en_markers = (
        " what ", " how ", " where ", " when ", " who ", " why ", " which ", " can ", " could ",
        " would ", " please ", " hello ", " hi ", " help ", " about ", " donate ", " donation ",
        " foundation ", " program ", " programs ", " address ", " account ", " contact ",
        " speak ", " human ", " agent ", " thank you ", " thanks ", " the ", " is ", " are ", " i ",
    )
    id_score = sum(1 for m in id_markers if m in lower)
    en_score = sum(1 for m in en_markers if m in lower)
    if en_score > id_score:
        return "en"
    if id_score > en_score:
        return "id"
    return fallback if fallback in ("id", "en") else "id"


def _fnv1a_hash(feature: str, seed: int = 0) -> int:
    h = (2166136261 ^ seed) & 0xFFFFFFFF
    for ch in feature:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def generate_local_vector(text: str, dim: int = LOCAL_EMBEDDING_DIM) -> List[float]:
    vec = [0.0] * dim
    words = tokenize(text)
    for w in words:
        idx = _fnv1a_hash(f"w:{w}", 1) % dim
        sign = 1.0 if (_fnv1a_hash(f"s:{w}", 2) % 2 == 0) else -1.0
        vec[idx] += sign * 2.0

        padded = f"^{w}$"
        for i in range(max(0, len(padded) - 2)):
            gram = padded[i:i + 3]
            g_idx = _fnv1a_hash(f"g:{gram}", 3) % dim
            g_sign = 1.0 if (_fnv1a_hash(f"gs:{gram}", 4) % 2 == 0) else -1.0
            vec[g_idx] += g_sign * 0.7

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0.0:
        vec = [v / norm for v in vec]
    return vec


def cosine_similarity(a: Sequence[float], b: Sequence[float]) -> float:
    if not a or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    denom = na * nb
    return max(0.0, dot / denom) if denom > 0.0 else 0.0


def lexical_overlap_score(
    query: str,
    document: str,
    learned_aliases: Dict[str, List[str]] | None = None,
) -> float:
    raw_q_tokens = tokenize(query)
    if not raw_q_tokens:
        return 0.0
    expanded_query, _ = expand_query(query, learned_aliases)
    expanded_q_tokens = tokenize(expanded_query)
    doc_tokens = tokenize(document)
    if not doc_tokens:
        return 0.0

    doc_set = set(doc_tokens)

    def _ratio(q_toks: Sequence[str]) -> float:
        hits = 0.0
        for qt in q_toks:
            if qt in doc_set:
                hits += 1.0
            elif len(qt) >= 4 and any(dt.startswith(qt) or qt.startswith(dt) for dt in doc_set):
                hits += 0.65
        return min(1.0, hits / max(len(q_toks), 1))

    raw_ratio = _ratio(raw_q_tokens)
    exp_ratio = _ratio(expanded_q_tokens)
    return min(1.0, raw_ratio * 0.72 + exp_ratio * 0.28)


class BM25Scorer:
    """Lightweight BM25 ranker over active knowledge chunks."""

    def __init__(self, doc_texts: Sequence[str], k1: float = 1.5, b: float = 0.65) -> None:
        self.k1 = k1
        self.b = b
        self.doc_tokens: List[List[str]] = [tokenize(t) for t in doc_texts]
        self.doc_tfs: List[Counter[str]] = [Counter(toks) for toks in self.doc_tokens]
        self.n_docs = len(self.doc_tokens)
        self.avg_dl = (
            sum(len(t) for t in self.doc_tokens) / self.n_docs if self.n_docs > 0 else 1.0
        ) or 1.0

        df: Counter[str] = Counter()
        for toks in self.doc_tokens:
            for tok in set(toks):
                df[tok] += 1
        self.idf: Dict[str, float] = {
            tok: math.log(1.0 + (self.n_docs - freq + 0.5) / (freq + 0.5))
            for tok, freq in df.items()
        }

    def score_all(self, query: str, learned_aliases: Dict[str, List[str]] | None = None) -> List[float]:
        expanded, _ = expand_query(query, learned_aliases)
        q_tokens = tokenize(expanded)
        if not q_tokens or self.n_docs == 0:
            return [0.0] * self.n_docs

        raw_scores: List[float] = []
        for idx, tf_map in enumerate(self.doc_tfs):
            dl = len(self.doc_tokens[idx])
            score = 0.0
            for qt in set(q_tokens):
                tf = tf_map.get(qt, 0)
                if tf == 0:
                    continue
                idf = self.idf.get(qt, 0.25)
                denom = tf + self.k1 * (1.0 - self.b + self.b * (dl / self.avg_dl))
                score += idf * ((tf * (self.k1 + 1.0)) / max(denom, 1e-6))
            raw_scores.append(score)

        if not raw_scores:
            return [0.0] * self.n_docs
        # Smooth saturation normalization so a single accidental word never reaches 1.0
        return [min(1.0, s / (s + 4.0)) for s in raw_scores]


def chunk_text(
    raw_text: str,
    max_chars: int = 1400,
    overlap_chars: int = 120,
) -> List[Dict[str, object]]:
    clean = re.sub(r"\n{3,}", "\n\n", raw_text.replace("\r\n", "\n")).strip()
    if not clean:
        return []

    paragraphs = [p.strip() for p in re.split(r"\n{2,}", clean) if p.strip()]
    chunks: List[str] = []
    current = ""

    for p in paragraphs:
        candidate = f"{current}\n\n{p}".strip() if current else p
        if len(candidate) <= max_chars:
            current = candidate
        else:
            if current:
                chunks.append(current)
            if len(p) <= max_chars:
                raw_tail = current[-overlap_chars:] if current else ""
                first_sp = raw_tail.find(" ")
                tail = raw_tail[first_sp + 1:].strip() if first_sp >= 0 else ""
                use_overlap = (
                    bool(tail)
                    and len(tail) > 20
                    and not re.match(r"^[-•\d*]", p)
                    and len(tail) + len(p) + 2 <= max_chars
                )
                current = f"{tail}\n\n{p}" if use_overlap else p
            else:
                sub = ""
                for line in p.split("\n"):
                    line_cand = f"{sub}\n{line}".strip() if sub else line
                    if len(line_cand) <= max_chars:
                        sub = line_cand
                    else:
                        if sub:
                            chunks.append(sub.strip())
                        sub = line[:max_chars]
                current = sub.strip()

    if current:
        chunks.append(current)

    return [
        {
            "index": i,
            "content": c,
            "contentHash": sha256_hex(c),
            "tokenCount": max(1, math.ceil(len(c) / 4)),
        }
        for i, c in enumerate(chunks)
    ]
