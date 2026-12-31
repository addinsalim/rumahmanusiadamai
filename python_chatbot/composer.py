"""Human-Like Bilingual Natural Language Composer (NLG) for RAG Responses."""

import re
from typing import Dict, List, Optional, Sequence, Tuple

from python_chatbot.nlp import detect_language, expand_query, lexical_overlap_score


def _detect_tone(user_message: str, language: str) -> Dict[str, str]:
    low = (user_message or "").lower()
    is_casual = bool(re.search(r"\b(kak|min|dong|gimana|ya|nih|sih|bro|sis|gan)\b", low))
    prefix = ""

    if re.search(r"\bassalam", low):
        prefix = "Wa'alaikumsalam warahmatullahi wabarakatuh. 🙏 "
    else:
        m = re.search(r"\bselamat\s+(pagi|siang|sore|malam)\b", low)
        if m:
            greet = m.group(1).capitalize()
            prefix = f"Selamat {greet}! 😊 "
        elif re.search(r"\b(sakit|darurat|bencana|korban|kesulitan|musibah)\b", low):
            prefix = "Semoga Allah mudahkan segala urusan Bapak/Ibu ya. 🙏 " if language == "id" else "I hope everything becomes easier for you soon. 🙏 "

    address = "Kak" if is_casual else "Bapak/Ibu"
    return {"prefix": prefix, "address": address, "tone": "casual" if is_casual else "polite"}


def _all_chunk_text(chunks: Sequence[Dict[str, object]]) -> str:
    return "\n\n".join(str(c.get("content") or "") for c in chunks)


def _extract_field(text: str, label_pattern: str) -> Optional[str]:
    m = re.search(rf"{label_pattern}\s*:\s*\**\s*([^\n]+)", text, re.I)
    if not m:
        return None
    return m.group(1).replace("**", "").strip().rstrip(".")


def _compose_bank_qris(user_msg: str, text: str, tone: Dict[str, str], lang: str) -> Optional[str]:
    has_bsi = "7383733288" in text
    has_qris = "ID1026657450502" in text
    if not (has_bsi or has_qris):
        return None

    addr = tone["address"]
    pref = tone["prefix"]
    wants_qris_only = "qris" in user_msg.lower() and not re.search(r"\b(norek|rekening|bsi|bank)\b", user_msg.lower())

    if lang == "en":
        if wants_qris_only:
            return (
                f"{pref}Sure! You can donate quickly by scanning our official **QRIS** "
                f"(**YYS RUMAH MANUSIA DAMAI**, NMID: **ID1026657450502**), available directly on each campaign page, "
                f"the donation form, and the Contact section.\n\n"
                f"Prefer a bank transfer? We also accept **Bank Syariah Indonesia (BSI)** at **7383733288** "
                f"(a.n. **Yayasan Rumah Manusia Damai**). Feel free to confirm after donating via WhatsApp **+62852 8489 6150**."
            )
        return (
            f"{pref}Of course! Here are our official donation channels under **Yayasan Rumah Manusia Damai**:\n\n"
            f"- **Bank Syariah Indonesia (BSI):** **7383733288**\n"
            f"- **Official QRIS:** **YYS RUMAH MANUSIA DAMAI** (**NMID: ID1026657450502**) — works with all mobile banking & e-wallets\n\n"
            f"Once transferred, you may confirm via Primary WhatsApp Admin **+62852 8489 6150** so our team can record your trust promptly."
        )

    if wants_qris_only:
        return (
            f"{pref}Dengan senang hati, {addr}! 😊 Untuk donasi lewat **QRIS Resmi** (**YYS RUMAH MANUSIA DAMAI**, "
            f"**NMID: ID1026657450502**), {addr} bisa langsung scan kode QRIS yang tersedia di halaman program, halaman campaign, "
            f"formulir donasi, atau bagian Kontak di beranda menggunakan semua aplikasi m-banking dan e-wallet.\n\n"
            f"Jika lebih nyaman transfer bank, tersedia juga rekening **BSI 7383733288** a.n. **Yayasan Rumah Manusia Damai**. "
            f"Setelah berdonasi, boleh konfirmasi ke WhatsApp Admin Utama **+62852 8489 6150** ya."
        )

    return (
        f"{pref}Dengan senang hati, {addr}! 😊 Untuk menyalurkan ZISWAF atau donasi kemanusiaan, "
        f"{addr} bisa menggunakan saluran resmi berikut:\n\n"
        f"- **Rekening BSI:** **7383733288** a.n. **Yayasan Rumah Manusia Damai**\n"
        f"- **QRIS Resmi:** **YYS RUMAH MANUSIA DAMAI** (**NMID: ID1026657450502**) — bisa di-scan dari m-banking atau e-wallet apa pun di halaman campaign maupun bagian Kontak\n\n"
        f"Nanti setelah transfer, {addr} bisa konfirmasi ke WhatsApp Admin Utama **+62852 8489 6150** supaya tercatat amanah ya. "
        f"Apakah ada program tertentu yang ingin {addr} tuju?"
    )


