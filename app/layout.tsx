import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { NavigationProgress } from "@/components/navigation-progress";
import { LazyChatWidget } from "@/components/chatbot/lazy-chat-widget";
import { PublicShell } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "Rumah Manusia Damai — Bersama Menebar Kebaikan",
  description:
    "Lembaga Sosial dan Kemanusiaan Yayasan Rumah Manusia Damai (RMD). Menebar Kebaikan, Membangun Kemanusiaan, Mewujudkan Kedamaian."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className="flex min-h-screen flex-col">
        <NavigationProgress />
        <PublicShell
          navbar={<Navbar />}
          footer={<Footer />}
          chatWidget={<LazyChatWidget />}
        >
          {children}
        </PublicShell>
      </body>
    </html>
  );
}
