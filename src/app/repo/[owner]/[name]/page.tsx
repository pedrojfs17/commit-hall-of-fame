import { db } from "@/db";
import {
  repositories,
  commits,
  commitCategories,
  categories,
} from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UpvoteButton } from "@/components/upvote-button";
import { DeleteButton } from "@/components/delete-button";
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

  const repo = await db.query.repositories.findFirst({
    where: eq(repositories.name, repoName),
  });

  if (!repo) {
    notFound();
  }

  const allCategories = await db.select().from(categories);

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

  if (category) {
    const catCommitIds = await db
      .select({ commitId: commitCategories.commitId })
      .from(commitCategories)
      .where(eq(commitCategories.category, category));
    const idSet = new Set(catCommitIds.map((c) => c.commitId));
    repoCommits = repoCommits.filter((c) => idSet.has(c.id));
  }

  const enrichedCommits = await Promise.all(
    repoCommits.map(async (commit) => {
      const cats = await db
        .select()
        .from(commitCategories)
        .where(eq(commitCategories.commitId, commit.id));
      return { ...commit, categories: cats };
    })
  );

  const allInteresting = await db
    .select()
    .from(commits)
    .where(
      and(
        eq(commits.repositoryId, repo.id),
        eq(commits.isInteresting, true)
      )
    );
  const totalInteresting = allInteresting.length;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          &larr; Back to Home
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">{repoName}</h1>
        <p className="text-sm text-muted-foreground">
          {repo.commitCount} commits fetched &middot; {totalInteresting}{" "}
          interesting
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href={`/repo/${owner}/${name}`}>
          <Button variant={!category ? "default" : "outline"} size="sm">
            All
          </Button>
        </Link>
        {allCategories.map((cat) => (
          <Link
            key={cat.slug}
            href={`/repo/${owner}/${name}?category=${cat.slug}`}
          >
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
        {enrichedCommits.length === 0 ? (
          <p className="text-muted-foreground">
            No commits found for this filter.
          </p>
        ) : (
          enrichedCommits.map((commit) => (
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
          ))
        )}
      </div>

      <div className="flex gap-2">
        {page > 1 && (
          <Link
            href={`/repo/${owner}/${name}?page=${page - 1}${category ? `&category=${category}` : ""}`}
          >
            <Button variant="outline" size="sm">
              Previous
            </Button>
          </Link>
        )}
        {enrichedCommits.length === limit && (
          <Link
            href={`/repo/${owner}/${name}?page=${page + 1}${category ? `&category=${category}` : ""}`}
          >
            <Button variant="outline" size="sm">
              Next
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}
