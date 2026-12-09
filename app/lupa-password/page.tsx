import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isSmtpConfigured } from "@/lib/mail";
import ForgotPasswordClient from "./forgot-password-client";

export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const session = await auth();
  if (session?.user?.id) {
    redirect("/dashboard");
  }

  return <ForgotPasswordClient smtpConfigured={isSmtpConfigured()} />;
}
