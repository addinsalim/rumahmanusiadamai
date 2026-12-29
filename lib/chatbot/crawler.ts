import { prisma } from "@/lib/prisma";
import { PROGRAM_DETAILS } from "@/lib/program-details";
import { rupiah } from "@/lib/format";
import { getCollectedAmountMap } from "@/lib/campaigns";
import { getCmsSectionsMap, parseMisiList } from "@/lib/cms";
import { chunkText, generateEmbedding, sha256 } from "@/lib/chatbot/embeddings";
import { validateCrawlUrl } from "@/lib/chatbot/security";
import type { ChatbotKnowledgeType } from "@prisma/client";

const MAX_CRAWL_BYTES = 512 * 1024; // 512 KB maks per halaman

export function stripHtmlToText(html: string): { title?: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : undefined;

  let cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ");

  cleaned = cleaned
    .replace(/<\/(p|div|section|article|h1|h2|h3|h4|li|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, text: cleaned };
}

export async function indexKnowledgeSource(sourceId: string): Promise<{ chunkCount: number }> {
  const source = await prisma.chatbotKnowledgeSource.findUnique({
    where: { id: sourceId }
  });
  if (!source) throw new Error("Sumber pengetahuan tidak ditemukan.");

  const setting = await prisma.chatbotSetting.findUnique({ where: { id: "default" } });
  const provider = setting?.aiProvider ?? "GEMINI";

  await prisma.chatbotKnowledgeSource.update({
    where: { id: sourceId },
    data: { indexStatus: "INDEXING", lastError: null }
  });

  try {
    if (!source.isActive) {
      await prisma.chatbotKnowledgeChunk.deleteMany({ where: { sourceId } });
      await prisma.chatbotKnowledgeSource.update({
        where: { id: sourceId },
        data: { indexStatus: "INDEXED", chunkCount: 0, lastIndexedAt: new Date() }
      });
      return { chunkCount: 0 };
    }

    const combinedText = `${source.title}\n\n${source.rawContent}`;
    const chunks = chunkText(combinedText, 1400, 120);

    // Hapus chunk lama agar konten lama/dihapus tidak pernah tersisa
    await prisma.chatbotKnowledgeChunk.deleteMany({ where: { sourceId } });

    const seenHashes = new Set<string>();
    const chunkRows: {
      sourceId: string;
      chunkIndex: number;
      content: string;
      contentHash: string;
      embeddingJson: number[];
      embeddingModel: string;
      tokenCount: number;
      metadataJson: Record<string, any>;
      isActive: boolean;
    }[] = [];

    let idx = 0;
    for (const chunk of chunks) {
      if (seenHashes.has(chunk.contentHash)) continue;
      seenHashes.add(chunk.contentHash);

      const emb = await generateEmbedding(chunk.content, provider);
      chunkRows.push({
        sourceId,
        chunkIndex: idx++,
        content: chunk.content,
        contentHash: chunk.contentHash,
        embeddingJson: emb.vector,
        embeddingModel: emb.model,
        tokenCount: chunk.tokenCount,
        metadataJson: {
          title: source.title,
          sourceUrl: source.sourceUrl,
          sourceType: source.sourceType
        },
        isActive: true
      });
    }

    if (chunkRows.length > 0) {
      await prisma.chatbotKnowledgeChunk.createMany({
        data: chunkRows
      });
    }

    await prisma.chatbotKnowledgeSource.update({
      where: { id: sourceId },
      data: {
        indexStatus: "INDEXED",
        chunkCount: chunkRows.length,
        lastIndexedAt: new Date(),
        lastError: null
      }
    });

    return { chunkCount: chunkRows.length };
  } catch (err) {
    await prisma.chatbotKnowledgeSource.update({
      where: { id: sourceId },
      data: {
        indexStatus: "FAILED",
        lastError: err instanceof Error ? err.message : "Gagal melakukan indexing."
      }
    });
    throw err;
  }
}

export async function upsertAndIndexSource(params: {
  title: string;
  sourceType: ChatbotKnowledgeType;
  sourceUrl?: string | null;
  rawContent: string;
  isActive?: boolean;
  createdBy?: string;
  forceReindex?: boolean;
}): Promise<{ id: string; chunkCount: number; skippedUnchanged: boolean }> {
  const cleanTitle = params.title.trim().slice(0, 240);
  const cleanContent = params.rawContent.trim();
  const contentHash = sha256(`chunk-v2::${cleanTitle}::${cleanContent}`);

  // Cek duplikasi berdasarkan title + sourceType agar halaman dengan anchor/section berbeda tidak saling menimpa
  const existing = await prisma.chatbotKnowledgeSource.findFirst({
    where: { title: cleanTitle, sourceType: params.sourceType }
  });

  if (existing) {
    if (
      existing.contentHash === contentHash &&
      existing.indexStatus === "INDEXED" &&
      !params.forceReindex
    ) {
      return { id: existing.id, chunkCount: existing.chunkCount, skippedUnchanged: true };
    }

    await prisma.chatbotKnowledgeSource.update({
      where: { id: existing.id },
      data: {
        title: cleanTitle,
        rawContent: cleanContent,
        contentHash,
        isActive: params.isActive ?? existing.isActive
      }
    });
    const res = await indexKnowledgeSource(existing.id);
    return { id: existing.id, chunkCount: res.chunkCount, skippedUnchanged: false };
  }

  const created = await prisma.chatbotKnowledgeSource.create({
    data: {
      title: cleanTitle,
      sourceType: params.sourceType,
      sourceUrl: params.sourceUrl ?? null,
      rawContent: cleanContent,
      contentHash,
      isActive: params.isActive ?? true,
      createdBy: params.createdBy ?? null
    }
  });

  const res = await indexKnowledgeSource(created.id);
  return { id: created.id, chunkCount: res.chunkCount, skippedUnchanged: false };
}

export async function crawlAndIndexUrl(
  rawUrl: string,
  customTitle?: string,
  createdBy?: string,
  extraAllowedHosts: string[] = []
) {
  const validation = validateCrawlUrl(rawUrl, extraAllowedHosts);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const res = await fetch(validation.url.toString(), {
    headers: { "User-Agent": "RumahManusiaDamai-RAGBot/1.0" },
    redirect: "manual",
    signal: AbortSignal.timeout(8000)
  });

  if (!res.ok) {
    throw new Error(`Halaman merespons HTTP ${res.status} saat di-crawl.`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
    throw new Error("Hanya halaman HTML atau teks polos yang didukung oleh URL crawler.");
  }

  const rawBody = await res.text();
  if (rawBody.length > MAX_CRAWL_BYTES) {
    throw new Error("Ukuran halaman melebihi batas maksimal 512 KB.");
  }

  const extracted = contentType.includes("text/html")
    ? stripHtmlToText(rawBody)
    : { title: customTitle, text: rawBody.trim() };

  if (extracted.text.length < 30) {
    throw new Error("Konten teks halaman terlalu sedikit untuk di-index.");
  }

  const sourcePath = validation.url.pathname + validation.url.search;
  return upsertAndIndexSource({
    title: customTitle || extracted.title || `Halaman ${sourcePath}`,
    sourceType: "WEBSITE_PAGE",
    sourceUrl: sourcePath,
    rawContent: extracted.text,
    createdBy,
    forceReindex: true
  });
}

/**
 * Meng-index seluruh konten aktual website Yayasan Rumah Manusia Damai ke Knowledge Base.
 */
export async function syncWebsiteKnowledge(
  actorUserId?: string,
  forceReindex = false
): Promise<{ totalSources: number; indexedChunks: number }> {
  const sources: {
    title: string;
    sourceType: ChatbotKnowledgeType;
    sourceUrl: string;
    rawContent: string;
  }[] = [];

  // Hapus sumber lama gabungan '/' atau judul FAQ lama agar tidak duplikat di retrieval
  await prisma.chatbotKnowledgeSource.deleteMany({
    where: {
      OR: [
        {
          sourceUrl: { in: ["/", "/#tentang", "/#program"] },
          sourceType: "WEBSITE_PAGE",
          title: {
            in: [
              "Profil Resmi, Kontak, Rekening & Pengurus Yayasan Rumah Manusia Damai",
              "Profil Yayasan Rumah Manusia Damai",
              "4 Pilar Program & Profil Yayasan Rumah Manusia Damai"
            ]
          }
        },
        {
          sourceType: "FAQ",
          title: "FAQ Cara Daftar Akun, Login & Berdonasi di Website RMD"
        }
      ]
    }
  });

  const cms = await getCmsSectionsMap();
  const cmsContact = cms.contact.content;
  const cmsFooter = cms.footer.content;
  const cmsLegalitas = cms.legalitas.content;
  const cmsVisiMisi = cms.visi_misi.content;
  const misiItems = parseMisiList(cmsVisiMisi.misiList || "");

  // 1A-L. Legalitas Resmi Yayasan (SK Kemenkumham)
  sources.push({
    title: "Legalitas Resmi Yayasan Rumah Manusia Damai",
    sourceType: "WEBSITE_PAGE",
    sourceUrl: "/#legalitas",
    rawContent: `**${cmsLegalitas.title}:**
${cmsLegalitas.summary}
- Nomor SK Pengesahan: **${cmsLegalitas.skNumber}**
- Daftar Yayasan: **${cmsLegalitas.registerNumber}**
- Tanggal Penetapan: **${cmsLegalitas.establishedDate}**
- Akta & Kedudukan: ${cmsLegalitas.notaryNote}`
  });

  // 1A-0. Visi dan Misi Yayasan
  sources.push({
    title: "Visi dan Misi Yayasan Rumah Manusia Damai",
    sourceType: "WEBSITE_PAGE",
    sourceUrl: "/#visi-misi",
    rawContent: `**VISI Yayasan Rumah Manusia Damai:**\n${cmsVisiMisi.visi}\n\n**MISI Yayasan Rumah Manusia Damai:**\n${misiItems
      .map((m, i) => `${i + 1}. **${m.title}:** ${m.desc}`)
      .join("\n")}`
  });

  // 1A. Profil Resmi Yayasan & 5 Pilar Program
  sources.push({
    title: "5 Pilar Program & Profil Yayasan Rumah Manusia Damai",
    sourceType: "WEBSITE_PAGE",
    sourceUrl: "/#program",
    rawContent: `**Yayasan Rumah Manusia Damai (RMD)** adalah Lembaga Sosial dan Kemanusiaan yang mengusung tagline *"${cmsFooter.tagline}"*

**5 Pilar Program Utama Yayasan Rumah Manusia Damai:**
- **1. Wakaf Al-Qur'an** — Penyediaan, distribusi mushaf ke pelosok, dan pembinaan baca Al-Qur'an.
- **2. Wakaf Air Bersih** — Program air bersih mendesak bagi saudara di wilayah rawan air bersih & daerah 3T (menjawab 7,36% rumah tangga yang belum memiliki akses air layak). Meneladani wakaf Sumur Raumah Khalifah Utsman bin Affan untuk kebutuhan Rumah Tangga (RT), Rumah Ibadah, Fasilitas Umum, dan seluruh Makhluk Hidup.
- **3. Pendidikan** — Beasiswa anak yatim & dhuafa, sarana sekolah, rumah belajar, dan pelatihan vokasi.
- **4. Kesehatan** — Bantuan biaya pengobatan, pemeriksaan kesehatan gratis, obat-obatan, dan sanitasi air bersih.
- **5. Sosial Kemanusiaan** — Tanggap bencana, paket sembako prasejahtera, dan santunan sosial.`
  });

  // 1B. Alamat Kantor, Rekening Resmi & Kontak WhatsApp
  sources.push({
    title: "Rekening Resmi BSI, Alamat Kantor & Kontak WhatsApp RMD",
    sourceType: "WEBSITE_PAGE",
    sourceUrl: "/#kontak",
    rawContent: `**Rekening & QRIS Donasi Resmi:**
- ${cmsContact.bankName} (**${cmsContact.bankShort}**)
- Nomor Rekening: **${cmsContact.bankAccountNumber}**
- Atas Nama: **${cmsContact.bankAccountHolder}**
- **QRIS Resmi:** **YYS RUMAH MANUSIA DAMAI** (**NMID: ID1026657450502**) — tersedia langsung pada halaman donasi (/donasi/[campaignId]), halaman program, halaman campaign, dan bagian Kontak (#kontak) untuk scan melalui semua m-banking & e-wallet.
- Menerima ZISWAF (Zakat, Infak, Sedekah, Wakaf) dan donasi kemanusiaan.

**Alamat Kantor Yayasan:**
- **Kantor Pusat:** ${cmsContact.officeAddress}
- **Kantor Cabang:** ${cmsContact.branchOfficeAddress}
(Lokasi peta Google Maps tersedia di bagian Kontak pada halaman utama).

**Kontak Resmi / WhatsApp & Email Admin Yayasan:**
- **WhatsApp Admin Utama:** **${cmsContact.whatsappNumber}** (https://wa.me/${cmsContact.whatsappDigits})
- **WhatsApp Admin Cadangan:** **${cmsContact.backupWhatsappNumber}** (https://wa.me/${cmsContact.backupWhatsappDigits})
- **Email Resmi Utama:** **${cmsContact.officialEmail}**
- **Email Resmi Cadangan:** **${cmsContact.backupEmail}**

**Media Sosial Resmi Yayasan Rumah Manusia Damai:**
- **Instagram:** **${cmsContact.instagramHandle}** (${cmsContact.instagramUrl})
- **TikTok:** **${cmsContact.tiktokHandle}** (${cmsContact.tiktokUrl})
- **YouTube:** **${cmsContact.youtubeHandle}** (${cmsContact.youtubeUrl})`
  });

  // 1C. Susunan Pengurus & Struktur Organisasi Yayasan dari Database
  const orgMembers = await prisma.organizationMember.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
  });
  const orgLines =
    orgMembers.length > 0
      ? orgMembers.map((m) => `- **${m.roleTitle}:** ${m.fullName}`).join("\n")
      : "- Belum ada data pengurus yang tercatat.";
  sources.push({
    title: "Susunan Pengurus Yayasan Rumah Manusia Damai",
    sourceType: "WEBSITE_PAGE",
    sourceUrl: "/#pengurus",
    rawContent: `**Susunan Pengurus Yayasan Rumah Manusia Damai:**\n${orgLines}`
  });

  // 1D. Ringkasan Bahasa Inggris (untuk pertanyaan bilingual EN)
  sources.push({
    title: "About Yayasan Rumah Manusia Damai (English)",
    sourceType: "WEBSITE_PAGE",
    sourceUrl: "/#program",
    rawContent: `**Rumah Manusia Damai Foundation (RMD)** is a social and humanitarian organization dedicated to empowering communities through 5 main programs:
- **Wakaf Al-Qur'an** (Quran distribution and literacy empowerment)
- **Wakaf Air Bersih / Clean Water Waqf** (Sustainable clean water infrastructure inspired by Caliph Utsman bin Affan's Raumah Well for 3T remote regions, households, houses of worship, public facilities, and all living beings)
- **Pendidikan / Education** (Scholarships for orphans and learning centers)
- **Kesehatan / Healthcare** (Free medical care, medicines, and sanitation)
- **Sosial Kemanusiaan / Humanitarian Aid** (Disaster relief and food packages)

**Official Donation Bank Account:**
Bank Syariah Indonesia (**${cmsContact.bankShort}**) — Account Number: **${cmsContact.bankAccountNumber}** (a.n. ${cmsContact.bankAccountHolder}).

**Offices & Contact:**
- **Head Office (Kantor Pusat):** ${cmsContact.officeAddress}
- **Branch Office (Kantor Cabang):** ${cmsContact.branchOfficeAddress}
Primary Admin WhatsApp: **${cmsContact.whatsappNumber}** | Backup Admin WhatsApp: **${cmsContact.backupWhatsappNumber}** | Official Emails: **${cmsContact.officialEmail}** (Primary), **${cmsContact.backupEmail}** (Backup) | Social Media: Instagram **${cmsContact.instagramHandle}** (${cmsContact.instagramUrl}), TikTok **${cmsContact.tiktokHandle}** (${cmsContact.tiktokUrl}), YouTube **${cmsContact.youtubeHandle}** (${cmsContact.youtubeUrl}).`
  });

  // 2. Ke-5 Pilar Program & Dokumentasi Nyata dari Database (program_documentations)
  const dbProgramDocs = await prisma.programDocumentation.findMany({
    where: { isPublished: true },
    include: { pillar: true },
    orderBy: { createdAt: "desc" }
  });

  for (const detail of Object.values(PROGRAM_DETAILS)) {
    const activitiesText = detail.activities
      .map((a) => `${a.code}. ${a.title}: ${a.desc}`)
      .join("\n");
    const pillarDocs = dbProgramDocs.filter((d) => d.pillar.slug === detail.slug);
    const galleryDocs = (detail.photoGalleries ?? []).map(
      (g) => `- ${g.title} (${g.location}) [${g.photos.length} Foto Kegiatan]: ${g.description}`
    );
    const allDocLines = [
      ...pillarDocs.map(
        (d) =>
          `- ${d.title} (${d.activityDate}, ${d.location}) [${d.metric}]: ${d.summary}`
      ),
      ...galleryDocs
    ];
    const docsText =
      allDocLines.length > 0
        ? allDocLines.join("\n")
        : "- Belum ada kegiatan atau capaian penyaluran lapangan yang tercatat untuk program ini saat ini.";

    sources.push({
      title: `Pilar Program ${detail.name} — Rumah Manusia Damai`,
      sourceType: "PROGRAM_SERVICE",
      sourceUrl: `/program/${detail.slug}`,
      rawContent: `Pilar Program ${detail.no}: ${detail.name}
Tagline: ${detail.tagline}
Ringkasan: ${detail.summary}
Latar Belakang: ${detail.background}

Penerima Manfaat:
${detail.targetBeneficiaries.map((b) => `- ${b}`).join("\n")}

Kegiatan Utama Program ${detail.name}:
${activitiesText}

Dokumentasi & Capaian Lapangan Nyata:
${docsText}`
    });
  }

  // 3. Campaign Aktif dari Database MySQL
  const campaigns = await prisma.campaign.findMany({
    where: { status: "PUBLISHED" },
    include: {
      pillar: true,
      policies: { where: { isActive: true }, take: 1, orderBy: { version: "desc" } }
    },
    orderBy: { publishedAt: "desc" }
  });
  const collectedMap = await getCollectedAmountMap(campaigns.map((c) => c.id));

  for (const c of campaigns) {
    const collected = collectedMap.get(c.id) ?? 0n;
    const policyText = c.policies[0]
      ? `\nKebijakan Penggunaan Dana (${c.policies[0].policyTitle}): ${c.policies[0].policyDescription}`
      : "";
    sources.push({
      title: `Campaign Donasi: ${c.title}`,
      sourceType: "PROGRAM_SERVICE",
      sourceUrl: `/campaign/${c.slug}`,
      rawContent: `Program Campaign: ${c.title}
Pilar: ${c.pillar.name}
Ringkasan: ${c.shortDescription}
Deskripsi Lengkap: ${c.description}
Target Donasi: ${rupiah(c.targetAmount)}
Dana Terkumpul Saat Ini: ${rupiah(collected)}
Cara Berdonasi: Klik campaign "${c.title}" di halaman /campaign/${c.slug}, lalu klik tombol "Donasi Sekarang", masuk/daftar akun donatur, pilih nominal, dan lakukan pembayaran via QRIS Resmi YYS RUMAH MANUSIA DAMAI (NMID: ID1026657450502) atau transfer ke Rekening BSI 7383733288 a.n. Yayasan Rumah Manusia Damai.${policyText}`
    });
  }

  // 4. Data Transparansi Aktual
  const [paidAgg, disbursedAgg] = await Promise.all([
    prisma.donation.aggregate({ where: { status: "PAID" }, _sum: { amount: true }, _count: true }),
    prisma.disbursement.aggregate({
      where: { status: "COMPLETED" },
      _sum: { amount: true },
      _count: true
    })
  ]);
  sources.push({
    title: "Pusat Transparansi & Akuntabilitas Dana RMD",
    sourceType: "WEBSITE_PAGE",
    sourceUrl: "/transparansi",
    rawContent: `Pusat Transparansi Yayasan Rumah Manusia Damai (/transparansi):
Total donasi berhasil diterima (lunas): ${rupiah(paidAgg._sum.amount ?? 0n)} dari ${paidAgg._count} transaksi.
Total penyaluran dana terealisasi: ${rupiah(disbursedAgg._sum.amount ?? 0n)} dari ${disbursedAgg._count} catatan penyaluran.
Prinsip akuntabilitas: Data dihitung langsung dari transaksi berstatus PAID dan penyaluran COMPLETED. Informasi pribadi donatur dijaga kerahasiaannya (mendukung donasi anonim).`
  });

  // 5. Artikel PUBLISHED di database jika ada
  const articles = await prisma.article.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    take: 20
  });
  for (const art of articles) {
    sources.push({
      title: `Artikel: ${art.title}`,
      sourceType: "ARTICLE",
      sourceUrl: `/#tentang`,
      rawContent: `${art.title}\n${art.excerpt || ""}\n\n${art.content}`
    });
  }

  // 6. FAQ Pendaftaran, Login, Verifikasi OTP & Donasi
  sources.push({
    title: "FAQ Cara Daftar Akun, Login, QRIS & Berdonasi di Website RMD",
    sourceType: "FAQ",
    sourceUrl: "/register",
    rawContent: `**Cara Mendaftar Akun Donatur (Registrasi):**
Buka halaman /register (klik tombol Daftar), isi Nama Lengkap, Email Aktif, Nomor Ponsel/WhatsApp, dan Password (minimal 8 karakter). Sistem akan mengirimkan kode verifikasi 6 digit (OTP) ke email Anda untuk mengaktifkan akun di halaman /verify-email.

**Cara Login / Masuk ke Website (Email, Nomor HP, atau Akun Google/Gmail):**
Buka halaman /login (klik tombol Masuk). Anda bisa masuk menggunakan Email ATAU Nomor Telepon beserta Password, atau memilih tombol "Lanjutkan dengan Akun Google" (Gmail). Untuk pengguna Gmail yang baru pertama kali masuk, sistem akan memverifikasi email satu kali saja dan menyinkronkan nama serta foto profil Gmail Anda.

**Cara Lupa Password / Reset Kata Sandi:**
Buka halaman /lupa-password (klik "Lupa Password?" di halaman masuk), masukkan email atau nomor ponsel terdaftar untuk menerima kode OTP 6 digit ke email Anda, lalu buat kata sandi baru.

**Cara Berdonasi (Wajib Login Akun Donatur Terlebih Dahulu — Khusus Donatur, Bukan Admin):**
Donatur wajib masuk (/login) menggunakan akun donatur terlebih dahulu sebelum berdonasi (akun admin tidak diberikan akses berdonasi). Setelah masuk, pilih salah satu campaign aktif di /dashboard atau halaman /campaign, klik "Donasi Sekarang", tentukan nominal donasi (bisa anonim/Hamba Allah atau tampilkan nama), lalu bayar menggunakan **QRIS Resmi YYS RUMAH MANUSIA DAMAI (NMID: ID1026657450502)** (bisa scan langsung atau klik Unduh QRIS) atau transfer ke Rekening **${cmsContact.bankShort} ${cmsContact.bankAccountNumber}** a.n. **${cmsContact.bankAccountHolder}**. Setelah itu konfirmasi via WhatsApp Admin Utama **${cmsContact.whatsappNumber}** (Cadangan: **${cmsContact.backupWhatsappNumber}**) dan pantau statusnya di halaman /dashboard.

**Cara Menghubungi Admin / Pengurus Secara Langsung:**
Anda dapat langsung meminta bantuan admin melalui chatbot ini (klik tombol "Hubungi Admin"), menghubungi WhatsApp Admin Utama di **${cmsContact.whatsappNumber}** (Cadangan: **${cmsContact.backupWhatsappNumber}**), atau mengirim email ke **${cmsContact.officialEmail}** (Cadangan: **${cmsContact.backupEmail}**).`
  });

  let totalChunks = 0;
  const BATCH_SIZE = 4;
  for (let i = 0; i < sources.length; i += BATCH_SIZE) {
    const batch = sources.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map((s) =>
        upsertAndIndexSource({
          title: s.title,
          sourceType: s.sourceType,
          sourceUrl: s.sourceUrl,
          rawContent: s.rawContent,
          isActive: true,
          createdBy: actorUserId,
          forceReindex
        })
      )
    );
    for (const res of results) {
      totalChunks += res.chunkCount;
    }
  }

  return { totalSources: sources.length, indexedChunks: totalChunks };
}
