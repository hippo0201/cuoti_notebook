import { requirePageUser } from "@/lib/cuoti/auth";
import { AppShell } from "@/components/cuoti/AppShell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requirePageUser();
  return <AppShell username={user.username}>{children}</AppShell>;
}
