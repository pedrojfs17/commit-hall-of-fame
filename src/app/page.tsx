import { db } from "@/db";
import { commits, commitCategories, repositories, categories } from "@/db/schema";
import { eq, desc, and, inArray } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RepoForm } from "@/components/repo-form";
import { UpvoteButton } from "@/components/upvote-button";
import { DeleteButton } from "@/components/delete-button";
import { ExplainButton } from "@/components/explain-button";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ category?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const { category } = await searchParams;

  const recentRepos = await db
    .select()
    .from(repositories)
    .orderBy(desc(repositories.createdAt))
    .limit(5);

  const allCategories = await db.select().from(categories);

  const topCommits = category
    ? await db
        .selectDistinct({
          id: commits.id,
          repositoryId: commits.repositoryId,
          sha: commits.sha,
          message: commits.message,
          authorName: commits.authorName,
          authorEmail: commits.authorEmail,
          committedAt: commits.committedAt,
          linesAdded: commits.linesAdded,
          linesRemoved: commits.linesRemoved,
          isInteresting: commits.isInteresting,
          upvotes: commits.upvotes,
          createdAt: commits.createdAt,
        })
        .from(commits)
        .innerJoin(commitCategories, eq(commitCategories.commitId, commits.id))
        .where(
          and(
            eq(commits.isInteresting, true),
            eq(commitCategories.category, category)
          )
        )
        .orderBy(desc(commits.upvotes))
        .limit(20)
    : await db
        .select()
        .from(commits)
        .where(eq(commits.isInteresting, true))
        .orderBy(desc(commits.upvotes))
        .limit(20);

  const commitIds = topCommits.map((c) => c.id);

  const allCats =
    commitIds.length > 0
      ? await db
          .select()
          .from(commitCategories)
          .where(inArray(commitCategories.commitId, commitIds))
      : [];

  const repoIds = [...new Set(topCommits.map((c) => c.repositoryId))];
  const allRepos =
    repoIds.length > 0
      ? await db
          .select()
          .from(repositories)
          .where(inArray(repositories.id, repoIds))
      : [];

  const catsByCommit = Map.groupBy(allCats, (c) => c.commitId);
  const reposById = new Map(allRepos.map((r) => [r.id, r]));

  const enrichedCommits = topCommits.map((commit) => ({
    ...commit,
    categories: catsByCommit.get(commit.id) ?? [],
    repository: reposById.get(commit.repositoryId),
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Commit Hall of Fame
        </h1>
        <p className="mt-1 text-muted-foreground">
          Submit a GitHub repository to discover its most entertaining commit
          messages.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Submit a Repository</h2>
        <RepoForm />
      </section>

      {recentRepos.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Recently Submitted</h2>
          <div className="flex flex-wrap gap-2">
            {recentRepos.map((repo) => (
              <Link key={repo.id} href={`/repo/${repo.name}`}>
                <Badge variant="outline" className="cursor-pointer text-sm">
                  {repo.name}
                </Badge>
              </Link>
            ))}
          </div>
        </section>
      )}

      {allCategories.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Top Commits</h2>

          <div className="flex flex-wrap gap-2">
            <Link href="/">
              <Button variant={!category ? "default" : "outline"} size="sm">
                All
              </Button>
            </Link>
            {allCategories.map((cat) => (
              <Link key={cat.slug} href={`/?category=${cat.slug}`}>
                <Button
                  variant={category === cat.slug ? "default" : "outline"}
                  size="sm"
                >
                  {cat.emoji} {cat.name}
                </Button>
              </Link>
            ))}
          </div>

          {enrichedCommits.length > 0 ? (
            <div className="space-y-3">
              {enrichedCommits.map((commit) => (
                <Card key={commit.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="font-mono text-sm font-normal">
                      &quot;{commit.message}&quot;
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>{commit.authorName}</span>
                      <span>-</span>
                      <span className="text-green-600">
                        +{commit.linesAdded}
                      </span>
                      <span className="text-red-600">
                        -{commit.linesRemoved}
                      </span>
                      {commit.repository && (
                        <>
                          <span>-</span>
                          <Link
                            href={`/repo/${commit.repository.name}`}
                            className="underline underline-offset-2"
                          >
                            {commit.repository.name}
                          </Link>
                        </>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {commit.categories.map((cat) => (
                        <Badge key={cat.id} variant="secondary">
                          {cat.category}
                        </Badge>
                      ))}
                      <UpvoteButton
                        commitId={commit.id}
                        initialUpvotes={commit.upvotes}
                      />
                      <DeleteButton commitId={commit.id} />
                      <ExplainButton commitId={commit.id} />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : category ? (
            <p className="text-muted-foreground">
              No commits found for this category.
            </p>
          ) : null}
        </section>
      )}
    </div>
  );
}
