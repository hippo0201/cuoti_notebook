import { requirePageUser } from "@/lib/cuoti/auth";
import { listMistakesForUser } from "@/lib/cuoti/mistakes";
import { listSubjectsForUser } from "@/lib/cuoti/subjects";
import { MistakesDashboard } from "@/components/cuoti/MistakesDashboard";

export const dynamic = "force-dynamic";

export default async function MistakesPage({
  searchParams,
}: {
  searchParams: Promise<{ subjectId?: string; q?: string; sort?: string }>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;
  const subjectId = params.subjectId?.trim() || "all";
  const q = params.q ?? "";
  const sort = params.sort === "oldest" ? "oldest" : "newest";

  const subjects = listSubjectsForUser(user.id);
  const mistakes = listMistakesForUser(user.id, { subjectId, q, sort });

  return (
    <MistakesDashboard
      initialMistakes={mistakes}
      subjects={subjects}
      initialSubjectId={subjectId}
      initialQuery={q}
      initialSort={sort}
    />
  );
}
