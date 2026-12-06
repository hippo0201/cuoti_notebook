import { requirePageUser } from "@/lib/auth";
import { listSubjectsForUser } from "@/lib/subjects";
import { SubjectManager } from "@/components/SubjectManager";

export const dynamic = "force-dynamic";

export default async function SubjectsPage() {
  const user = await requirePageUser();
  const subjects = listSubjectsForUser(user.id);

  return <SubjectManager initialSubjects={subjects} />;
}