def _compose_contact_wa(text: str, tone: Dict[str, str], lang: str) -> Optional[str]:
    wa_main = "+62852 8489 6150" if "62852" in text or "8489 6150" in text else None
    wa_backup = "+62813 8983 2223" if "62813" in text or "8983 2223" in text else None
    if not wa_main:
        return None

    addr = tone["address"]
    pref = tone["prefix"]
    if lang == "en":
        return (
            f"{pref}Certainly! You can reach our foundation admin team directly via:\n\n"
            f"- **Primary WhatsApp Admin:** **{wa_main}**\n"
            + (f"- **Backup WhatsApp Admin:** **{wa_backup}**\n" if wa_backup else "")
            + "- **Official Email:** **yayasanrumada@gmail.com** (backup: **yayasanrumada26@gmail.com**)\n\n"
            "You can also type *\"speak to admin\"* right here if you'd like me to hand over this chat."
        )

    return (
        f"{pref}Tentu, {addr}! Tim Admin Yayasan Rumah Manusia Damai siap membantu melalui kontak resmi berikut:\n\n"
        f"- **WhatsApp Admin Utama:** **{wa_main}**\n"
        + (f"- **WhatsApp Admin Cadangan:** **{wa_backup}**\n" if wa_backup else "")
        + "- **Email Resmi:** **yayasanrumada@gmail.com** (cadangan: **yayasanrumada26@gmail.com**)\n\n"
        f"Silakan hubungi kapan saja ya, atau ketik *\"hubungi admin\"* jika {addr} ingin langsung terhubung dengan Admin di chat ini. 😊"
    )


def _compose_office_address(text: str, tone: Dict[str, str], lang: str) -> Optional[str]:
    pusat_m = re.search(r"Kantor Pusat[^:\n]*:\**\s*([^\n]+)", text, re.I)
    cabang_m = re.search(r"Kantor Cabang[^:\n]*:\**\s*([^\n]+)", text, re.I)
    if not (pusat_m or cabang_m):
        return None

    pusat = pusat_m.group(1).strip().rstrip(".") if pusat_m else "Jln. Madrasah 2 No. 28 B, RT 06 RW 10, Duren Sawit, Jakarta Timur 13440"
    cabang = cabang_m.group(1).strip().rstrip(".") if cabang_m else "Jln. H. Naman, Komplek DKI Blok Q2 No. 5, RT 014 RW 02, Pondok Kelapa, Duren Sawit, Jakarta Timur 13450"
    addr = tone["address"]
    pref = tone["prefix"]

    if lang == "en":
        return (
            f"{pref}Here are the official office locations of **Yayasan Rumah Manusia Damai**:\n\n"
            f"- **Head Office (Kantor Pusat):** {pusat}\n"
            f"- **Branch Office (Kantor Cabang):** {cabang}\n\n"
            "You can also open the interactive Google Maps direction in the **Kontak** section on our homepage."
        )

    return (
        f"{pref}Berikut lokasi kantor resmi Yayasan Rumah Manusia Damai yang bisa {addr} kunjungi:\n\n"
        f"- **Kantor Pusat:** {pusat}\n"
        f"- **Kantor Cabang:** {cabang}\n\n"
        f"Titik Google Maps-nya juga tersedia langsung di bagian **Kontak** pada halaman utama ya, {addr}. Apakah {addr} berencana berkunjung atau butuh kontak admin?"
    )


