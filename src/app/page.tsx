import { getCurrentUser } from "@/lib/cuoti/auth";
import { LaunchCenterHome } from "@/components/launch-center/LaunchCenterHome";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  return <LaunchCenterHome username={user?.username ?? null} />;
}
