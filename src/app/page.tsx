import { db } from "@/db";
import { commits, commitCategories, repositories, categories } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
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

  let topCommits = await db
    .select()
    .from(commits)
    .where(eq(commits.isInteresting, true))
    .orderBy(desc(commits.upvotes))
    .limit(20);

  if (category) {
    const catCommitIds = await db
      .select({ commitId: commitCategories.commitId })
      .from(commitCategories)
      .where(eq(commitCategories.category, category));
    const idSet = new Set(catCommitIds.map((c) => c.commitId));
    topCommits = topCommits.filter((c) => idSet.has(c.id));
  }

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

      {enrichedCommits.length > 0 && (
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
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
