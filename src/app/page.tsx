import { db } from "@/db";
import { commits, commitCategories, repositories } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RepoForm } from "@/components/repo-form";
import { UpvoteButton } from "@/components/upvote-button";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  // Get recently submitted repos
  const recentRepos = await db
    .select()
    .from(repositories)
    .orderBy(desc(repositories.createdAt))
    .limit(5);

  // Get top commits by upvotes
  const topCommits = await db
    .select()
    .from(commits)
    .where(eq(commits.isInteresting, true))
    .orderBy(desc(commits.upvotes))
    .limit(10);

  // Enrich top commits with categories and repo info
  const enrichedCommits = await Promise.all(
    topCommits.map(async (commit) => {
      const cats = await db
        .select()
        .from(commitCategories)
        .where(eq(commitCategories.commitId, commit.id));
      const repo = await db.query.repositories.findFirst({
        where: eq(repositories.id, commit.repositoryId),
      });
      return { ...commit, categories: cats, repository: repo };
    })
  );

  return (
    <div>
      <h1>Commit Hall of Fame</h1>
      <p>Submit a GitHub repository to discover its most entertaining commit messages.</p>

      <section style={{ marginTop: "24px" }}>
        <h2>Submit a Repository</h2>
        <RepoForm />
      </section>

      {recentRepos.length > 0 && (
        <section style={{ marginTop: "24px" }}>
          <h2>Recently Submitted</h2>
          <ul>
            {recentRepos.map((repo) => (
              <li key={repo.id}>
                <Link href={`/repo/${repo.name}`}>{repo.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {enrichedCommits.length > 0 && (
        <section style={{ marginTop: "24px" }}>
          <h2>Top Commits</h2>
          {enrichedCommits.map((commit) => (
            <Card key={commit.id} style={{ marginBottom: "12px" }}>
              <CardHeader>
                <CardTitle style={{ fontFamily: "monospace", fontSize: "14px" }}>
                  &quot;{commit.message}&quot;
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p>
                  {commit.authorName} |{" "}
                  +{commit.linesAdded} / -{commit.linesRemoved} |{" "}
                  {commit.repository?.name}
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
          ))}
        </section>
      )}
    </div>
  );
}
