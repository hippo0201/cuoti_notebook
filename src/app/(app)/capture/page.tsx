import { requirePageUser } from "@/lib/auth";
import { listSubjectsForUser } from "@/lib/subjects";
import { CropWorkbench } from "@/components/CropWorkbench";

export const dynamic = "force-dynamic";

export default async function CapturePage() {
  const user = await requirePageUser();
  const subjects = listSubjectsForUser(user.id);

  return <CropWorkbench subjects={subjects} />;
}