def _compose_leadership(user_msg: str, text: str, tone: Dict[str, str], lang: str) -> Optional[str]:
    role_pairs: List[Tuple[str, str]] = []
    for line in text.splitlines():
        m = re.match(r"^[-•]\s*\*\*([^:*]+):\*\*\s*(.+)$", line.strip())
        if m:
            role_pairs.append((m.group(1).strip(), m.group(2).strip()))
    if not role_pairs:
        return None

    low = user_msg.lower()
    addr = tone["address"]
    pref = tone["prefix"]

    # Check if user asked for specific roles (e.g., ketua pembina & ketua pengurus)
    asked_pembina = "pembina" in low
    asked_pengurus_or_ketua = bool(re.search(r"\b(ketua|pengurus)\b", low))
    asked_sekretaris = "sekretaris" in low
    asked_bendahara = "bendahara" in low
    asked_pengawas = "pengawas" in low
    asked_all = bool(re.search(r"\b(semua|lengkap|susunan|daftar|siapa saja)\b", low))

    ketua_pembina = next((n for r, n in role_pairs if r.lower() == "ketua pembina"), None)
    ketua_pengurus = next((n for r, n in role_pairs if r.lower() == "ketua"), None)

    if not asked_all and (asked_pembina or asked_pengurus_or_ketua or asked_sekretaris or asked_bendahara or asked_pengawas):
        highlights: List[str] = []
        if asked_pembina:
            for r, n in role_pairs:
                if "pembina" in r.lower():
                    highlights.append(f"- **{r}:** {n}")
        if asked_pengawas:
            for r, n in role_pairs:
                if "pengawas" in r.lower():
                    highlights.append(f"- **{r}:** {n}")
        if asked_pengurus_or_ketua or asked_sekretaris or asked_bendahara:
            for r, n in role_pairs:
                rl = r.lower()
                if rl == "ketua" and (asked_pengurus_or_ketua or ("pengurus" in low)):
                    highlights.append(f"- **Ketua Pengurus:** {n}")
                elif rl == "sekretaris" and (asked_sekretaris or ("pengurus" in low and "ketua" not in low)):
                    highlights.append(f"- **{r}:** {n}")
                elif rl == "bendahara" and (asked_bendahara or ("pengurus" in low and "ketua" not in low)):
                    highlights.append(f"- **{r}:** {n}")

        if highlights:
            intro = (
                f"{pref}Untuk pimpinan Yayasan Rumah Manusia Damai, "
                + (
                    f"**Ketua Pembina** dijabat oleh **{ketua_pembina}** dan **Ketua Pengurus** dijabat oleh **{ketua_pengurus}**.\n\n"
                    if (ketua_pembina and ketua_pengurus and asked_pembina and asked_pengurus_or_ketua)
                    else f"berikut data pengurus yang {addr} tanyakan:\n\n"
                )
            )
            return (
                intro
                + "\n".join(dict.fromkeys(highlights))
                + f"\n\nKalau {addr} ingin melihat susunan lengkap Pembina, Pengawas, dan Pengurus Harian, tinggal bilang saja ya!"
            )

    bullets = "\n".join(f"- **{r}:** {n}" for r, n in role_pairs)
    if lang == "en":
        return f"{pref}Here is the official leadership structure of **Yayasan Rumah Manusia Damai**:\n\n{bullets}"
    return (
        f"{pref}Berikut susunan pengurus resmi **Yayasan Rumah Manusia Damai**, {addr}:\n\n"
        f"{bullets}\n\n"
        "Semua pengurus terdaftar resmi pada Akta Pendirian dan SK Kemenkumham yayasan."
    )


