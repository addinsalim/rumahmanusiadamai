import { prisma } from "@/lib/prisma";
import { OFFICIAL_WHATSAPP_DIGITS, OFFICIAL_WHATSAPP_NUMBER } from "@/lib/constants";

export type CmsSectionKey =
  | "hero"
  | "about"
  | "visi_misi"
  | "contact"
  | "transparency_banner"
  | "footer";

export type CmsFieldDef = {
  key: string;
  label: string;
  type: "text" | "textarea";
  placeholder?: string;
};

export type CmsSectionMeta = {
  sectionKey: CmsSectionKey;
  title: string;
  description: string;
  fields: CmsFieldDef[];
  defaults: Record<string, string>;
};

export const CMS_SECTION_DEFS: CmsSectionMeta[] = [
  {
    sectionKey: "hero",
    title: "Hero Beranda (Sambutan Utama)",
    description: "Judul utama, deskripsi sambutan, dan kartu prinsip di bagian paling atas Beranda.",
    fields: [
      { key: "badge", label: "Lencana Atas", type: "text" },
      { key: "title", label: "Judul Utama (Headline)", type: "text" },
      { key: "subtitle", label: "Deskripsi Sambutan", type: "textarea" },
      { key: "cardBadge", label: "Label Kartu Kanan", type: "text" },
      { key: "cardCategory", label: "Kategori Kartu Kanan", type: "text" },
      { key: "cardHeading", label: "Judul Kartu Kanan", type: "textarea" },
      { key: "cardBody", label: "Isi Kartu Kanan", type: "textarea" }
    ],
    defaults: {
      badge: "Yayasan Rumah Manusia Damai",
      title: "Bersama Menebar Kebaikan, Membangun Kemandirian.",
      subtitle:
        "Lembaga sosial dan kemanusiaan yang berikhtiar menghimpun, mengelola, dan menyalurkan potensi ZISWAF dan kepedulian masyarakat melalui program pemberdayaan berkelanjutan.",
      cardBadge: "Prinsip & Landasan",
      cardCategory: "Lembaga Sosial & Kemanusiaan",
      cardHeading: "Menjadi jalan hadirnya manfaat nyata yang berkelanjutan bagi masyarakat.",
      cardBody:
        "Bukan hanya berorientasi pada bantuan sesaat, tetapi membangun kemandirian agar manfaatnya dapat terus dirasakan oleh generasi sekarang maupun masa depan."
    }
  },
  {
    sectionKey: "about",
    title: "Tentang Kami & Komitmen ZISWAF",
    description: "Profil latar belakang yayasan, nilai-nilai utama, dan kotak komitmen ZISWAF.",
    fields: [
      { key: "badge", label: "Lencana Seksi", type: "text" },
      { key: "title", label: "Judul Seksi", type: "text" },
      { key: "paragraph1", label: "Paragraf 1 (Profil)", type: "textarea" },
      { key: "paragraph2", label: "Paragraf 2 (Peran Yayasan)", type: "textarea" },
      { key: "paragraph3", label: "Paragraf 3 (Keyakinan)", type: "textarea" },
      { key: "commitmentTitle", label: "Judul Kotak Komitmen", type: "text" },
      { key: "commitmentBody", label: "Isi Komitmen ZISWAF", type: "textarea" },
      { key: "valuesCsv", label: "Nilai Utama (pisahkan koma)", type: "text" },
      { key: "commitmentNote", label: "Catatan Kaki Komitmen", type: "textarea" }
    ],
    defaults: {
      badge: "Tentang Kami",
      title: "Profil Yayasan Rumah Manusia Damai",
      paragraph1:
        "Yayasan Rumah Manusia Damai merupakan Lembaga Sosial dan Kemanusiaan yang didirikan atas dasar kepedulian terhadap nilai-nilai kemanusiaan dan kesejahteraan masyarakat.",
      paragraph2:
        "Yayasan hadir sebagai wadah untuk menghimpun, mengelola, dan menyalurkan potensi kebaikan masyarakat melalui berbagai program pemberdayaan yang berkelanjutan, dengan mengedepankan nilai-nilai keimanan, kepedulian, persaudaraan, gotong royong, dan perdamaian.",
      paragraph3:
        "Kami meyakini bahwa setiap manusia memiliki hak untuk memperoleh kehidupan yang layak, pendidikan yang berkualitas, pelayanan kesehatan, serta kesempatan untuk berkembang dan hidup secara bermartabat.",
      commitmentTitle: "Komitmen Pengelolaan ZISWAF",
      commitmentBody:
        "Yayasan Rumah Manusia Damai berkomitmen membangun gerakan kebaikan melalui pengelolaan dana sosial, zakat, infak, sedekah, dan wakaf (ZISWAF), serta berkolaborasi dengan berbagai pihak untuk menghadirkan manfaat yang nyata bagi masyarakat.",
      valuesCsv: "Keimanan, Kepedulian, Persaudaraan, Gotong Royong, Perdamaian",
      commitmentNote:
        "*Yayasan tidak hanya berorientasi pada pemberian bantuan sesaat, tetapi juga membangun program pemberdayaan dan kemandirian agar manfaatnya berkelanjutan."
    }
  },
  {
    sectionKey: "visi_misi",
    title: "Visi dan Misi Yayasan",
    description: "Pernyataan Visi dan 7 poin Misi Yayasan Rumah Manusia Damai sebelum bagian 4 Pilar Program.",
    fields: [
      { key: "badge", label: "Lencana Seksi", type: "text" },
      { key: "title", label: "Judul Seksi", type: "text" },
      { key: "subtitle", label: "Deskripsi Singkat Seksi", type: "textarea" },
      { key: "visi", label: "Pernyataan Visi", type: "textarea" },
      {
        key: "misiList",
        label: "Daftar Misi (1 baris per poin, format: Judul Misi|Isi Misi)",
        type: "textarea"
      }
    ],
    defaults: {
      badge: "Arah & Tujuan",
      title: "Visi dan Misi Yayasan Rumah Manusia Damai",
      subtitle:
        "Menjadi pedoman dalam setiap ikhtiar sosial, pendidikan, kesehatan, pemberdayaan, dan kolaborasi kemanusiaan.",
      visi: "Menjadi lembaga Sosial dan Kemanusiaan yang terpercaya, profesional, dan berkelanjutan dalam mewujudkan kehidupan manusia yang damai sejahtera, berpendidikan, sehat, dan bermartabat.",
      misiList: [
        "Misi Keagamaan|Menumbuhkan kecintaan terhadap Al-Qur'an dan nilai-nilai keislaman melalui gerakan wakaf Al-Qur'an dan pembinaan keagamaan.",
        "Misi Pendidikan|Memperluas akses pendidikan yang berkualitas, inklusif, dan berkeadilan bagi seluruh lapisan masyarakat.",
        "Misi Kesehatan|Meningkatkan kualitas kesehatan masyarakat melalui program pelayanan, pencegahan penyakit, dan bantuan kesehatan.",
        "Misi Sosial Kemanusiaan|Membangun kepedulian dan solidaritas sosial dalam membantu masyarakat yang membutuhkan, kelompok rentan, dan korban bencana.",
        "Misi Pemberdayaan|Mendorong kemandirian masyarakat melalui program pemberdayaan ekonomi dan pengembangan potensi sosial.",
        "Misi Keberlanjutan|Mengembangkan pengelolaan dana sosial dan wakaf produktif secara amanah, transparan, profesional, dan berkelanjutan.",
        "Misi Kolaborasi|Membangun kemitraan strategis dengan pemerintah, lembaga keagamaan, institusi pendidikan, dunia usaha, dan organisasi kemasyarakatan."
      ].join("\n")
    }
  },
  {
    sectionKey: "contact",
    title: "Kantor, Rekening Resmi, WhatsApp & Peta",
    description: "Alamat kantor cabang, rekening donasi BSI, nomor WhatsApp resmi, dan peta Google Maps.",
    fields: [
      { key: "tagline", label: "Tagline Resmi", type: "text" },
      { key: "officeName", label: "Nama Kantor Yayasan", type: "text" },
      { key: "officeAddress", label: "Alamat Lengkap Kantor", type: "textarea" },
      { key: "bankName", label: "Nama Bank", type: "text" },
      { key: "bankShort", label: "Singkatan Bank", type: "text" },
      { key: "bankAccountNumber", label: "Nomor Rekening Resmi", type: "text" },
      { key: "bankAccountHolder", label: "Atas Nama Rekening", type: "text" },
      { key: "whatsappNumber", label: "Nomor WhatsApp (Tampilan)", type: "text" },
      { key: "whatsappDigits", label: "Nomor WhatsApp (Angka wa.me, cth: 6281389832223)", type: "text" },
      { key: "serviceHours", label: "Jam Operasional Layanan", type: "text" },
      { key: "mapsSearchUrl", label: "Link Google Maps (Tombol Buka Rute)", type: "text" },
      { key: "mapsEmbedUrl", label: "URL Embed Google Maps (iframe)", type: "text" }
    ],
    defaults: {
      tagline: "Menebar Kebaikan, Membangun Kemanusiaan, Mewujudkan Kedamaian.",
      officeName: "Yayasan Rumah Manusia Damai (RMD)",
      officeAddress: "Jln. Madrasah 2 No. 28 B, RT 06 RW 10, Duren Sawit, Jakarta Timur 13440.",
      bankName: "Bank Syariah Indonesia",
      bankShort: "BSI",
      bankAccountNumber: "7383733288",
      bankAccountHolder: "Yayasan Rumah Manusia Damai",
      whatsappNumber: OFFICIAL_WHATSAPP_NUMBER,
      whatsappDigits: OFFICIAL_WHATSAPP_DIGITS,
      serviceHours: "Layanan aktif setiap hari kerja (08.00 - 17.00 WIB).",
      mapsSearchUrl:
        "https://www.google.com/maps/search/?api=1&query=Jln.+Madrasah+2+No.+28+B+RT+06+RW+10+Duren+Sawit+Jakarta+Timur+13440",
      mapsEmbedUrl:
        "https://maps.google.com/maps?q=Jln.+Madrasah+2+No.+28+B+RT+06+RW+10+Duren+Sawit+Jakarta+Timur+13440&t=&z=16&ie=UTF8&iwloc=&output=embed"
    }
  },
  {
    sectionKey: "transparency_banner",
    title: "Banner Pusat Transparansi",
    description: "Teks ajakan keterbukaan & tombol menuju Pusat Transparansi di bagian bawah Beranda.",
    fields: [
      { key: "title", label: "Judul Banner", type: "text" },
      { key: "description", label: "Deskripsi Banner", type: "textarea" },
      { key: "buttonLabel", label: "Teks Tombol", type: "text" }
    ],
    defaults: {
      title: "Amanah Perlu Dibuktikan dengan Keterbukaan",
      description:
        "Laporan penyaluran dana dan rekapitulasi bantuan dipublikasikan secara akuntabel demi menjaga kepercayaan para donatur dan masyarakat.",
      buttonLabel: "Pusat Transparansi"
    }
  },
  {
    sectionKey: "footer",
    title: "Profil Footer Website",
    description: "Tagline dan deskripsi singkat yayasan yang tampil pada bagian footer seluruh halaman publik.",
    fields: [
      { key: "tagline", label: "Tagline Footer", type: "text" },
      { key: "summary", label: "Ringkasan Profil Footer", type: "textarea" }
    ],
    defaults: {
      tagline: "Menebar Kebaikan, Membangun Kemanusiaan, Mewujudkan Kedamaian.",
      summary:
        "Lembaga Sosial dan Kemanusiaan yang berikhtiar menghimpun, mengelola, dan menyalurkan dana ZISWAF serta kepedulian masyarakat melalui program pemberdayaan berkelanjutan."
    }
  }
];

