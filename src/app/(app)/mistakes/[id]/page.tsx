import Link from "next/link";
import { requirePageUser } from "@/lib/cuoti/auth";
import { getMistakeDetailForUser } from "@/lib/cuoti/mistakes";
import { listSubjectsForUser } from "@/lib/cuoti/subjects";
import { MistakeDetailViewer } from "@/components/cuoti/MistakeDetailViewer";

export const dynamic = "force-dynamic";

export default async function MistakeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ subjectId?: string; q?: string; sort?: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const query = await searchParams;

  const subjectId = query.subjectId?.trim() || "all";
  const q = query.q ?? "";
  const sort = query.sort === "oldest" ? "oldest" : "newest";

  const detail = getMistakeDetailForUser(user.id, id, { subjectId, q, sort });
  const subjects = listSubjectsForUser(user.id);

  const filterParams = new URLSearchParams();
  if (subjectId !== "all") filterParams.set("subjectId", subjectId);
  if (q.trim()) filterParams.set("q", q.trim());
  if (sort !== "newest") filterParams.set("sort", sort);

  if (!detail) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <h1 className="text-lg font-bold text-slate-900">错题不存在或无权查看</h1>
        <p className="mt-2 text-sm text-slate-500">
          该错题可能已被删除，或不属于当前登录账号。
        </p>
        <Link
          href="/mistakes"
          className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          返回我的错题本
        </Link>
      </div>
    );
  }

  return (
    <MistakeDetailViewer
      key={detail.mistake.id}
      initialMistake={detail.mistake}
      subjects={subjects}
      prevId={detail.prevId}
      nextId={detail.nextId}
      filterQueryString={filterParams.toString()}
    />
  );
}
