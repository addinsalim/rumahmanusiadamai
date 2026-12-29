import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { PROGRAM_DETAILS } from "@/lib/program-details";
import { getCollectedAmountMap } from "@/lib/campaigns";
import { getCmsSectionsMap } from "@/lib/cms";
import { getViewerAccessState } from "@/lib/auth-helpers";
import { QrisPaymentCard } from "@/components/qris-payment-card";
import { ProgramPhotoGallery } from "@/components/program-photo-gallery";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const program = PROGRAM_DETAILS[slug];
  if (!program) return { title: "Program Tidak Ditemukan — Rumah Manusia Damai" };

  return {
    title: `${program.name} — Yayasan Rumah Manusia Damai`,
    description: `${program.summary} ${program.tagline}`
  };
}

export default async function ProgramDetailPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const program = PROGRAM_DETAILS[slug];
  if (!program) notFound();

  // Ambil campaign aktif, dokumentasi nyata, status login viewer, & CMS kontak untuk pilar ini
  const [campaigns, dbDocs, cms, viewer] = await Promise.all([
    prisma.campaign.findMany({
      where: {
        status: "PUBLISHED",
        pillar: { slug }
      },
      include: { pillar: true },
      orderBy: { publishedAt: "desc" }
    }),
    prisma.programDocumentation.findMany({
      where: {
        isPublished: true,
        pillar: { slug }
      },
      orderBy: { createdAt: "desc" }
    }),
    getCmsSectionsMap(),
    getViewerAccessState()
  ]);
  const contact = cms.contact.content;
  const collectedMap = await getCollectedAmountMap(campaigns.map((c) => c.id));
  const photoGalleries = program.photoGalleries ?? [];
  const hasDocumentation = dbDocs.length > 0 || photoGalleries.length > 0;
  const hasHeroBg = Boolean(program.heroBackgroundImage);

  // Ambil 4 pilar lainnya untuk navigasi lintas program
  const otherPrograms = Object.values(PROGRAM_DETAILS).filter((p) => p.slug !== slug);

  return (
    <main className="bg-slate-50/50 pb-24 md:pb-20">
      {/* Hero Header Program */}
      <section
        className={`relative overflow-hidden border-b border-slate-200 py-8 md:py-14 ${
          hasHeroBg
            ? "bg-emerald-950"
            : "bg-gradient-to-br from-brand-mint via-white to-white"
        }`}
      >
        {program.heroBackgroundImage && (
          <>
            <img
              src={program.heroBackgroundImage}
              alt={`Latar belakang kegiatan ${program.name}`}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#06381b]/90 via-[#0a5128]/78 to-[#06381b]/68"
            />
          </>
        )}

        <div className="container-page relative z-10">
          {/* Breadcrumb */}
          <nav
            className={`flex items-center gap-2 text-xs font-semibold ${
              hasHeroBg ? "text-emerald-100/85" : "text-slate-500"
            }`}
          >
            <Link
              href="/"
              className={hasHeroBg ? "hover:text-white" : "hover:text-brand-green"}
            >
              Beranda
            </Link>
            <span>/</span>
            <Link
              href="/#program"
              className={hasHeroBg ? "hover:text-white" : "hover:text-brand-green"}
            >
              Program
            </Link>
            <span>/</span>
            <span className={hasHeroBg ? "text-brand-lime" : "text-brand-green"}>
              {program.name}
            </span>
          </nav>

          <div className="mt-8 grid gap-8 md:grid-cols-[1.2fr_.8fr] items-center">
            <div>
              <div
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                  hasHeroBg
                    ? "border border-white/20 bg-white/15 text-brand-lime backdrop-blur-xs"
                    : "bg-brand-green/10 text-brand-green"
                }`}
              >
                <span>{program.icon}</span>
                <span>Pilar Program #{program.no}</span>
              </div>
              <h1
                className={`mt-4 text-3xl font-extrabold md:text-5xl leading-tight ${
                  hasHeroBg ? "text-white drop-shadow-xs" : "text-slate-900"
                }`}
              >
                {program.name}
              </h1>
              <p
                className={`mt-3 text-lg font-medium italic ${
                  hasHeroBg ? "text-brand-lime" : "text-brand-green"
                }`}
              >
                &ldquo;{program.tagline}&rdquo;
              </p>
              <p
                className={`mt-5 text-base leading-8 ${
                  hasHeroBg ? "text-emerald-50/90" : "text-slate-600"
                }`}
              >
                {program.summary}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#kegiatan"
                  className={
                    hasHeroBg
                      ? "inline-flex items-center justify-center rounded-full bg-white px-5 py-2.5 text-sm font-bold text-brand-green shadow-md transition hover:bg-brand-mint"
                      : "btn-primary"
                  }
                >
                  Rincian Kegiatan
                </a>
                <a
                  href="#dokumentasi"
                  className={
                    hasHeroBg
                      ? "inline-flex items-center justify-center rounded-full border border-white/30 bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/25"
                      : "btn-secondary"
                  }
                >
                  Dokumentasi Lapangan
                </a>
                <a
                  href="#donasi"
                  className={
                    hasHeroBg
                      ? "inline-flex items-center justify-center rounded-full border border-white/30 bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/25"
                      : "btn-secondary"
                  }
                >
                  Salurkan Donasi
                </a>
              </div>
            </div>

            {/* Kotak Ringkasan Nilai & Rekening */}
            <div
              className={`rounded-3xl p-7 ${
                hasHeroBg
                  ? "border border-white/40 bg-white/95 shadow-2xl backdrop-blur-md"
                  : "border-2 border-brand-green/30 bg-white shadow-sm"
              }`}
            >
              <span className="text-xs font-bold uppercase tracking-wider text-brand-green">
                Komitmen Amanah
              </span>
              <h3 className="mt-1 text-xl font-bold text-slate-900">
                Dukungan untuk {program.name}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Setiap donasi disalurkan tepat sasaran sesuai kebijakan akad program dan dilaporkan secara terbuka di pusat transparansi.
              </p>
              <div className="mt-6 rounded-2xl bg-brand-mint/60 p-4 border border-brand-green/20">
                <p className="text-[11px] font-bold text-slate-500 uppercase">Rekening Donasi BSI:</p>
                <p className="mt-1 font-mono text-2xl font-black text-brand-green tracking-wider">
                  7383733288
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  a.n. <strong>Yayasan Rumah Manusia Damai</strong>
                </p>
              </div>
              {viewer.isDonor ? (
                <a
                  href={`https://wa.me/${contact.whatsappDigits}?text=Assalamu%27alaikum,%20saya%20ingin%20berdonasi%20untuk%20program%20${encodeURIComponent(program.name)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary mt-5 w-full text-xs inline-flex items-center justify-center gap-2"
                >
                  <span>Konfirmasi Donasi via WhatsApp</span>
                  <span>→</span>
                </a>
              ) : viewer.isAdmin ? (
                <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs font-semibold text-amber-900">
                  Mode Admin: Akses donasi hanya tersedia untuk akun donatur.
                </div>
              ) : (
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(`/program/${slug}#donasi`)}`}
                  className="btn-primary mt-5 w-full text-xs inline-flex items-center justify-center gap-2"
                >
                  <span>Masuk sebagai Donatur untuk Berdonasi</span>
                  <span>→</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Latar Belakang & Sasaran Penerima Manfaat */}
      <section className="container-page py-10 md:py-16">
        <div className="grid gap-6 md:gap-10 md:grid-cols-2 items-start">
          <div className="rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 shadow-xs">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-green">Latar Belakang</span>
            <h2 className="mt-2 text-xl sm:text-2xl font-extrabold text-slate-900">Urgensi & Landasan Program</h2>
            <p className="mt-3 sm:mt-4 text-sm sm:text-base leading-7 sm:leading-8 text-slate-600 whitespace-pre-line">
              {program.background}
            </p>
          </div>

          <div className="rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 shadow-xs">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-green">Target Program</span>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900">Sasaran Penerima Manfaat</h2>
            <p className="mt-2 text-sm text-slate-500">
              Penerima manfaat program {program.name} ditetapkan melalui verifikasi data yang amanah dan transparan:
            </p>
            <ul className="mt-6 space-y-3">
              {program.targetBeneficiaries.map((target, idx) => (
                <li key={idx} className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 border border-slate-100">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-green text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <span className="text-sm font-semibold text-slate-700">{target}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Rincian Kegiatan Resmi Program */}
      <section id="kegiatan" className="bg-white py-10 md:py-16 border-y border-slate-200">
        <div className="container-page">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-green">Struktur Program</span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">Rincian Kegiatan Utama</h2>
            <p className="mt-2 text-sm text-slate-500">
              Rangkaian aktivitas terpadu yang dirancang untuk mewujudkan dampak yang terukur dan berkesinambungan.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {program.activities.map((act) => (
              <div
                key={act.code}
                className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-slate-50/50 p-6 shadow-xs transition hover:border-brand-green hover:bg-white hover:shadow-sm"
              >
                <div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-green text-white font-extrabold text-sm shadow-xs">
                    {act.code}
                  </span>
                  <h3 className="mt-4 text-base font-bold text-slate-900 leading-snug">
                    {act.title}
                  </h3>
                  <p className="mt-3 text-xs leading-6 text-slate-600">
                    {act.desc}
                  </p>
                </div>
                <div className="mt-5 border-t border-slate-200/60 pt-3 text-[11px] font-semibold text-brand-green flex items-center gap-1">
                  <span>✓ Program Aktif</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dokumentasi Aksi & Penyaluran Lapangan */}
      <section id="dokumentasi" className="container-page py-10 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-3 md:gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-brand-green">Bukti Lapangan</span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">Dokumentasi Aksi & Capaian</h2>
          </div>
          <p className="max-w-md text-sm text-slate-500">
            Seluruh catatan kegiatan dan capaian nyata yang direalisasikan oleh tim Yayasan Rumah Manusia Damai.
          </p>
        </div>

        {hasDocumentation ? (
          <>
            {dbDocs.length > 0 && (
              <div className="mt-10 grid gap-6 md:grid-cols-3">
                {dbDocs.map((doc) => (
                  <article
                    key={doc.id}
                    className="flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs transition hover:shadow-md"
                  >
                    {doc.imageUrl && (
                      <a
                        href={doc.imageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block aspect-[16/10] w-full overflow-hidden bg-slate-100"
                      >
                        <img
                          src={doc.imageUrl}
                          alt={doc.title}
                          className="h-full w-full object-cover transition duration-300 hover:scale-[1.03]"
                        />
                      </a>
                    )}
                    <div className="flex flex-1 flex-col justify-between p-7">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-brand-mint px-3 py-1 text-[11px] font-bold text-brand-green uppercase">
                            {doc.tag}
                          </span>
                          <span className="text-xs text-slate-400 font-medium">{doc.activityDate}</span>
                        </div>
                        <h3 className="mt-4 text-lg font-bold text-slate-900 leading-snug">
                          {doc.title}
                        </h3>
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                          <span>📍</span>
                          <span>{doc.location}</span>
                        </p>
                        <p className="mt-4 text-xs leading-6 text-slate-600">
                          {doc.summary}
                        </p>
                      </div>
                      <div className="mt-6 rounded-2xl bg-slate-50 p-3.5 border border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-slate-500">Capaian:</span>
                        <span className="text-xs font-bold text-brand-green">{doc.metric}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <ProgramPhotoGallery galleries={photoGalleries} />
          </>
        ) : (
          <div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-base font-bold text-slate-800">
              Belum Ada Capaian & Dokumentasi Kegiatan
            </p>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-500">
              Saat ini program <strong>{program.name}</strong> belum memiliki kegiatan lapangan yang terlaksana. Setiap penyaluran dan capaian nyata akan langsung ditampilkan secara transparan di halaman ini setelah kegiatan dilaksanakan.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/transparansi" className="btn-secondary text-xs">
                Pantau Pusat Transparansi
              </Link>
              <a
                href={`https://wa.me/${contact.whatsappDigits}?text=${encodeURIComponent(`Assalamu'alaikum Admin Yayasan Rumah Manusia Damai, saya ingin mendukung program ${program.name}.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary text-xs"
              >
                Hubungi Admin Yayasan
              </a>
            </div>
          </div>
        )}
      </section>

      {/* Campaign Pilihan Terkait (Database) */}
      {campaigns.length > 0 && (
        <section className="bg-white py-16 border-t border-slate-200">
          <div className="container-page">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-green">Aksi Nyata</span>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900">Campaign Terbuka untuk {program.name}</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {campaigns.map((campaign) => {
                const collected = collectedMap.get(campaign.id) ?? 0n;
                const progress = Math.min(100, Number((collected * 100n) / (campaign.targetAmount || 1n)));
                return (
                  <article key={campaign.id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
                    <div className="grid h-36 place-items-center bg-gradient-to-br from-brand-green to-brand-lime text-4xl text-white">
                      {program.icon}
                    </div>
                    <div className="p-6">
                      <h3 className="text-base font-bold text-slate-900">{campaign.title}</h3>
                      <p className="mt-2 line-clamp-2 text-xs text-slate-500">{campaign.shortDescription}</p>
                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-green" style={{ width: `${progress}%` }} />
                      </div>
                      <div className="mt-2 flex justify-between text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">{rupiah(collected)}</span>
                        <span>{progress}%</span>
                      </div>
                      {viewer.isDonor ? (
                        <Link href={`/donasi/${campaign.id}`} className="btn-primary mt-4 w-full text-xs text-center">
                          Donasi Campaign Ini
                        </Link>
                      ) : viewer.isAdmin ? (
                        <Link href={`/campaign/${campaign.slug}`} className="btn-secondary mt-4 w-full text-xs text-center">
                          Lihat Detail Campaign
                        </Link>
                      ) : (
                        <Link
                          href={`/login?callbackUrl=${encodeURIComponent(`/donasi/${campaign.id}`)}`}
                          className="btn-primary mt-4 w-full text-xs text-center"
                        >
                          Masuk untuk Berdonasi
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Kotak Donasi & Partisipasi */}
      <section id="donasi" className="container-page py-10 md:py-16">
        <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-brand-green to-[#0a6631] p-5 sm:p-8 md:p-12 text-white shadow-xl">
          <div className="max-w-2xl">
            <span className="rounded-full bg-white/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-lime">
              Salurkan Kepedulian
            </span>
            <h2 className="mt-4 text-2xl md:text-4xl font-extrabold leading-tight">
              Mari Bersama Menghadirkan Kebaikan Nyata Melalui {program.name}
            </h2>
            <p className="mt-4 text-sm md:text-base leading-relaxed text-white/85">
              Setiap rupiah donasi Anda menjadi energi kebermanfaatan bagi mereka yang membutuhkan. Mari bersama wujudkan kedamaian dan kesejahteraan masyarakat.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 items-start border-t border-white/15 pt-8">
            <div className="space-y-4">
              <div className="rounded-2xl bg-white/10 p-6 backdrop-blur-sm border border-white/20">
                <p className="text-xs font-semibold text-brand-lime uppercase">Rekening Donasi Resmi:</p>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="font-mono text-3xl font-black text-white tracking-wider">7383733288</span>
                  <span className="rounded-md bg-white/20 px-2.5 py-0.5 text-xs font-bold text-white">BSI</span>
                </div>
                <p className="mt-2 text-xs text-white/80">a.n. <strong>Yayasan Rumah Manusia Damai</strong></p>
              </div>
              {viewer.isDonor && <QrisPaymentCard variant="compact" darkSurface />}
            </div>

            <div className="space-y-3">
              {viewer.isDonor ? (
                <>
                  <a
                    href={`https://wa.me/${contact.whatsappDigits}?text=Assalamu%27alaikum,%20saya%20sudah%20transfer%20donasi%20untuk%20program%20${encodeURIComponent(program.name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-2xl bg-white px-5 py-3.5 text-sm font-bold text-slate-800 hover:bg-brand-mint transition shadow-sm"
                  >
                    <span>Konfirmasi Admin Utama ({contact.whatsappNumber})</span>
                    <span className="text-brand-green font-extrabold text-base">WhatsApp →</span>
                  </a>
                  <a
                    href={`https://wa.me/${contact.backupWhatsappDigits}?text=Assalamu%27alaikum,%20saya%20sudah%20transfer%20donasi%20untuk%20program%20${encodeURIComponent(program.name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-2xl bg-white/10 px-5 py-3 text-xs font-semibold text-white hover:bg-white/20 transition border border-white/20"
                  >
                    <span>WhatsApp Cadangan ({contact.backupWhatsappNumber})</span>
                    <span>→</span>
                  </a>
                </>
              ) : viewer.isAdmin ? (
                <div className="rounded-2xl border border-amber-200/40 bg-amber-950/30 p-5 text-xs leading-relaxed text-amber-100">
                  <p className="font-bold text-amber-200">Akses Donasi Dinonaktifkan untuk Admin</p>
                  <p className="mt-1">
                    Anda masuk menggunakan akun pengelola/admin. Fitur transaksi &amp; konfirmasi donasi hanya aktif bagi akun donatur.
                  </p>
                  <Link href="/admin" className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 font-bold text-slate-900">
                    Kembali ke Panel Admin →
                  </Link>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/25 bg-white/10 p-5 text-xs leading-relaxed text-white">
                  <p className="font-bold text-brand-lime">Login Donatur Diperlukan</p>
                  <p className="mt-1 text-white/85">
                    Untuk berdonasi via QRIS resmi atau konfirmasi transfer program {program.name}, silakan masuk atau daftar akun donatur terlebih dahulu.
                  </p>
                  <div className="mt-3.5 flex flex-wrap gap-2.5">
                    <Link
                      href={`/login?callbackUrl=${encodeURIComponent(`/program/${slug}#donasi`)}`}
                      className="inline-flex items-center rounded-xl bg-white px-4 py-2 font-bold text-brand-green shadow-xs hover:bg-brand-mint transition"
                    >
                      Masuk Akun Donatur →
                    </Link>
                    <Link
                      href="/register"
                      className="inline-flex items-center rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20 transition"
                    >
                      Daftar Donatur
                    </Link>
                  </div>
                </div>
              )}
              <Link href="/transparansi" className="flex items-center justify-between rounded-2xl bg-white/10 px-5 py-3.5 text-sm font-semibold text-white hover:bg-white/20 transition border border-white/20">
                <span>Lihat Laporan Transparansi</span>
                <span>→</span>
              </Link>
              <p className="pt-1 text-[11px] text-white/80">
                Email Resmi:{" "}
                <a href={`mailto:${contact.officialEmail}`} className="underline hover:text-white">
                  {contact.officialEmail}
                </a>{" "}
                /{" "}
                <a href={`mailto:${contact.backupEmail}`} className="underline hover:text-white">
                  {contact.backupEmail}
                </a>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Navigasi Lintas Pilar Program */}
      <section className="container-page pt-4 pb-12 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            Pilar Program Lainnya
          </h3>
          <Link href="/#program" className="text-xs font-bold text-brand-green hover:underline">
            ← Kembali ke Beranda
          </Link>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {otherPrograms.map((other) => (
            <Link
              key={other.slug}
              href={`/program/${other.slug}`}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-brand-green hover:shadow-sm"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-mint text-2xl">
                {other.icon}
              </span>
              <div>
                <span className="text-[10px] font-bold uppercase text-brand-green">Pilar #{other.no}</span>
                <h4 className="text-sm font-bold text-slate-900">{other.name}</h4>
                <p className="line-clamp-1 text-xs text-slate-500">{other.tagline}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
