import Link from "next/link";
import Image from "next/image";
import { auth, signOut } from "@/auth";

export async function Navbar() {
  const session = await auth();
  const userName = session?.user?.name || "Donatur";
  const userImage = session?.user?.image;
  const initial = userName.trim().charAt(0).toUpperCase() || "D";
  const roles = session?.user?.roles ?? [];
  const isAdmin = roles.some((role) =>
    ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"].includes(role)
  );

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold text-brand-green">
          <Image
            src="/logo.png"
            alt="Yayasan Rumah Manusia Damai"
            width={180}
            height={44}
            className="h-10 w-auto object-contain"
            priority
          />
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
          <Link href="/#tentang">Tentang Kami</Link>
          <Link href="/#program">Program</Link>
          <Link href="/#pengurus">Pengurus</Link>
          <Link href="/#kontak">Kontak</Link>
          <Link href="/#transparansi">Transparansi</Link>
        </nav>
        <div className="flex items-center gap-3 text-sm">
          {session?.user ? (
            <>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-brand-green border border-emerald-200 hover:bg-emerald-100 transition"
                >
                  Panel Admin
                </Link>
              )}
              <Link
                href="/dashboard"
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-3 font-semibold text-slate-700 hover:border-brand-green/50 hover:text-brand-green transition"
              >
                {userImage ? (
                  <img
                    src={userImage}
                    alt={userName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-green text-xs font-bold text-white">
                    {initial}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[140px] truncate">{userName}</span>
                <span className="sm:hidden">Profil</span>
              </Link>
              <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}>
                <button className="text-slate-600 hover:text-red-600 font-medium">Keluar</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="font-semibold text-brand-green">Masuk</Link>
              <Link href="/register" className="btn-primary">Daftar</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
