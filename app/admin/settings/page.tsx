import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAdminRoles } from "@/lib/auth-helpers";
import { AdminProfileForm } from "@/components/admin-profile-form";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const roles = session.user.roles ?? [];
  if (!isAdminRoles(roles)) redirect("/dashboard");

  const adminRecord = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true
    }
  });

  return (
    <main className="container-page py-10 space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
          Akun &amp; Keamanan Admin
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
          Pengaturan Akun Admin
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Perbarui nama tampilan, nomor ponsel/WhatsApp untuk identitas login, serta ubah kata sandi akun admin Anda.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr] items-start">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-extrabold text-slate-900 mb-4">
            Profil &amp; Ganti Password
          </h2>
          <AdminProfileForm
            initialName={adminRecord?.name || session.user.name || "Admin"}
            email={adminRecord?.email || session.user.email || ""}
            initialPhone={adminRecord?.phone || ""}
          />
        </section>

        <aside className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Informasi Hak Akses</h2>
          <div className="rounded-2xl bg-slate-50 p-4 text-xs space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Email Login:</span>
              <span className="font-bold text-slate-800">{adminRecord?.email || session.user.email}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">No. Ponsel Login:</span>
              <span className="font-bold text-slate-800">{adminRecord?.phone || "Belum diisi"}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Terdaftar Sejak:</span>
              <span className="font-semibold text-slate-700">
                {adminRecord?.createdAt
                  ? new Date(adminRecord.createdAt).toLocaleDateString("id-ID")
                  : "-"}
              </span>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Role Aktif Anda
            </p>
            <div className="flex flex-wrap gap-1.5">
              {roles.map((r) => (
                <span
                  key={r}
                  className="rounded-full bg-brand-mint/70 px-3 py-1 text-xs font-bold text-brand-green border border-emerald-200"
                >
                  {r}
                </span>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
