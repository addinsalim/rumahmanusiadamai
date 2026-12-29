type SocialLinksProps = {
  instagramUrl?: string;
  instagramHandle?: string;
  tiktokUrl?: string;
  tiktokHandle?: string;
  youtubeUrl?: string;
  youtubeHandle?: string;
  compact?: boolean;
};

/** Displays clickable official Instagram, TikTok, and YouTube links for the foundation. */
export function SocialMediaLinks({
  instagramUrl,
  instagramHandle = "@yayasanrumada",
  tiktokUrl,
  tiktokHandle = "@yayasan.rumah.man3",
  youtubeUrl,
  youtubeHandle = "@rumadachannel",
  compact = false
}: SocialLinksProps) {
  const items = [
    {
      name: "Instagram",
      handle: instagramHandle,
      url: instagramUrl,
      badgeClass: "border-pink-200 bg-pink-50/70 text-pink-700 hover:border-pink-300 hover:bg-pink-50",
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      )
    },
    {
      name: "TikTok",
      handle: tiktokHandle,
      url: tiktokUrl,
      badgeClass: "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 hover:bg-slate-100",
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.81a8.23 8.23 0 0 0 4.77 1.52V6.9a4.84 4.84 0 0 1-1.01-.21Z" />
        </svg>
      )
    },
    {
      name: "YouTube",
      handle: youtubeHandle,
      url: youtubeUrl,
      badgeClass: "border-rose-200 bg-rose-50/70 text-rose-700 hover:border-rose-300 hover:bg-rose-50",
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
          <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.81ZM9.55 15.57V8.43L15.82 12l-6.27 3.57Z" />
        </svg>
      )
    }
  ].filter((item) => Boolean(item.url));

  if (items.length === 0) return null;

  return (
    <div className={compact ? "pt-1.5" : "rounded-xl border border-slate-200 bg-white px-4 py-3"}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Media Sosial Resmi
      </div>
      <div className={compact ? "mt-2 flex flex-wrap gap-1.5" : "mt-2 grid gap-2"}>
        {items.map((item) => (
          <a
            key={item.name}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${item.name} Yayasan Rumah Manusia Damai (${item.handle})`}
            className={`inline-flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${item.badgeClass}`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {item.icon}
              <span className="truncate">
                {compact ? item.name : `${item.name} · ${item.handle}`}
              </span>
            </span>
            {!compact && (
              <span className="shrink-0 text-[10px] font-semibold opacity-75">Buka ↗</span>
            )}
          </a>
        ))}
      </div>
    </div>
  );
}