def _compose_legalitas(text: str, tone: Dict[str, str], lang: str) -> Optional[str]:
    sk = _extract_field(text, r"Nomor SK Pengesahan")
    if not sk:
        m_sk = re.search(r"(AHU-\d+\.AH\.\d+\.\d+\.Tahun\s*\d{4})", text, re.I)
        sk = m_sk.group(1) if m_sk else None
    if not sk:
        return None

    tgl = _extract_field(text, r"Tanggal Penetapan") or "23 Oktober 2026"
    akta = _extract_field(text, r"Akta & Kedudukan")
    daftar = _extract_field(text, r"Daftar Yayasan")
    addr = tone["address"]
    pref = tone["prefix"]

    if lang == "en":
        return (
            f"{pref}**Yayasan Rumah Manusia Damai (RMD)** is officially registered as a legal Indonesian foundation "
            f"under Ministry of Law and Human Rights Decree **{sk}** (dated {tgl}).\n\n"
            + (f"- **Deed & Notary:** {akta}\n" if akta else "")
            + "\nAll official SK documents are also displayed openly in the **Legalitas** section on our homepage."
        )

    lines = [
        f"{pref}Alhamdulillah, Yayasan Rumah Manusia Damai (RMD) sudah berbadan hukum resmi sesuai **SK Kemenkumham RI Nomor {sk}** (ditetapkan tanggal **{tgl}**).",
        "",
    ]
    if daftar:
        lines.append(f"- **Daftar Yayasan:** {daftar}")
    if akta:
        lines.append(f"- **Akta & Notaris:** {akta}")
    lines.append(
        f"\nFoto dokumen legalitas resminya juga bisa {addr} lihat langsung di bagian **Legalitas** pada halaman utama website ya. 😊"
    )
    return "\n".join(lines)


def _compose_target_followup(user_msg: str, chunks: Sequence[Dict[str, object]], tone: Dict[str, str], lang: str) -> Optional[str]:
    low = user_msg.lower()
    if not re.search(r"\b(target|dana terkumpul|terkumpul|nominal target|funding goal)\b", low):
        return None

    for ch in chunks:
        c = str(ch.get("content") or "")
        if "Target Donasi:" not in c:
            continue
        title = _extract_field(c, r"Program Campaign") or str(ch.get("sourceTitle") or "").replace("Campaign Donasi:", "").strip()
        target = _extract_field(c, r"Target Donasi")
        collected = _extract_field(c, r"Dana Terkumpul Saat Ini") or "Rp 0"
        url = str(ch.get("sourceUrl") or "/#campaign")
        addr = tone["address"]
        pref = tone["prefix"]

        if lang == "en":
            return (
                f"{pref}For the **{title}** campaign, the current fundraising target is **{target}** "
                f"(with **{collected}** collected so far).\n\n"
                f"You can contribute via **{url}** using official QRIS or BSI transfer (**7383733288**)."
            )

        return (
            f"{pref}Untuk program **{title}**, target donasi yang dibutuhkan sebesar **{target}** "
            f"(saat ini dana terkumpul **{collected}**).\n\n"
            f"Kalau {addr} ingin ikut berdonasi atau berwakaf, bisa langsung klik halaman **{url}** atau melalui "
            f"**BSI 7383733288** / **QRIS Resmi** ya. 😊"
        )
    return None


