import { db } from "@/db";
import { repositories, commits, commitCategories, categories } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UpvoteButton } from "@/components/upvote-button";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ owner: string; name: string }>;
  searchParams: Promise<{ category?: string; page?: string }>;
}

export default async function RepoPage({ params, searchParams }: PageProps) {
  const { owner, name } = await params;
  const { category, page: pageParam } = await searchParams;
  const repoName = `${owner}/${name}`;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10));
  const limit = 20;
  const offset = (page - 1) * limit;

  // Find the repository
  const repo = await db.query.repositories.findFirst({
    where: eq(repositories.name, repoName),
  });

  if (!repo) {
    notFound();
  }

  // Get all categories for filter tabs
  const allCategories = await db.select().from(categories);

  // Get interesting commits for this repo
  const conditions = [
    eq(commits.repositoryId, repo.id),
    eq(commits.isInteresting, true),
  ];

  let repoCommits = await db
    .select()
    .from(commits)
    .where(and(...conditions))
    .orderBy(desc(commits.upvotes))
    .limit(limit)
    .offset(offset);

  // If category filter, narrow down
  if (category) {
    const catCommitIds = await db
      .select({ commitId: commitCategories.commitId })
      .from(commitCategories)
      .where(eq(commitCategories.category, category));
    const idSet = new Set(catCommitIds.map((c) => c.commitId));
    repoCommits = repoCommits.filter((c) => idSet.has(c.id));
  }

  // Enrich with categories
  const enrichedCommits = await Promise.all(
    repoCommits.map(async (commit) => {
      const cats = await db
        .select()
        .from(commitCategories)
        .where(eq(commitCategories.commitId, commit.id));
      return { ...commit, categories: cats };
    })
  );

  // Count total interesting commits
  const allInteresting = await db
    .select()
    .from(commits)
    .where(and(eq(commits.repositoryId, repo.id), eq(commits.isInteresting, true)));
  const totalInteresting = allInteresting.length;

  return (
    <div>
      <Link href="/">Back to Home</Link>
      <h1>{repoName}</h1>
      <p>
        {repo.commitCount} commits fetched | {totalInteresting} interesting
      </p>

      <section style={{ marginTop: "16px" }}>
        <h2>Filter by Category</h2>
        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
          <Link href={`/repo/${owner}/${name}`}>
            <Button variant={!category ? "default" : "outline"} size="sm">
              All
            </Button>
          </Link>
          {allCategories.map((cat) => (
            <Link key={cat.slug} href={`/repo/${owner}/${name}?category=${cat.slug}`}>
              <Button
                variant={category === cat.slug ? "default" : "outline"}
                size="sm"
              >
                {cat.emoji} {cat.name}
              </Button>
            </Link>
          ))}
        </div>
      </section>

      <section style={{ marginTop: "16px" }}>
        {enrichedCommits.length === 0 ? (
          <p>No commits found for this filter.</p>
        ) : (
          enrichedCommits.map((commit) => (
            <Card key={commit.id} style={{ marginBottom: "12px" }}>
              <CardHeader>
                <CardTitle style={{ fontFamily: "monospace", fontSize: "14px" }}>
                  &quot;{commit.message}&quot;
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p>
                  {commit.authorName} |{" "}
                  +{commit.linesAdded} / -{commit.linesRemoved}
                </p>
                <div style={{ marginTop: "8px", display: "flex", gap: "4px", flexWrap: "wrap" }}>
                  {commit.categories.map((cat) => (
                    <Badge key={cat.id} variant="secondary">
                      {cat.category}
                    </Badge>
                  ))}
                </div>
                <div style={{ marginTop: "8px" }}>
                  <UpvoteButton commitId={commit.id} initialUpvotes={commit.upvotes} />
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </section>

      <div style={{ marginTop: "16px", display: "flex", gap: "8px" }}>
        {page > 1 && (
          <Link href={`/repo/${owner}/${name}?page=${page - 1}${category ? `&category=${category}` : ""}`}>
            <Button variant="outline">Previous</Button>
          </Link>
        )}
        <Link href={`/repo/${owner}/${name}?page=${page + 1}${category ? `&category=${category}` : ""}`}>
          <Button variant="outline">Next</Button>
        </Link>
      </div>
    </div>
  );
}
