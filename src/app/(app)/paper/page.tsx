import ExamPaperBuilder from "@/components/cuoti/ExamPaperBuilder";
import { requirePageUser } from "@/lib/cuoti/auth";
import { listMistakesForUser, type MistakeDTO } from "@/lib/cuoti/mistakes";

interface PaperPageProps {
  searchParams: Promise<{ ids?: string; title?: string }>;
}

export default async function PaperPage({ searchParams }: PaperPageProps) {
  const user = await requirePageUser();
  const params = await searchParams;
  const allMistakes = listMistakesForUser(user.id);

  const rawIds = typeof params.ids === "string" ? params.ids : "";
  const requestedIds = rawIds
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  let selected: MistakeDTO[];
  if (requestedIds.length > 0) {
    const byId = new Map(allMistakes.map((m) => [m.id, m]));
    selected = requestedIds
      .map((id) => byId.get(id))
      .filter((m): m is MistakeDTO => Boolean(m));
  } else {
    selected = allMistakes;
  }

  const initialTitle =
    typeof params.title === "string" && params.title.trim()
      ? params.title.trim()
      : "错题专项练习卷";

  return <ExamPaperBuilder initialMistakes={selected} initialTitle={initialTitle} />;
}
