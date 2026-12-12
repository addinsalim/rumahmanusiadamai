import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isAdminRoles } from "@/lib/auth-helpers";
import LoginClient from "./login-client";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user?.id) {
    redirect(isAdminRoles(session.user.roles) ? "/admin" : "/dashboard");
  }

  const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
  return <LoginClient googleEnabled={googleEnabled} />;
}
