import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commits, commitCategories, repositories } from "@/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const category = searchParams.get("category");
  const repoId = searchParams.get("repo_id");
  const sort = searchParams.get("sort") ?? "newest";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)));
  const offset = (page - 1) * limit;

  // Build conditions
  const conditions = [eq(commits.isInteresting, true)];
  if (repoId) {
    conditions.push(eq(commits.repositoryId, parseInt(repoId, 10)));
  }

  // If filtering by category, get matching commit IDs first
  let categoryCommitIds: number[] | null = null;
  if (category) {
    const catCommits = await db
      .select({ commitId: commitCategories.commitId })
      .from(commitCategories)
      .where(eq(commitCategories.category, category));
    categoryCommitIds = catCommits.map((c) => c.commitId);

    if (categoryCommitIds.length === 0) {
      return NextResponse.json({
        commits: [],
        pagination: { page, total_pages: 0, total: 0 },
      });
    }
  }

  // Get total count
  const whereClause = and(...conditions);
  const totalQuery = db
    .select({ count: sql<number>`count(*)` })
    .from(commits)
    .where(whereClause);

  const [{ count: totalRaw }] = await totalQuery;
  let total = totalRaw;

  // Get commits
  const orderBy =
    sort === "upvotes" ? desc(commits.upvotes) : desc(commits.committedAt);

  let results = await db
    .select()
    .from(commits)
    .where(whereClause)
    .orderBy(orderBy)
    .limit(limit)
    .offset(offset);

  // Filter by category in application code if needed
  if (categoryCommitIds) {
    const idSet = new Set(categoryCommitIds);
    results = results.filter((c) => idSet.has(c.id));
    total = categoryCommitIds.length;
  }

  // Enrich with categories and repo info
  const enriched = await Promise.all(
    results.map(async (commit) => {
      const cats = await db
        .select()
        .from(commitCategories)
        .where(eq(commitCategories.commitId, commit.id));

      const repo = await db.query.repositories.findFirst({
        where: eq(repositories.id, commit.repositoryId),
      });

      return {
        id: commit.id,
        message: commit.message,
        author_name: commit.authorName,
        committed_at: commit.committedAt,
        lines_added: commit.linesAdded,
        lines_removed: commit.linesRemoved,
        upvotes: commit.upvotes,
        categories: cats.map((c) => ({
          slug: c.category,
          confidence: c.confidence,
        })),
        repository: repo ? { name: repo.name } : null,
      };
    })
  );

  return NextResponse.json({
    commits: enriched,
    pagination: {
      page,
      total_pages: Math.ceil(total / limit),
      total,
    },
  });
}