def _compose_five_pillars(chunks: Sequence[Dict[str, object]], tone: Dict[str, str], lang: str) -> Optional[str]:
    addr = tone["address"]
    pref = tone["prefix"]

    for ch in chunks:
        c = str(ch.get("content") or "")
        if lang == "en" and "Main Programs" in c or "main programs" in c.lower():
            bullets = "\n".join(ln for ln in c.splitlines() if ln.strip().startswith("- "))
            if bullets:
                return (
                    f"{pref}Here are the **5 Main Programs** of **Yayasan Rumah Manusia Damai (RMD)**:\n\n"
                    f"{bullets}\n\n"
                    "Which program would you like to know more about or support today?"
                )
        if lang == "id" and "5 Pilar Program Utama" in c:
            bullets = "\n".join(ln for ln in c.splitlines() if ln.strip().startswith("- "))
            if bullets:
                return (
                    f"{pref}Alhamdulillah, Yayasan Rumah Manusia Damai menyalurkan amanah melalui **5 Pilar Program Utama**, yaitu:\n\n"
                    f"{bullets}\n\n"
                    f"Apakah ada salah satu pilar program yang ingin {addr} ketahui rincian kegiatannya atau ikut dukung?"
                )
    return None


def _clean_learned_or_raw_block(block: str) -> str:
    cleaned = re.sub(r"^Pertanyaan Donatur Terverifikasi \([^)]+\):\s*", "", block, flags=re.I)
    cleaned = re.sub(r"^Pertanyaan:\s*[^\n]+\n+", "", cleaned, flags=re.I)
    cleaned = re.sub(r"^Jawaban Resmi:\s*", "", cleaned, flags=re.I)
    cleaned = re.sub(r"^Program Campaign:\s*", "**Program Campaign:** ", cleaned, flags=re.I | re.M)
    return cleaned.strip()


def _compose_social_media(text: str, tone: Dict[str, str], lang: str) -> Optional[str]:
    ig_m = re.search(r"(https://(?:www\.)?instagram\.com/\S+)", text, re.I)
    tt_m = re.search(r"(https://(?:www\.)?tiktok\.com/\S+)", text, re.I)
    yt_m = re.search(r"(https://(?:www\.)?youtube\.com/\S+)", text, re.I)

    ig_url = ig_m.group(1).rstrip(").,") if ig_m else None
    tt_url = tt_m.group(1).rstrip(").,") if tt_m else None
    yt_url = yt_m.group(1).rstrip(").,") if yt_m else None
    if not (ig_url or tt_url or yt_url):
        return None

    addr = tone["address"]
    pref = tone["prefix"]
    if lang == "en":
        lines = [f"{pref}Sure! Feel free to follow the official social media accounts of **Yayasan Rumah Manusia Damai**:", ""]
        if ig_url:
            lines.append(f"- **Instagram (@yayasanrumada):** {ig_url}")
        if tt_url:
            lines.append(f"- **TikTok (@yayasan.rumah.man3):** {tt_url}")
        if yt_url:
            lines.append(f"- **YouTube (@rumadachannel):** {yt_url}")
        lines.append("\nWe regularly share field updates, Quran distribution activities, and humanitarian reports there.")
        return "\n".join(lines)

    lines = [f"{pref}Dengan senang hati, {addr}! 😊 Yuk ikuti kabar kegiatan dan penyaluran amanah Yayasan Rumah Manusia Damai lewat media sosial resmi kami:", ""]
    if ig_url:
        lines.append(f"- **Instagram (@yayasanrumada):** {ig_url}")
    if tt_url:
        lines.append(f"- **TikTok (@yayasan.rumah.man3):** {tt_url}")
    if yt_url:
        lines.append(f"- **YouTube (@rumadachannel):** {yt_url}")
    lines.append(f"\nLink lengkapnya juga bisa langsung {addr} klik di bagian **Kontak** atau *footer* website ya!")
    return "\n".join(lines)


