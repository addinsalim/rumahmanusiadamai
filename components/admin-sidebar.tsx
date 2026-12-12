"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type AdminSidebarCounts = {
  pendingDonations: number;
  pendingAllocations: number;
  waitingChatbot: number;
  programDocs: number;
  orgMembers: number;
};

type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: string;
  badge?: number;
  badgeTone?: "amber" | "emerald" | "slate";
  visible: boolean;
};

export function AdminSidebar({
  userName,
  roles,
  counts
}: {
  userName: string;
  roles: string[];
  counts: AdminSidebarCounts;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isSuperAdmin = roles.includes("SUPER_ADMIN");
  const canManageCampaign = roles.some((r) =>
    ["CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"].includes(r)
  );
  const canManageContent = roles.some((r) =>
    ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"].includes(r)
  );

  const rawItems: NavItem[] = [
    {
      href: "/admin",
      label: "Ringkasan Panel",
      description: "Statistik utama & audit log",
      icon: "📊",
      visible: true
    },
    {
      href: "/admin/campaigns",
      label: "Campaign & Donasi",
      description: "Target, nominal masuk & verifikasi",
      icon: "💝",
      badge: counts.pendingDonations > 0 ? counts.pendingDonations : undefined,
      badgeTone: "amber",
      visible: canManageCampaign
    },
    {
      href: "/admin/allocations",
      label: "Rekap & Penyaluran",
      description: "Alokasi & dana tersalurkan",
      icon: "💸",
      badge: counts.pendingAllocations > 0 ? counts.pendingAllocations : undefined,
      badgeTone: "amber",
      visible: canManageCampaign
    },
    {
      href: "/admin/programs",
      label: "Capaian & Program",
      description: "Dokumentasi & pilar kebaikan",
      icon: "📋",
      badge: counts.programDocs,
      badgeTone: "slate",
      visible: canManageContent
    },
    {
      href: "/admin/organization",
      label: "Struktur Organisasi",
      description: "Pendiri, pengurus & foto profil",
      icon: "🏛️",
      badge: counts.orgMembers,
      badgeTone: "slate",
      visible: canManageContent
    },
    {
      href: "/admin/cms",
      label: "CMS Konten Web",
      description: "Hero, Tentang, Kontak & Footer",
      icon: "📝",
      visible: canManageContent
    },
    {
      href: "/admin/chatbot",
      label: "AI Chatbot & Live Chat",
      description: "Handover, RAG & analitik",
      icon: "🤖",
      badge: counts.waitingChatbot > 0 ? counts.waitingChatbot : undefined,
      badgeTone: "emerald",
      visible: true
    },
    {
      href: "/admin/users",
      label: "Akun & Hak Akses",
      description: "Kelola admin & donatur",
      icon: "👥",
      visible: isSuperAdmin
    },
    {
      href: "/admin/settings",
      label: "Pengaturan Akun",
      description: "Profil, No. HP & password saya",
      icon: "⚙️",
      visible: true
    }
  ];

  const items = rawItems.filter((item) => item.visible);

  const activeItem =
    items.find((item) =>
      item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href)
    ) || items[0];

  const renderNavLinks = (onSelect?: () => void) => (
    <div className="flex h-full flex-col justify-between p-4 sm:p-5">
      <div className="space-y-5">
        {/* Identitas Admin */}
        <div className="rounded-2xl border border-emerald-200/80 bg-brand-mint/35 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-brand-green">
            Panel Administrasi
          </p>
          <p className="mt-1 truncate text-sm font-extrabold text-slate-900">{userName}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {roles.map((r) => (
              <span
                key={r}
                className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-brand-green border border-emerald-200"
              >
                {r}
              </span>
            ))}
          </div>
        </div>

        {/* Menu Fitur Admin */}
        <nav aria-label="Menu Panel Admin" className="space-y-1.5">
          <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Fitur Pengelolaan
          </p>
          {items.map((item) => {
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onSelect}
                className={`group flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5 transition ${
                  isActive
                    ? "bg-brand-green text-white shadow-sm shadow-brand-green/20"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base ${
                      isActive ? "bg-white/20" : "bg-slate-100 group-hover:bg-white"
                    }`}
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold leading-tight">{item.label}</p>
                    <p
                      className={`mt-0.5 truncate text-[11px] ${
                        isActive ? "text-white/80" : "text-slate-400"
                      }`}
                    >
                      {item.description}
                    </p>
                  </div>
                </div>

                {item.badge !== undefined && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      isActive
                        ? "bg-white text-brand-green"
                        : item.badgeTone === "amber"
                          ? "bg-amber-100 text-amber-800"
                          : item.badgeTone === "emerald"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Tautan Cepat Publik */}
      <div className="mt-6 space-y-1.5 border-t border-slate-200 pt-4 text-xs">
        <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Pratinjau Publik (Tab Baru)
        </p>
        <a
          href="/transparansi"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSelect}
          className="flex items-center justify-between rounded-xl px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100 hover:text-brand-green transition"
        >
          <span>Pusat Transparansi</span>
          <span>↗</span>
        </a>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSelect}
          className="flex items-center justify-between rounded-xl px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100 hover:text-brand-green transition"
        >
          <span>Lihat Website Publik</span>
          <span>↗</span>
        </a>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile / Tablet Bar (< lg) */}
      <div className="sticky top-16 z-10 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:border-brand-green hover:text-brand-green transition"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d={mobileOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"}
              />
            </svg>
            <span>Menu Admin</span>
          </button>

          {activeItem && (
            <span className="truncate rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-brand-green border border-emerald-200">
              {activeItem.icon} {activeItem.label}
            </span>
          )}
        </div>

        {mobileOpen && (
          <div className="mt-3 max-h-[75vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-lg">
            {renderNavLinks(() => setMobileOpen(false))}
          </div>
        )}
      </div>

      {/* Desktop Left Sidebar (>= lg) */}
      <aside className="hidden lg:block lg:w-72 lg:shrink-0 lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
          {renderNavLinks()}
        </div>
      </aside>
    </>
  );
}
