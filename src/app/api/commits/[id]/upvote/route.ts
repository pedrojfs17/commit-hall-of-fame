import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commits } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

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

  await db
    .update(commits)
    .set({ upvotes: sql`${commits.upvotes} + 1` })
    .where(eq(commits.id, commitId));

  return NextResponse.json({ upvotes: commit.upvotes + 1 });
}
