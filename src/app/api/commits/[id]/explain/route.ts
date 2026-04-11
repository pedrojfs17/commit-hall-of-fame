import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commits, commitCategories } from "@/db/schema";
import { eq } from "drizzle-orm";
import { explainCommit } from "@/lib/explainer";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const commitId = parseInt(id, 10);

  if (isNaN(commitId)) {
    return NextResponse.json({ error: "Invalid commit ID" }, { status: 400 });
  }

  const commit = await db.query.commits.findFirst({
    where: eq(commits.id, commitId),
  });

  if (!commit) {
    return NextResponse.json({ error: "Commit not found" }, { status: 404 });
  }

  const cats = await db
    .select()
    .from(commitCategories)
    .where(eq(commitCategories.commitId, commitId));

  const explanation = await explainCommit({
    message: commit.message,
    linesAdded: commit.linesAdded,
    linesRemoved: commit.linesRemoved,
    categories: cats.map((c) => c.category),
  });

  return NextResponse.json({ explanation });
}