def _compose_account_guide(user_msg: str, tone: Dict[str, str], lang: str) -> Optional[str]:
    low = user_msg.lower()
    if not re.search(r"\b(daftar|registrasi|register|bikin akun|buat akun|login|masuk|gmail|google|otp|verifikasi|lupa password|kata sandi|reset)\b", low):
        return None

    addr = tone["address"]
    pref = tone["prefix"]
    if lang == "en":
        return (
            f"{pref}Sure! Here is how to get started with your donor account:\n\n"
            "1. **Register (`/register`):** Fill in your full name, active email, WhatsApp/phone number, and password (min. 8 characters). A 6-digit OTP verification code will be sent to your email for `/verify-email`.\n"
            "2. **Sign In (`/login`):** Log in using your Email/Phone + Password or click **Continue with Google (Gmail)** for one-click access.\n\n"
            "Let me know if you run into any issues with verification or password reset (`/lupa-password`)!"
        )

    if re.search(r"\b(lupa password|kata sandi|reset)\b", low):
        return (
            f"{pref}Tenang saja, {addr}! 😊 Untuk mengatur ulang kata sandi, silakan buka halaman **/lupa-password** "
            "(atau klik *\"Lupa Password?\"* di halaman masuk), masukkan email atau nomor HP terdaftar, "
            "lalu masukkan kode OTP 6 digit yang dikirim ke email untuk membuat password baru."
        )

    return (
        f"{pref}Dengan senang hati, {addr}! 😊 Langkah mendaftar dan masuk akun donatur sangat mudah:\n\n"
        "1. **Daftar Akun (`/register`):** Isi nama lengkap, email aktif, nomor HP/WhatsApp, dan password (minimal 8 karakter). "
        "Setelah itu masukkan kode verifikasi 6 digit (**OTP**) yang dikirim ke email di halaman `/verify-email`.\n"
        "2. **Masuk / Login (`/login`):** Bisa pakai Email atau Nomor HP + Password, atau langsung klik **\"Lanjutkan dengan Akun Google\" (Gmail)**.\n\n"
        f"Kalau kode OTP belum masuk ke inbox atau butuh bantuan kendala akun, beri tahu saja ya, {addr}!"
    )


