import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { repositories, commits, commitCategories } from "@/db/schema";
import { eq } from "drizzle-orm";
import { parseGitHubUrl, fetchCommits } from "@/lib/github";
import { classifyCommits } from "@/lib/classifier";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, limit = 100 } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { error: "url is required" },
        { status: 400 }
      );
    }

    const { owner, repo } = parseGitHubUrl(url);
    const repoName = `${owner}/${repo}`;
    const refresh = request.nextUrl.searchParams.get("refresh") === "true";

    // Check if repo already exists
    const existing = await db.query.repositories.findFirst({
      where: eq(repositories.url, url),
    });

    if (existing && !refresh) {
      const interestingCount = await db.query.commits.findMany({
        where: (c, { and, eq: eqOp }) =>
          and(eqOp(c.repositoryId, existing.id), eqOp(c.isInteresting, true)),
      });

      return NextResponse.json({
        repository: existing,
        stats: {
          total_fetched: existing.commitCount,
          interesting_count: interestingCount.length,
        },
      });
    }

    // If refreshing, delete old data
    if (existing && refresh) {
      const existingCommits = await db.query.commits.findMany({
        where: eq(commits.repositoryId, existing.id),
      });
      for (const c of existingCommits) {
        await db
          .delete(commitCategories)
          .where(eq(commitCategories.commitId, c.id));
      }
      await db.delete(commits).where(eq(commits.repositoryId, existing.id));
      await db.delete(repositories).where(eq(repositories.id, existing.id));
    }

    // Fetch commits from GitHub
    const githubCommits = await fetchCommits(owner, repo, limit);

    // Classify with AI
    const classifications = await classifyCommits(
      githubCommits.map((c) => ({
        sha: c.sha,
        message: c.message,
        linesAdded: c.linesAdded,
        linesRemoved: c.linesRemoved,
      }))
    );

    // Build a lookup map for classifications
    const classificationMap = new Map(
      classifications.map((c) => [c.sha, c])
    );

    // Store repository
    const [newRepo] = await db
      .insert(repositories)
      .values({
        url,
        name: repoName,
        fetchedAt: new Date().toISOString(),
        commitCount: githubCommits.length,
      })
      .returning();

    // Store commits and categories
    let interestingCount = 0;
    for (const ghCommit of githubCommits) {
      const classification = classificationMap.get(ghCommit.sha);
      const isInteresting = classification?.interesting ?? false;
      if (isInteresting) interestingCount++;

      const [insertedCommit] = await db
        .insert(commits)
        .values({
          repositoryId: newRepo.id,
          sha: ghCommit.sha,
          message: ghCommit.message,
          authorName: ghCommit.authorName,
          authorEmail: ghCommit.authorEmail,
          committedAt: ghCommit.committedAt,
          linesAdded: ghCommit.linesAdded,
          linesRemoved: ghCommit.linesRemoved,
          isInteresting,
        })
        .returning();

      if (isInteresting && classification?.categories) {
        for (const cat of classification.categories) {
          await db.insert(commitCategories).values({
            commitId: insertedCommit.id,
            category: cat.slug,
            confidence: cat.confidence,
          });
        }
      }
    }

    return NextResponse.json({
      repository: newRepo,
      stats: {
        total_fetched: githubCommits.length,
        interesting_count: interestingCount,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
