import { db } from "@/db";
import { commits, commitCategories, repositories, categories } from "@/db/schema";
import { eq, desc, and, inArray } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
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
    <div className="space-y-16">
      {/* Hero */}
      <header className="animate-fade-up space-y-6">
        <div className="space-y-3">
          <h1 className="font-heading text-5xl tracking-tight text-amber sm:text-6xl">
            Commit Hall
            <br />
            <span className="text-foreground italic">of Fame</span>
          </h1>
          <p className="max-w-lg text-base text-muted-foreground leading-relaxed">
            A curated museum of the most entertaining, desperate, and
            questionable commit messages found in real repositories.
          </p>
        </div>

        {/* Decorative line */}
        <div className="flex items-center gap-4">
          <div className="h-px flex-1 bg-gradient-to-r from-amber/40 to-transparent" />
          <span className="text-xs uppercase tracking-[0.2em] text-amber-dim">
            est. 2024
          </span>
          <div className="h-px flex-1 bg-gradient-to-l from-amber/40 to-transparent" />
        </div>
      </header>

      {/* Submit Section */}
      <section className="animate-fade-up delay-2 space-y-4">
        <div className="flex items-baseline gap-3">
          <h2 className="font-heading text-xl text-foreground italic">
            Submit a Repository
          </h2>
          <div className="h-px flex-1 bg-border" />
        </div>
        <RepoForm />
      </section>

      {/* Recently Submitted */}
      {recentRepos.length > 0 && (
        <section className="animate-fade-up delay-3 space-y-4">
          <div className="flex items-baseline gap-3">
            <h2 className="font-heading text-xl text-foreground italic">
              Recent Arrivals
            </h2>
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="flex flex-wrap gap-2">
            {recentRepos.map((repo) => (
              <Link key={repo.id} href={`/repo/${repo.name}`}>
                <span className="inline-flex items-center rounded-full border border-amber/20 bg-amber/5 px-3 py-1 text-sm text-amber-light transition-all hover:border-amber/40 hover:bg-amber/10 hover:shadow-[0_0_12px_oklch(0.78_0.12_70/15%)]">
                  {repo.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Top Commits */}
      {allCategories.length > 0 && (
        <section className="space-y-6">
          <div className="animate-fade-up delay-4 flex items-baseline gap-3">
            <h2 className="font-heading text-2xl text-foreground italic">
              The Collection
            </h2>
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* Category Filters */}
          <div className="flex flex-wrap gap-2">
            <Link href="/">
              <span
                className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-sm font-medium transition-all ${
                  !category
                    ? "bg-amber text-background shadow-[0_0_20px_oklch(0.78_0.12_70/25%)]"
                    : "border border-border bg-transparent text-muted-foreground hover:border-amber/30 hover:text-foreground"
                }`}
              >
                All
              </span>
            </Link>
            {allCategories.map((cat) => (
              <Link key={cat.slug} href={`/?category=${cat.slug}`}>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-all ${
                    category === cat.slug
                      ? "bg-amber text-background shadow-[0_0_20px_oklch(0.78_0.12_70/25%)]"
                      : "border border-border bg-transparent text-muted-foreground hover:border-amber/30 hover:text-foreground"
                  }`}
                >
                  <span>{cat.emoji}</span>
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>

          {/* Commit Cards */}
          {enrichedCommits.length > 0 ? (
            <div className="space-y-4">
              {enrichedCommits.map((commit, i) => (
                <article
                  key={commit.id}
                  className={`animate-fade-up delay-${Math.min(i + 1, 10)} group relative rounded-xl border border-border bg-card p-5 transition-all duration-300 hover:border-amber/20 hover:shadow-[0_0_30px_oklch(0.78_0.12_70/8%)]`}
                >
                  {/* Rank indicator */}
                  <div className="absolute -left-3 top-5 flex h-6 w-6 items-center justify-center rounded-full bg-amber/10 text-xs font-mono text-amber-dim">
                    {i + 1}
                  </div>

                  {/* Commit message */}
                  <blockquote className="mb-4 border-l-2 border-amber/30 pl-4">
                    <p className="font-mono text-sm leading-relaxed text-foreground/90">
                      {commit.message}
                    </p>
                  </blockquote>

                  {/* Meta row */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                    <span className="font-medium text-muted-foreground">
                      {commit.authorName}
                    </span>
                    <span className="text-muted-foreground/30">|</span>
                    <span className="font-mono text-xs">
                      <span className="text-emerald-400/80">+{commit.linesAdded}</span>
                      {" "}
                      <span className="text-rose-400/80">-{commit.linesRemoved}</span>
                    </span>
                    {commit.repository && (
                      <>
                        <span className="text-muted-foreground/30">|</span>
                        <Link
                          href={`/repo/${commit.repository.name}`}
                          className="text-amber-dim transition-colors hover:text-amber"
                        >
                          {commit.repository.name}
                        </Link>
                      </>
                    )}
                  </div>

                  {/* Actions row */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {commit.categories.map((cat) => (
                      <Badge
                        key={cat.id}
                        variant="secondary"
                        className="border-amber/10 bg-amber/5 text-amber-dim"
                      >
                        {cat.category}
                      </Badge>
                    ))}
                    <div className="ml-auto flex items-center gap-1.5">
                      <UpvoteButton
                        commitId={commit.id}
                        initialUpvotes={commit.upvotes}
                      />
                      <DeleteButton commitId={commit.id} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : category ? (
            <div className="rounded-xl border border-dashed border-border py-16 text-center">
              <p className="font-heading text-lg italic text-muted-foreground">
                No exhibits in this wing yet.
              </p>
            </div>
          ) : null}
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-border pt-8 text-center">
        <p className="text-xs tracking-wide text-muted-foreground">
          Commit Hall of Fame &mdash; Where bad commits get the recognition they deserve.
        </p>
      </footer>
    </div>
  );
}