export type ResolvedCmsSection = {
  sectionKey: CmsSectionKey;
  title: string;
  description: string;
  content: Record<string, string>;
  isPublished: boolean;
  updatedAt: string | null;
};

export type CmsSectionsMap = Record<CmsSectionKey, ResolvedCmsSection>;

export function getCmsSectionMeta(key: string): CmsSectionMeta | undefined {
  return CMS_SECTION_DEFS.find((d) => d.sectionKey === key);
}

export async function getCmsSectionsMap(): Promise<CmsSectionsMap> {
  const rows = await prisma.siteSection.findMany().catch(() => []);
  const rowMap = new Map(rows.map((r) => [r.sectionKey, r]));

  const result = {} as CmsSectionsMap;
  for (const def of CMS_SECTION_DEFS) {
    const dbRow = rowMap.get(def.sectionKey);
    const dbContent =
      dbRow?.content && typeof dbRow.content === "object" && !Array.isArray(dbRow.content)
        ? (dbRow.content as Record<string, unknown>)
        : {};

    const merged: Record<string, string> = { ...def.defaults };
    for (const field of def.fields) {
      const v = dbContent[field.key];
      if (typeof v === "string" && v.trim().length > 0) {
        merged[field.key] = v;
      }
    }

    result[def.sectionKey] = {
      sectionKey: def.sectionKey,
      title: dbRow?.title || def.title,
      description: dbRow?.description || def.description,
      content: merged,
      isPublished: dbRow ? dbRow.isPublished : true,
      updatedAt: dbRow ? dbRow.updatedAt.toISOString() : null
    };
  }
  return result;
}

/** Menguraikan daftar misi berbasis baris (`Judul|Deskripsi`) menjadi objek terstruktur. */
export function parseMisiList(raw: string): { title: string; desc: string }[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const sep = line.indexOf("|");
      if (sep === -1) {
        return { title: `Misi ${index + 1}`, desc: line };
      }
      return {
        title: line.slice(0, sep).trim() || `Misi ${index + 1}`,
        desc: line.slice(sep + 1).trim()
      };
    })
    .filter((item) => item.desc.length > 0);
}
