import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CMS_SECTION_DEFS, getCmsSectionsMap } from "@/lib/cms";
import { AdminCmsClient } from "@/components/admin-cms-client";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const roles = session.user.roles ?? [];
  const allowed = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"];
  if (!allowed.some((r) => roles.includes(r))) redirect("/dashboard");

  const sections = await getCmsSectionsMap();

  return (
    <main className="container-page py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
            Content Management System (CMS)
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            Kelola Konten Section Website
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Edit teks Hero, Profil Yayasan, Alamat Kantor, Google Maps, Rekening Donasi, Nomor WhatsApp, serta Banner &amp; Footer.
          </p>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary text-xs"
        >
          Pratinjau Website Publik ↗
        </a>
      </div>

      <AdminCmsClient definitions={CMS_SECTION_DEFS} sections={sections} />
    </main>
  );
}
