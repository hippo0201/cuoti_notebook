import { requirePageUser } from "@/lib/cuoti/auth";
import { listSubjectsForUser } from "@/lib/cuoti/subjects";
import { SubjectManager } from "@/components/cuoti/SubjectManager";

export const dynamic = "force-dynamic";

export default async function SubjectsPage() {
  const user = await requirePageUser();
  const subjects = listSubjectsForUser(user.id);

  return <SubjectManager initialSubjects={subjects} />;
}
