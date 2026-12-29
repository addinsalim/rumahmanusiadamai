import Link from "next/link";
import Image from "next/image";
import { getCmsSectionsMap } from "@/lib/cms";
import { SocialMediaLinks } from "@/components/social-links";

export async function Footer() {
  const cms = await getCmsSectionsMap();
  const footerData = cms.footer.content;
  const contactData = cms.contact.content;

  return (
    <footer className="mt-12 md:mt-20 border-t border-slate-200 bg-white pt-10 md:pt-16 pb-24 md:pb-12">
      <div className="container-page">
        <div className="grid gap-7 md:gap-10 md:grid-cols-2 lg:grid-cols-4 pb-8 md:pb-12 border-b border-slate-100">
          {/* Kolom 1: Profil & Tagline */}
          <div className="space-y-4">
            <Link href="/" className="inline-block">
              <Image
                src="/logo.png"
                alt="Yayasan Rumah Manusia Damai"
                width={200}
                height={50}
                className="h-12 w-auto object-contain"
              />
            </Link>
            <p className="text-sm font-semibold text-brand-green italic">
              &ldquo;{footerData.tagline}&rdquo;
            </p>
            <p className="text-xs leading-6 text-slate-500">{footerData.summary}</p>
          </div>

          {/* Kolom 2: Kantor Pusat & Cabang */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Alamat Kantor Yayasan
            </h3>
            <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100 text-xs text-slate-600 leading-relaxed space-y-2.5">
              <p className="font-bold text-slate-900">{contactData.officeName}</p>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-brand-green">Kantor Pusat</p>
                <p>{contactData.officeAddress}</p>
              </div>
              <div className="border-t border-slate-200/70 pt-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Kantor Cabang</p>
                <p>{contactData.branchOfficeAddress}</p>
              </div>
            </div>
          </div>

          {/* Kolom 3: Rekening Resmi */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Rekening Donasi Resmi
            </h3>
            <div className="rounded-2xl border border-brand-green/30 bg-brand-mint/50 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-brand-green uppercase tracking-wide">
                  {contactData.bankName}
                </span>
                <span className="rounded-md bg-brand-green/10 px-2 py-0.5 text-[10px] font-bold text-brand-green">
                  {contactData.bankShort}
                </span>
              </div>
              <div className="font-mono text-lg font-extrabold text-slate-900 tracking-wider">
                {contactData.bankAccountNumber}
              </div>
              <p className="text-[11px] text-slate-500">
                a.n. <strong className="text-slate-700">{contactData.bankAccountHolder}</strong>
              </p>
            </div>
          </div>

          {/* Kolom 4: Kontak & Telepon */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Layanan Informasi &amp; Konfirmasi
            </h3>
            <ul className="space-y-2 text-xs text-slate-600">
              <li>
                <a
                  href={`https://wa.me/${contactData.whatsappDigits}?text=Assalamu%27alaikum%20Admin%20Utama%20Yayasan%20Rumah%20Manusia%20Damai%2C%20saya%20ingin%20bertanya%20seputar%20donasi%20dan%20program.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-brand-mint/40 px-3 py-2.5 text-xs font-bold text-slate-800 hover:border-brand-green hover:text-brand-green transition w-full"
                >
                  <span className="flex items-center gap-2">
                    <span className="text-brand-green font-bold">📞</span>
                    <span>{contactData.whatsappNumber}</span>
                  </span>
                  <span className="text-[10px] font-bold uppercase text-brand-green">Utama</span>
                </a>
              </li>
              <li>
                <a
                  href={`https://wa.me/${contactData.backupWhatsappDigits}?text=Assalamu%27alaikum%20Admin%20Yayasan%20Rumah%20Manusia%20Damai%2C%20saya%20ingin%20bertanya%20seputar%20donasi%20dan%20program.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:border-brand-green hover:text-brand-green transition w-full"
                >
                  <span className="flex items-center gap-2">
                    <span className="text-slate-400 font-bold">📞</span>
                    <span>{contactData.backupWhatsappNumber}</span>
                  </span>
                  <span className="text-[10px] font-semibold uppercase text-slate-400">Cadangan</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${contactData.officialEmail}`}
                  className="inline-flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-brand-green hover:text-brand-green transition w-full"
                >
                  <span className="truncate">✉️ {contactData.officialEmail}</span>
                  <span className="shrink-0 text-[10px] font-bold uppercase text-brand-green">Utama</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${contactData.backupEmail}`}
                  className="inline-flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:border-brand-green hover:text-brand-green transition w-full"
                >
                  <span className="truncate">✉️ {contactData.backupEmail}</span>
                  <span className="shrink-0 text-[10px] font-semibold uppercase text-slate-400">Cadangan</span>
                </a>
              </li>
              <li>
                <SocialMediaLinks
                  compact
                  instagramUrl={contactData.instagramUrl}
                  instagramHandle={contactData.instagramHandle}
                  tiktokUrl={contactData.tiktokUrl}
                  tiktokHandle={contactData.tiktokHandle}
                  youtubeUrl={contactData.youtubeUrl}
                  youtubeHandle={contactData.youtubeHandle}
                />
              </li>
            </ul>
          </div>
        </div>

        {/* Bar Bawah Footer */}
        <div className="mt-8 flex flex-col items-center justify-between gap-4 text-xs text-slate-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} Yayasan Rumah Manusia Damai (RMD). All rights reserved.
          </p>
          <div className="flex gap-6">
            <Link href="/#tentang" className="hover:text-brand-green">
              Tentang Kami
            </Link>
            <Link href="/#program" className="hover:text-brand-green">
              Program
            </Link>
            <Link href="/#pengurus" className="hover:text-brand-green">
              Pengurus
            </Link>
            <Link href="/transparansi" className="hover:text-brand-green">
              Transparansi
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
