import { requirePageUser } from "@/lib/cuoti/auth";
import { listSubjectsForUser } from "@/lib/cuoti/subjects";
import { CropWorkbench } from "@/components/cuoti/CropWorkbench";

export const dynamic = "force-dynamic";

export default async function CapturePage() {
  const user = await requirePageUser();
  const subjects = listSubjectsForUser(user.id);

  return <CropWorkbench subjects={subjects} />;
}
