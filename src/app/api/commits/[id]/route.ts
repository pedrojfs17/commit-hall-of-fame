import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commits, commitCategories } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function DELETE(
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
    .delete(commitCategories)
    .where(eq(commitCategories.commitId, commitId));

  await db.delete(commits).where(eq(commits.id, commitId));

  return NextResponse.json({ success: true });
}
