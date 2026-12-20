import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/cuoti/auth";
import { AuthForm } from "@/components/cuoti/AuthForm";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/mistakes");
  }
  return <AuthForm mode="register" />;
}
