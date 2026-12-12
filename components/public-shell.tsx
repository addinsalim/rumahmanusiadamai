"use client";

import { usePathname } from "next/navigation";

export function PublicShell({
  navbar,
  footer,
  chatWidget,
  children
}: {
  navbar: React.ReactNode;
  footer: React.ReactNode;
  chatWidget: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <>
      {navbar}
      <div className="flex-1">{children}</div>
      {footer}
      {chatWidget}
    </>
  );
}
