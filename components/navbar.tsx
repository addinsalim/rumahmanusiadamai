import Link from "next/link";
import Image from "next/image";
import { auth, signOut } from "@/auth";
import { MobileNav } from "@/components/mobile-nav";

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
      <div className="container-page relative flex h-16 items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-2 font-bold text-brand-green shrink-0">
          <Image
            src="/logo.png"
            alt="Yayasan Rumah Manusia Damai"
            width={180}
            height={44}
            className="h-9 w-auto object-contain sm:h-10"
            priority
          />
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
          <Link href="/#tentang" className="hover:text-brand-green transition">Tentang Kami</Link>
          <Link href="/#program" className="hover:text-brand-green transition">Program</Link>
          <Link href="/#pengurus" className="hover:text-brand-green transition">Pengurus</Link>
          <Link href="/#kontak" className="hover:text-brand-green transition">Kontak</Link>
          <Link href="/transparansi" className="hover:text-brand-green transition">Transparansi</Link>
        </nav>

        <div className="flex items-center gap-2 text-sm sm:gap-3">
          {session?.user ? (
            <>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="hidden sm:inline-flex rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-brand-green border border-emerald-200 hover:bg-emerald-100 transition"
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
                <span className="hidden sm:inline max-w-[130px] truncate">{userName}</span>
                <span className="sm:hidden text-xs">Profil</span>
              </Link>
              <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}>
                <button className="text-xs sm:text-sm text-slate-600 hover:text-red-600 font-medium">
                  Keluar
                </button>
              </form>
            </>
          ) : (
            <div className="hidden md:flex items-center gap-3">
              <Link href="/login" className="font-semibold text-brand-green">Masuk</Link>
              <Link href="/register" className="btn-primary">Daftar</Link>
            </div>
          )}

          <MobileNav isLoggedIn={Boolean(session?.user)} isAdmin={isAdmin} />
        </div>
      </div>
    </header>
  );
}
