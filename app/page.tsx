import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { getCollectedAmountMap } from "@/lib/campaigns";
import { ORG_GROUP_META } from "@/lib/organization";
import { getCmsSectionsMap, parseMisiList } from "@/lib/cms";
import { getViewerAccessState } from "@/lib/auth-helpers";
import { PROGRAM_DETAILS } from "@/lib/program-details";
import { LegalitasGallery } from "@/components/legalitas-gallery";
import { QrisPaymentCard } from "@/components/qris-payment-card";
import { SocialMediaLinks } from "@/components/social-links";
import { HeroBackgroundSlider } from "@/components/hero-background-slider";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [campaigns, orgMembers, cms, viewer] = await Promise.all([
    prisma.campaign.findMany({
      where: { status: "PUBLISHED" },
      include: { pillar: true },
      orderBy: { publishedAt: "desc" },
      take: 6
    }),
    prisma.organizationMember.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
    }),
    getCmsSectionsMap(),
    getViewerAccessState()
  ]);
  const collectedMap = await getCollectedAmountMap(campaigns.map((c) => c.id));
  const hero = cms.hero.content;
  const about = cms.about;
  const legalitas = cms.legalitas;
  const visiMisi = cms.visi_misi;
  const misiItems = parseMisiList(visiMisi.content.misiList || "");
  const contact = cms.contact.content;
  const transparency = cms.transparency_banner;
  const aboutValues = about.content.valuesCsv
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

  const programs = Object.values(PROGRAM_DETAILS).map((detail) => ({
    no: detail.no,
    slug: detail.slug,
    icon: detail.icon,
    title: detail.name,
    desc: detail.summary,
    activities: detail.activities.map((a) => a.title),
    gallery: detail.photoGalleries?.[0] ?? null
  }));

  return (
    <main>
      {/* Hero Section (Ringkas, Hangat & Mengundang Rasa Ingin Tahu) */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-mint/70 via-white to-white border-b border-slate-100">
        <HeroBackgroundSlider />
        <div className="container-page relative z-10 grid min-h-0 md:min-h-[500px] items-center gap-5 pt-44 pb-8 sm:pt-48 md:gap-10 md:py-16 md:grid-cols-[1.05fr_.95fr]">
          <div className="rounded-[1.75rem] border border-white/60 bg-white/60 p-5 shadow-xl shadow-emerald-950/10 backdrop-blur-sm md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-lime/20 px-3.5 py-1 md:px-4 md:py-1.5 text-[11px] md:text-xs font-bold uppercase tracking-wider text-brand-green">
              <span className="h-2 w-2 rounded-full bg-brand-green animate-pulse" />
              {hero.badge}
            </span>
            <h1 className="mt-3.5 md:mt-5 max-w-xl text-[1.9rem] font-extrabold leading-[1.12] tracking-tight text-slate-900 sm:text-4xl md:text-5xl lg:text-6xl">
              {hero.title}
            </h1>
            <p className="mt-3 md:mt-4 max-w-lg text-sm sm:text-base md:text-lg leading-relaxed text-slate-600">
              {hero.subtitle}
            </p>
            <div className="mt-5 md:mt-7 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
              <a href="#program" className="btn-primary gap-1.5 px-3 py-2.5 text-xs sm:px-5 sm:py-[11px] sm:text-base">
                <span>Jelajahi 5 Pilar</span>
                <span aria-hidden="true">→</span>
              </a>
              <a href="#tentang" className="btn-secondary bg-white/80 px-3 py-2.5 text-xs sm:px-4 sm:py-[10px] sm:text-base hover:border-brand-green hover:text-brand-green transition">
                Kenali Yayasan
              </a>
            </div>
            <div className="mt-5 md:mt-7 flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1.5 border-t border-slate-200/70 pt-4 md:pt-5 text-[11px] sm:text-xs font-medium text-slate-500">
              <span>✓ Amanah &amp; Terpercaya</span>
              <span>✓ Penyaluran Terpantau</span>
              <Link href="/transparansi" className="font-semibold text-brand-green hover:underline">
                Pusat Transparansi ↗
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-3xl md:rounded-[2rem] border border-emerald-100 bg-white p-2.5 sm:p-3.5 shadow-xl shadow-emerald-950/5">
              <div className="relative overflow-hidden rounded-2xl md:rounded-[1.5rem] bg-brand-mint/40">
                <Image
                  src="/hero-illustration.jpg"
                  alt="Ilustrasi Yayasan Rumah Manusia Damai"
                  width={960}
                  height={720}
                  priority
                  className="aspect-[4/3] w-full object-cover"
                />
                <span className="absolute left-3.5 top-3.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-brand-green shadow-xs backdrop-blur-sm">
                  {hero.cardCategory}
                </span>
              </div>

              <div className="px-2 pt-4 pb-1.5">
                <p className="text-xs font-semibold text-slate-500">
                  {hero.cardHeading}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {programs.map((prog, idx) => (
                    <Link
                      key={prog.slug}
                      href={`/program/${prog.slug}`}
                      className={`group flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-brand-green/40 hover:bg-brand-mint/60 hover:text-brand-green ${idx === programs.length - 1 && programs.length % 2 === 1 ? "col-span-2" : ""
                        }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span>{prog.icon}</span>
                        <span className="truncate">{prog.title}</span>
                      </span>
                      <span className="text-slate-400 group-hover:text-brand-green transition">→</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Profil dan Latar Belakang */}
      {about.isPublished && (
        <section id="tentang" className="container-page py-11 md:py-20 scroll-mt-16">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
              {about.content.badge}
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 md:text-4xl">
              {about.content.title}
            </h2>
          </div>
          <div className="mt-6 md:mt-8 grid gap-6 md:gap-10 md:grid-cols-2 items-start">
            <div className="space-y-4 md:space-y-5 text-sm sm:text-base leading-7 sm:leading-8 text-slate-600">
              <p>{about.content.paragraph1}</p>
              <p>{about.content.paragraph2}</p>
              <p>{about.content.paragraph3}</p>
            </div>
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 md:p-8 shadow-sm">
              <h3 className="text-lg font-bold text-slate-900">
                {about.content.commitmentTitle}
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                {about.content.commitmentBody}
              </p>
              <div className="mt-6 rounded-2xl bg-brand-mint p-5">
                <div className="text-xs font-bold uppercase tracking-wider text-brand-green">
                  Nilai-Nilai Utama
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-700">
                  {aboutValues.map((val) => (
                    <span key={val} className="rounded-lg bg-white px-3 py-1.5 shadow-xs">
                      {val}
                    </span>
                  ))}
                </div>
              </div>
              <p className="mt-5 text-xs text-slate-500 leading-relaxed">
                {about.content.commitmentNote}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Legalitas Yayasan */}
      {legalitas.isPublished && (
        <section id="legalitas" className="border-t border-slate-100 bg-white py-11 md:py-20 scroll-mt-16">
          <div className="container-page">
            <div className="grid gap-7 md:gap-10 lg:grid-cols-[0.9fr_1.1fr] items-start">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
                  {legalitas.content.badge}
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 md:text-4xl">
                  {legalitas.content.title}
                </h2>
                <p className="mt-3 md:mt-4 text-sm md:text-base leading-relaxed text-slate-600">
                  {legalitas.content.summary}
                </p>

                <div className="mt-5 md:mt-6 space-y-3 rounded-2xl sm:rounded-3xl border border-emerald-100 bg-brand-mint/40 p-4 sm:p-6">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Keputusan Menteri Hukum RI
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-extrabold text-brand-green">
                      {legalitas.content.skNumber}
                    </p>
                  </div>
                  <div className="border-t border-emerald-200/60 pt-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Daftar Yayasan
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-slate-800">
                      {legalitas.content.registerNumber}
                    </p>
                  </div>
                  <div className="border-t border-emerald-200/60 pt-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Tanggal Pengesahan
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-800">
                      {legalitas.content.establishedDate}
                    </p>
                  </div>
                  <div className="border-t border-emerald-200/60 pt-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Akta Notaris &amp; Kedudukan
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      {legalitas.content.notaryNote}
                    </p>
                  </div>
                </div>
              </div>

              <LegalitasGallery />
            </div>
          </div>
        </section>
      )}

      {/* Visi dan Misi Yayasan */}
      {visiMisi.isPublished && (
        <section id="visi-misi" className="border-t border-slate-100 bg-gradient-to-b from-white to-brand-mint/30 py-11 md:py-20 scroll-mt-16">
          <div className="container-page">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
                {visiMisi.content.badge}
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 md:text-4xl">
                {visiMisi.content.title}
              </h2>
              <p className="mt-2 md:mt-3 text-sm md:text-base leading-relaxed text-slate-600">
                {visiMisi.content.subtitle}
              </p>
            </div>

            {/* Kartu Visi */}
            <div className="mt-6 md:mt-10 rounded-3xl md:rounded-[2rem] bg-gradient-to-br from-brand-green to-[#0a6631] p-5 sm:p-7 md:p-10 text-white shadow-xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 md:px-4 md:py-1.5 text-[11px] md:text-xs font-extrabold uppercase tracking-widest text-brand-lime">
                <span className="h-2 w-2 rounded-full bg-brand-lime" />
                Visi Yayasan
              </span>
              <blockquote className="mt-3.5 md:mt-5 text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold leading-snug text-white">
                &ldquo;{visiMisi.content.visi}&rdquo;
              </blockquote>
            </div>

            {/* Daftar Misi */}
            <div className="mt-8 md:mt-10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  Misi Yayasan Rumah Manusia Damai
                </h3>
                <span className="rounded-full bg-brand-mint px-3.5 py-1 text-xs font-bold text-brand-green border border-emerald-200">
                  {misiItems.length} Misi Utama
                </span>
              </div>

              <div className="mt-4 md:mt-6 grid gap-3 md:gap-4 md:grid-cols-2">
                {misiItems.map((item, idx) => {
                  const isLastOdd = idx === misiItems.length - 1 && misiItems.length % 2 === 1;
                  return (
                    <article
                      key={`${idx}-${item.title}`}
                      className={`rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs transition hover:border-brand-green/40 hover:shadow-md ${isLastOdd ? "md:col-span-2" : ""
                        }`}
                    >
                      <div className="flex items-start gap-3 sm:gap-4">
                        <span className="grid h-8 w-8 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-xl sm:rounded-2xl bg-brand-mint text-xs sm:text-sm font-extrabold text-brand-green border border-emerald-200">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-base font-bold text-slate-900">
                            {item.title}
                          </h4>
                          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Program Utama & Rincian Kegiatan */}
      <section id="program" className="bg-slate-50 py-11 md:py-20 border-y border-slate-200 scroll-mt-16">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-3 md:gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-green">Fokus & Aksi Nyata</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 md:text-4xl">5 Pilar Program Kebaikan</h2>
            </div>
            <p className="max-w-md text-xs sm:text-sm text-slate-500">
              Ikhtiar terstruktur dan berkesinambungan untuk menjawab kebutuhan mendasar masyarakat.
            </p>
          </div>

          <div className="mt-6 md:mt-10 grid gap-4 md:gap-6 md:grid-cols-2">
            {programs.map((prog, idx) => (
              <article
                key={prog.no}
                className={`flex flex-col justify-between rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 md:p-8 shadow-sm transition hover:shadow-md ${idx === programs.length - 1 && programs.length % 2 === 1 ? "md:col-span-2" : ""
                  }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-mint text-2xl">
                      {prog.icon}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                      Pilar {prog.no}
                    </span>
                  </div>
                  <h3 className="mt-5 text-xl font-bold text-slate-900">{prog.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{prog.desc}</p>

                  <div className="mt-6 border-t border-slate-100 pt-5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-brand-green">Rincian Kegiatan:</h4>
                    <ul className="mt-3 space-y-2 text-sm text-slate-600">
                      {prog.activities.map((act, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand-lime/30 text-[10px] font-bold text-brand-green">
                            ✓
                          </span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {prog.gallery && prog.gallery.photos.length > 0 && (
                    <div className="mt-6 rounded-2xl border border-emerald-100 bg-brand-mint/40 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-green">
                          {prog.gallery.tag}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {prog.gallery.photos.length} Foto
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-slate-800">
                        {prog.gallery.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        📍 {prog.gallery.location}
                      </p>
                      <div className="mt-3 grid grid-cols-4 gap-2">
                        {prog.gallery.photos.slice(0, 4).map((photo, pIdx) => (
                          <Link
                            key={photo.src}
                            href={`/program/${prog.slug}#dokumentasi`}
                            className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-white"
                          >
                            <img
                              src={photo.src}
                              alt={photo.caption}
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                            {pIdx === 3 && prog.gallery!.photos.length > 4 && (
                              <span className="absolute inset-0 grid place-items-center bg-slate-900/55 text-xs font-extrabold text-white">
                                +{prog.gallery!.photos.length - 4} Foto
                              </span>
                            )}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-8 border-t border-slate-100 pt-5">
                    <Link
                      href={`/program/${prog.slug}`}
                      className="btn-primary w-full text-center text-xs flex items-center justify-center gap-2"
                    >
                      <span>Lihat Rincian & Dokumentasi Program</span>
                      <span>→</span>
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Campaign Pilihan */}
      {campaigns.length > 0 && (
        <section id="campaign" className="bg-white py-11 md:py-20 scroll-mt-16">
          <div className="container-page">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-green">Donasi Sekarang</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">Campaign Pilihan</h2>
            <div className="mt-6 md:mt-8 grid gap-4 md:gap-6 md:grid-cols-2 lg:grid-cols-3">
              {campaigns.map((campaign) => {
                const collected = collectedMap.get(campaign.id) ?? 0n;
                const progress = Math.min(100, Number((collected * 100n) / (campaign.targetAmount || 1n)));
                return (
                  <article key={campaign.id} className="overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
                    <div className="grid h-32 md:h-40 place-items-center bg-gradient-to-br from-brand-green to-brand-lime text-4xl md:text-5xl text-white">
                      ♡
                    </div>
                    <div className="p-5 sm:p-6">
                      <p className="text-xs font-bold uppercase tracking-wider text-brand-green">{campaign.pillar.name}</p>
                      <h3 className="mt-2 text-lg font-bold text-slate-900">{campaign.title}</h3>
                      <p className="mt-2 line-clamp-2 text-sm text-slate-500">{campaign.shortDescription}</p>
                      <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-green" style={{ width: `${progress}%` }} />
                      </div>
                      <div className="mt-2 flex justify-between text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">{rupiah(collected)}</span>
                        <span>{progress}%</span>
                      </div>
                      <Link href={`/campaign/${campaign.slug}`} className="btn-primary mt-5 w-full">
                        Lihat Campaign
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Susunan Pengurus Yayasan */}
      <section id="pengurus" className="container-page py-11 md:py-20 scroll-mt-16">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">Struktur Organisasi</p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 md:text-4xl">
            Pengurus Yayasan Rumah Manusia Damai
          </h2>
          <p className="mt-2.5 md:mt-3 text-xs sm:text-sm text-slate-500">
            Dipimpin dan dibina oleh tokoh profesional dan cendekiawan yang berintegritas dan berdedikasi tinggi bagi umat dan bangsa.
          </p>
        </div>

        <div className="mt-8 md:mt-14 space-y-8 md:space-y-14">
          {ORG_GROUP_META.map((group) => {
            const members = orgMembers.filter((m) => m.groupType === group.key);
            if (members.length === 0) return null;

            return (
              <div key={group.key}>
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <span className="h-2 w-2 rounded-full bg-brand-green"></span>
                  <h3 className="text-sm sm:text-lg font-bold text-slate-800 uppercase tracking-wider">
                    {group.label}
                  </h3>
                </div>
                <div className="mt-4 md:mt-6 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
                  {members.map((member) => {
                    const initial = member.fullName.trim().charAt(0).toUpperCase() || "R";
                    const isLocalStatic = Boolean(member.photoUrl?.startsWith("/"));

                    return (
                      <div
                        key={member.id}
                        className={`group overflow-hidden rounded-2xl sm:rounded-3xl border bg-white p-3 sm:p-5 shadow-sm transition hover:shadow-md flex flex-col justify-between ${member.isHighlighted ? "border-brand-green/30" : "border-slate-200"
                          }`}
                      >
                        <div>
                          <div className="relative mb-2.5 sm:mb-4 aspect-[4/5] w-full overflow-hidden rounded-xl sm:rounded-2xl bg-slate-100">
                            {member.photoUrl ? (
                              isLocalStatic ? (
                                <Image
                                  src={member.photoUrl}
                                  alt={member.fullName}
                                  fill
                                  loading="lazy"
                                  className="object-cover object-top transition duration-300 group-hover:scale-105"
                                  sizes="(max-width: 640px) 48vw, (max-width: 1024px) 45vw, 33vw"
                                />
                              ) : (
                                <img
                                  src={member.photoUrl}
                                  alt={member.fullName}
                                  loading="lazy"
                                  className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                                />
                              )
                            ) : (
                              <div className="grid h-full w-full place-items-center bg-brand-mint text-3xl sm:text-5xl font-black text-brand-green">
                                {initial}
                              </div>
                            )}
                          </div>
                          <span
                            className={`inline-block rounded-full px-2.5 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-[11px] uppercase tracking-wide ${member.isHighlighted
                                ? "bg-brand-green font-bold text-white"
                                : "bg-slate-100 font-semibold text-slate-700"
                              }`}
                          >
                            {member.roleTitle}
                          </span>
                          <h4 className="mt-2 sm:mt-3 font-bold text-slate-900 text-xs sm:text-base leading-snug">
                            {member.fullName}
                          </h4>
                        </div>
                        <p className="mt-2 sm:mt-3 border-t border-slate-100 pt-2 sm:pt-3 text-[11px] sm:text-xs text-slate-500 line-clamp-2 sm:line-clamp-none">
                          {member.subtitle || group.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Informasi Kontak & Rekening Resmi */}
      <section id="kontak" className="bg-slate-50 py-11 md:py-20 border-t border-slate-200 scroll-mt-16">
        <div className="container-page">
          <div className="max-w-2xl">
            <span className="inline-block rounded-full bg-brand-lime/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-green">
              Informasi Resmi & Layanan
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-900 md:text-4xl">
              Kantor & Rekening Yayasan
            </h2>
            <p className="mt-2 text-xs sm:text-sm font-semibold text-brand-green italic">
              &ldquo;{contact.tagline}&rdquo;
            </p>
          </div>

          <div className="mt-6 md:mt-10 grid gap-4 md:gap-6 md:grid-cols-3">
            {/* Card Kantor Pusat & Cabang */}
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs flex flex-col justify-between">
              <div>
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-mint text-2xl">
                  📍
                </div>
                <h3 className="mt-5 text-base font-bold text-slate-900">Alamat Kantor Yayasan</h3>
                <p className="mt-1 text-xs font-bold text-brand-green uppercase">
                  {contact.officeName}
                </p>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600">
                  <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-100">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand-green">
                      Kantor Pusat
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-slate-700">{contact.officeAddress}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-100">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Kantor Cabang
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-slate-700">{contact.branchOfficeAddress}</p>
                  </div>
                </div>
              </div>
              <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-400">
                Pusat operasional dan koordinasi kegiatan kemanusiaan.
              </div>
            </div>

            {/* Card Rekening Bank */}
            <div className="rounded-2xl sm:rounded-3xl border-2 border-brand-green bg-brand-mint/50 p-5 sm:p-7 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-green text-2xl text-white">
                    🏦
                  </div>
                  <span className="rounded-full bg-brand-green px-3 py-1 text-xs font-bold text-white uppercase">
                    Rekening Resmi
                  </span>
                </div>
                <h3 className="mt-5 text-base font-bold text-slate-900">
                  {contact.bankName} ({contact.bankShort})
                </h3>
                <div className="mt-3 rounded-2xl bg-white p-4 border border-brand-green/20">
                  <p className="text-xs text-slate-500">Nomor Rekening Donasi:</p>
                  <p className="mt-1 font-mono text-2xl font-black text-brand-green tracking-wider">
                    {contact.bankAccountNumber}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-slate-700">
                    a.n. {contact.bankAccountHolder}
                  </p>
                </div>
                {viewer.isDonor ? (
                  <QrisPaymentCard variant="compact" />
                ) : viewer.isAdmin ? (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
                    <p className="font-bold">Mode Pengelola / Admin</p>
                    <p className="mt-1">
                      Akun admin tidak memiliki akses untuk transaksi donasi.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-brand-green/20 bg-white p-4 text-xs text-slate-600">
                    <p className="font-bold text-slate-800">Ingin Donasi via QRIS Resmi?</p>
                    <p className="mt-1">
                      Donatur wajib masuk terlebih dahulu sebelum membuka formulir donasi &amp; QRIS resmi.
                    </p>
                    <Link
                      href="/login?callbackUrl=%2Fdashboard"
                      className="btn-primary mt-3 w-full text-center text-xs py-2"
                    >
                      Masuk Akun Donatur →
                    </Link>
                  </div>
                )}
              </div>
              <div className="mt-4 text-xs text-slate-500">
                Menerima dana sosial, zakat, infak, sedekah, dan wakaf (ZISWAF).
              </div>
            </div>

            {/* Card Layanan Telepon */}
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs flex flex-col justify-between">
              <div>
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-mint text-2xl">
                  📞
                </div>
                <h3 className="mt-5 text-base font-bold text-slate-900">Layanan Informasi &amp; Konfirmasi</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Hubungi kami untuk konfirmasi donasi, kemitraan, atau informasi program:
                </p>
                <div className="mt-4 space-y-2.5">
                  <a
                    href={`https://wa.me/${contact.whatsappDigits}?text=Assalamu%27alaikum%20Admin%20Utama%20Yayasan%20Rumah%20Manusia%20Damai%2C%20saya%20ingin%20berkomunikasi%20terkait%20donasi%20%2F%20informasi%20program.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-xl border border-brand-green/30 bg-brand-mint/40 px-4 py-3 text-sm font-bold text-slate-900 hover:border-brand-green hover:bg-brand-mint transition"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-brand-green">
                        <span>WhatsApp Admin Utama</span>
                      </div>
                      <div className="mt-0.5 text-base tracking-tight">{contact.whatsappNumber}</div>
                    </div>
                    <span className="text-xs font-bold text-brand-green">Chat →</span>
                  </a>

                  <a
                    href={`https://wa.me/${contact.backupWhatsappDigits}?text=Assalamu%27alaikum%20Admin%20Yayasan%20Rumah%20Manusia%20Damai%2C%20saya%20ingin%20berkomunikasi%20terkait%20donasi%20%2F%20informasi%20program.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-brand-green hover:bg-brand-mint/30 transition"
                  >
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500">WhatsApp Admin Cadangan</div>
                      <div className="mt-0.5 text-sm font-bold tracking-tight">{contact.backupWhatsappNumber}</div>
                    </div>
                    <span className="text-xs font-bold text-slate-600">Chat →</span>
                  </a>

                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Email Resmi Yayasan
                    </div>
                    <a
                      href={`mailto:${contact.officialEmail}`}
                      className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800 hover:text-brand-green transition"
                    >
                      <span className="truncate">✉️ {contact.officialEmail}</span>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-brand-green">
                        Utama
                      </span>
                    </a>
                    <a
                      href={`mailto:${contact.backupEmail}`}
                      className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 hover:text-brand-green transition"
                    >
                      <span className="truncate">✉️ {contact.backupEmail}</span>
                      <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                        Cadangan
                      </span>
                    </a>
                  </div>

                  <SocialMediaLinks
                    instagramUrl={contact.instagramUrl}
                    instagramHandle={contact.instagramHandle}
                    tiktokUrl={contact.tiktokUrl}
                    tiktokHandle={contact.tiktokHandle}
                    youtubeUrl={contact.youtubeUrl}
                    youtubeHandle={contact.youtubeHandle}
                  />
                </div>
              </div>
              <div className="mt-4 text-xs text-slate-400">
                {contact.serviceHours}
              </div>
            </div>
          </div>

          {/* Google Maps Lokasi Kantor Yayasan */}
          <div className="mt-6 md:mt-10 overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 md:p-8 shadow-xs">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 md:pb-6 md:flex-row md:items-center">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-green/10 px-3 py-1 text-xs font-bold text-brand-green uppercase tracking-wide">
                  <span>📍</span> Lokasi Kantor Yayasan
                </span>
                <h3 className="mt-2 text-xl font-bold text-slate-900">
                  {contact.officeName}
                </h3>
                <div className="mt-1.5 space-y-1 text-xs sm:text-sm text-slate-600">
                  <p>
                    <strong className="text-slate-800">Kantor Pusat:</strong> {contact.officeAddress}
                  </p>
                  <p>
                    <strong className="text-slate-800">Kantor Cabang:</strong> {contact.branchOfficeAddress}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <a
                  href={contact.mapsSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary inline-flex items-center gap-2 text-xs font-bold shadow-sm"
                >
                  <span>Rute Kantor Pusat</span>
                  <span>↗</span>
                </a>
                {contact.branchMapsSearchUrl && (
                  <a
                    href={contact.branchMapsSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary inline-flex items-center gap-2 text-xs font-bold"
                  >
                    <span>Rute Kantor Cabang</span>
                    <span>↗</span>
                  </a>
                )}
              </div>
            </div>

            {/* Embed Map Interaktif */}
            <div className="mt-4 md:mt-6 h-[240px] sm:h-[320px] md:h-[400px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-inner">
              <iframe
                title="Peta Lokasi Yayasan Rumah Manusia Damai"
                src={contact.mapsEmbedUrl}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen={false}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Transparansi Banner */}
      {transparency.isPublished && (
        <section id="transparansi" className="bg-brand-mint py-10 md:py-16 border-t border-slate-200">
          <div className="container-page flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">{transparency.content.title}</h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-xl">
                {transparency.content.description}
              </p>
            </div>
            <Link href="/transparansi" className="btn-primary w-full sm:w-auto shrink-0">
              {transparency.content.buttonLabel}
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