def compose_human_answer(
    user_message: str,
    context_chunks: Sequence[Dict[str, object]],
    language: str,
    learned_aliases: Optional[Dict[str, List[str]]] = None,
    history_context: str = "",
) -> str:
    if not context_chunks:
        return ""

    tone = _detect_tone(user_message, language)
    effective_low = f"{user_message} {history_context}".lower()
    raw_low = user_message.lower()
    combined_text = _all_chunk_text(context_chunks[:6])

    # 1. Focused human compositions for core donor intents
    if re.search(r"\b(5\s*pilar|lima\s*pilar|pilar\s*program|program\s*apa|main\s*programs?)\b", raw_low):
        res = _compose_five_pillars(context_chunks, tone, language)
        if res:
            return res

    if re.search(r"\b(rekening|norek|no rek|bsi|qris|nmid|transfer|trf|tf)\b", raw_low):
        res = _compose_bank_qris(user_message, combined_text, tone, language)
        if res:
            return res

    if re.search(r"\b(legalitas|legal|sk|kemenkumham|ahu|akta|notaris)\b", raw_low):
        res = _compose_legalitas(combined_text, tone, language)
        if res:
            return res

    if re.search(r"\b(alamat|lokasi|kantor|pusat|cabang|duren sawit|pondok kelapa|maps|office|address)\b", raw_low):
        res = _compose_office_address(combined_text, tone, language)
        if res:
            return res

    if re.search(r"\b(daftar|registrasi|register|bikin akun|buat akun|login|masuk|gmail|google|otp|verifikasi|lupa password|kata sandi|reset)\b", raw_low):
        res = _compose_account_guide(user_message, tone, language)
        if res:
            return res

    if re.search(r"\b(sosmed|sosial media|medsos|instagram|ig|tiktok|youtube|yt|channel)\b", raw_low):
        res = _compose_social_media(combined_text, tone, language)
        if res:
            return res

    if re.search(r"\b(whatsapp|wa|nomor admin|kontak|telepon|no hp|cs)\b", raw_low) or (
        re.search(r"\bemail\b", raw_low) and not re.search(r"\b(verifikasi|daftar|login|otp)\b", raw_low)
    ):
        if not re.search(r"\b(rekening|norek|bsi)\b", raw_low):
            res = _compose_contact_wa(combined_text, tone, language)
            if res:
                return res

    if re.search(r"\b(pengurus|pembina|pengawas|ketua|sekretaris|bendahara|pendiri)\b", raw_low):
        res = _compose_leadership(user_message, combined_text, tone, language)
        if res:
            return res

    if history_context or re.search(r"\b(target|dana terkumpul)\b", raw_low):
        res = _compose_target_followup(user_message, context_chunks, tone, language)
        if res:
            return res

    # 2. General conversational wrapper over top-scoring relevant block
    candidates: List[Tuple[float, int, str]] = []
    order = 0
    expanded_query, _ = expand_query(f"{user_message} {history_context}".strip(), learned_aliases)
    asks_list = bool(re.search(r"(apa saja|siapa saja|daftar|sebutkan|5 pilar|pilar|pengurus|what are|list)", raw_low))

    for chunk in list(context_chunks)[:6]:
        title_low = str(chunk.get("sourceTitle") or "").lower()
        blocks = [b.strip() for b in re.split(r"\n{2,}", str(chunk.get("content") or "")) if b.strip()]
        for block in blocks:
            if len(block) < 25 or block.lower() == title_low:
                continue
            if "\n" not in block and len(block) < 75 and ("—" in block or block.endswith(":")):
                continue
            lex_b = lexical_overlap_score(expanded_query, block, learned_aliases)
            lex_t = lexical_overlap_score(expanded_query, f"{chunk.get('sourceTitle', '')}\n{block}", learned_aliases)
            has_bullets = ("\n- " in block) or ("\n• " in block)
            list_bonus = 0.25 if (asks_list and has_bullets) else 0.0
            b_lang = detect_language(block, "id")
            lang_bonus = 0.16 if b_lang == language else -0.30
            rank = float(chunk.get("score") or 0.0) * 0.35 + lex_b * 0.45 + lex_t * 0.20 + list_bonus + lang_bonus
            candidates.append((rank, order, block))
            order += 1

    if not candidates:
        core = _clean_learned_or_raw_block(str(context_chunks[0].get("content") or ""))
        return f"{tone['prefix']}{core}"

    candidates.sort(key=lambda x: (-x[0], x[1]))
    top_text = _clean_learned_or_raw_block(candidates[0][2])

    # Avoid gluing secondary unrelated paragraphs unless very close and short
    parts = [top_text]
    if len(candidates) > 1 and candidates[1][0] >= candidates[0][0] * 0.85 and len(top_text) < 420:
        second = _clean_learned_or_raw_block(candidates[1][2])
        if second.lower() != top_text.lower() and len(top_text) + len(second) <= 950:
            parts.append(second)

    body = "\n\n".join(parts)
    addr = tone["address"]
    pref = tone["prefix"]

    if language == "en":
        intro = pref or "Happy to help! Here is what you need to know:\n\n"
        outro = "\n\nLet me know if you'd like any further details!"
        return f"{intro}{body}{outro}" if not body.startswith(intro) else body

    intro = pref or f"Dengan senang hati, {addr}! 😊 Berikut informasinya:\n\n"
    if pref:
        intro = f"{pref}Berikut informasinya ya, {addr}:\n\n"
    outro = f"\n\nSemoga membantu ya, {addr}. Jika ada hal lain yang ingin ditanyakan, silakan langsung tulis saja!"
    return f"{intro}{body}{outro}"
