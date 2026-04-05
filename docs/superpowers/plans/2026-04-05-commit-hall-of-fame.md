# Commit Hall of Fame Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a web app where users submit GitHub repo URLs, commits are fetched and AI-classified into funny categories, and users browse/upvote the best ones.

**Architecture:** Next.js App Router with API routes for the backend pipeline (GitHub fetch -> Claude classify -> SQLite store). Server Components for data display, Client Components only for interactivity (forms, upvote buttons). Drizzle ORM with SQLite for persistence.

**Tech Stack:** Next.js 15, Drizzle ORM, better-sqlite3, shadcn/ui, Anthropic SDK, Vitest

---

## File Structure

```
commit-hall-of-fame/
  src/
    app/
      layout.tsx                          -- Root layout with shadcn globals
      page.tsx                            -- Home: URL input + leaderboard
      repo/[owner]/[name]/
        page.tsx                          -- Repo detail: commits by category
      api/
        repos/
          route.ts                        -- POST: submit repo URL
        commits/
          route.ts                        -- GET: list interesting commits
          [id]/
            upvote/
              route.ts                    -- POST: upvote a commit
        categories/
          route.ts                        -- GET: list categories
    components/
      ui/                                 -- shadcn components (generated)
      repo-form.tsx                       -- Client component: URL submission form
      upvote-button.tsx                   -- Client component: upvote interaction
    db/
      index.ts                            -- Drizzle client + SQLite connection
      schema.ts                           -- Table definitions
      seed.ts                             -- Category seeding script
    lib/
      github.ts                           -- GitHub API: fetch commits + stats
      classifier.ts                       -- Claude API: filter + classify commits
      utils.ts                            -- shadcn cn() utility
      config/
        categories.ts                     -- Category definitions
  drizzle.config.ts                       -- Drizzle Kit config
  .env.local                              -- API keys
  vitest.config.ts                        -- Test config
```

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `drizzle.config.ts`, `vitest.config.ts`, `.env.local`, `.gitignore`, `src/lib/utils.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `components.json`

- [ ] **Step 1: Initialize Next.js project**

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --turbopack
```

- [ ] **Step 2: Install dependencies**

```bash
npm install drizzle-orm better-sqlite3 @anthropic-ai/sdk
npm install -D drizzle-kit @types/better-sqlite3 vitest @vitejs/plugin-react
```

- [ ] **Step 3: Initialize shadcn/ui**

```bash
npx shadcn@latest init -d
```

- [ ] **Step 4: Add shadcn components**

```bash
npx shadcn@latest add button input card badge tabs table
```

- [ ] **Step 5: Create vitest config**

Create `vitest.config.ts`:

```typescript
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
```

- [ ] **Step 6: Add test script to package.json**

Add to `scripts` in `package.json`:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 7: Create .env.local**

```
ANTHROPIC_API_KEY=
GITHUB_TOKEN=
```

- [ ] **Step 8: Update .gitignore**

Append to `.gitignore`:

```
.env.local
*.db
.superpowers/
```

- [ ] **Step 9: Verify the app starts**

```bash
npm run dev
```

Expected: Next.js dev server starts on http://localhost:3000

- [ ] **Step 10: Commit**

```bash
git init
git add .
git commit -m "chore: scaffold Next.js project with Drizzle, shadcn, and vitest"
```

---

### Task 2: Database Schema

**Files:**
- Create: `src/db/schema.ts`, `src/db/index.ts`, `drizzle.config.ts`

- [ ] **Step 1: Write the schema**

Create `src/db/schema.ts`:

```typescript
import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const repositories = sqliteTable("repositories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  url: text("url").notNull().unique(),
  name: text("name").notNull(),
  fetchedAt: text("fetched_at").notNull(),
  commitCount: integer("commit_count").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const commits = sqliteTable("commits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  repositoryId: integer("repository_id")
    .notNull()
    .references(() => repositories.id),
  sha: text("sha").notNull().unique(),
  message: text("message").notNull(),
  authorName: text("author_name").notNull(),
  authorEmail: text("author_email").notNull(),
  committedAt: text("committed_at").notNull(),
  linesAdded: integer("lines_added").notNull().default(0),
  linesRemoved: integer("lines_removed").notNull().default(0),
  isInteresting: integer("is_interesting", { mode: "boolean" })
    .notNull()
    .default(false),
  upvotes: integer("upvotes").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const commitCategories = sqliteTable("commit_categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  commitId: integer("commit_id")
    .notNull()
    .references(() => commits.id),
  category: text("category").notNull(),
  confidence: real("confidence").notNull(),
});

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  emoji: text("emoji").notNull(),
});
```

- [ ] **Step 2: Create the database client**

Create `src/db/index.ts`:

```typescript
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import * as schema from "./schema";

const sqlite = new Database("sqlite.db");
sqlite.pragma("journal_mode = WAL");

export const db = drizzle(sqlite, { schema });
```

- [ ] **Step 3: Configure Drizzle Kit**

Update `drizzle.config.ts`:

```typescript
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: "sqlite.db",
  },
});
```

- [ ] **Step 4: Generate and run migration**

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

Expected: Migration files created in `drizzle/` and applied to `sqlite.db`.

- [ ] **Step 5: Commit**

```bash
git add src/db/ drizzle.config.ts drizzle/
git commit -m "feat: add database schema with Drizzle ORM and SQLite"
```

---

### Task 3: Categories Config and Seeding

**Files:**
- Create: `src/lib/config/categories.ts`, `src/db/seed.ts`

- [ ] **Step 1: Write the categories config**

Create `src/lib/config/categories.ts`:

```typescript
export interface CategoryDefinition {
  slug: string;
  name: string;
  description: string;
  emoji: string;
}

export const CATEGORIES: CategoryDefinition[] = [
  {
    slug: "most-cryptic",
    name: "Most Cryptic",
    description:
      "Message is incomprehensible or wildly vague given the diff size",
    emoji: "🔮",
  },
  {
    slug: "most-desperate",
    name: "Most Desperate",
    description: "Conveys frustration, exhaustion, or pleading",
    emoji: "😫",
  },
  {
    slug: "3am-energy",
    name: "3am Energy",
    description: "Chaotic, unhinged, sleep-deprived vibes",
    emoji: "🌙",
  },
  {
    slug: "brutally-honest",
    name: "Brutally Honest",
    description: "Blunt admission of bad practices or uncertainty",
    emoji: "💀",
  },
  {
    slug: "lazy",
    name: "Lazy",
    description: "Minimal effort message for a significant change",
    emoji: "🦥",
  },
  {
    slug: "overengineered-message",
    name: "Overengineered Message",
    description: "The message is more complex than the change warrants",
    emoji: "🏗️",
  },
  {
    slug: "passive-aggressive",
    name: "Passive Aggressive",
    description: "Subtle blame, sarcasm, or grudging compliance",
    emoji: "😤",
  },
];
```

- [ ] **Step 2: Write the seed script**

Create `src/db/seed.ts`:

```typescript
import { db } from "./index";
import { categories } from "./schema";
import { CATEGORIES } from "../lib/config/categories";
import { sql } from "drizzle-orm";

async function seed() {
  for (const cat of CATEGORIES) {
    await db
      .insert(categories)
      .values({
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        emoji: cat.emoji,
      })
      .onConflictDoUpdate({
        target: categories.slug,
        set: {
          name: cat.name,
          description: cat.description,
          emoji: cat.emoji,
        },
      });
  }

  const count = await db.select({ count: sql<number>`count(*)` }).from(categories);
  console.log(`Seeded ${count[0].count} categories`);
}

seed();
```

- [ ] **Step 3: Add seed script to package.json**

Add to `scripts`:

```json
"db:seed": "npx tsx src/db/seed.ts"
```

- [ ] **Step 4: Run the seed**

```bash
npm run db:seed
```

Expected: `Seeded 7 categories`

- [ ] **Step 5: Commit**

```bash
git add src/lib/config/categories.ts src/db/seed.ts package.json
git commit -m "feat: add configurable categories with seed script"
```

---

### Task 4: GitHub API Client

**Files:**
- Create: `src/lib/github.ts`, `src/lib/__tests__/github.test.ts`

- [ ] **Step 1: Write the test for URL parsing**

Create `src/lib/__tests__/github.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { parseGitHubUrl } from "../github";

describe("parseGitHubUrl", () => {
  it("parses a standard GitHub URL", () => {
    expect(parseGitHubUrl("https://github.com/facebook/react")).toEqual({
      owner: "facebook",
      repo: "react",
    });
  });

  it("parses a URL with trailing slash", () => {
    expect(parseGitHubUrl("https://github.com/facebook/react/")).toEqual({
      owner: "facebook",
      repo: "react",
    });
  });

  it("parses a URL with .git suffix", () => {
    expect(parseGitHubUrl("https://github.com/facebook/react.git")).toEqual({
      owner: "facebook",
      repo: "react",
    });
  });

  it("throws on invalid URL", () => {
    expect(() => parseGitHubUrl("not-a-url")).toThrow();
  });

  it("throws on non-GitHub URL", () => {
    expect(() => parseGitHubUrl("https://gitlab.com/owner/repo")).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/lib/__tests__/github.test.ts
```

Expected: FAIL -- `parseGitHubUrl` not found.

- [ ] **Step 3: Implement the GitHub client**

Create `src/lib/github.ts`:

```typescript
export interface GitHubCommit {
  sha: string;
  message: string;
  authorName: string;
  authorEmail: string;
  committedAt: string;
  linesAdded: number;
  linesRemoved: number;
}

interface ParsedRepo {
  owner: string;
  repo: string;
}

export function parseGitHubUrl(url: string): ParsedRepo {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid URL: ${url}`);
  }

  if (parsed.hostname !== "github.com") {
    throw new Error(`Not a GitHub URL: ${url}`);
  }

  const parts = parsed.pathname.replace(/\.git$/, "").replace(/\/$/, "").split("/").filter(Boolean);

  if (parts.length < 2) {
    throw new Error(`Could not parse owner/repo from URL: ${url}`);
  }

  return { owner: parts[0], repo: parts[1] };
}

function getHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

export async function fetchCommits(
  owner: string,
  repo: string,
  limit: number = 100
): Promise<GitHubCommit[]> {
  const headers = getHeaders();
  const perPage = Math.min(limit, 100);
  const pages = Math.ceil(limit / perPage);
  const allCommits: GitHubCommit[] = [];

  for (let page = 1; page <= pages; page++) {
    const remaining = limit - allCommits.length;
    const count = Math.min(perPage, remaining);

    const res = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/commits?per_page=${count}&page=${page}`,
      { headers }
    );

    if (!res.ok) {
      if (res.status === 403) {
        const rateLimitRemaining = res.headers.get("x-ratelimit-remaining");
        if (rateLimitRemaining === "0") {
          console.warn("GitHub API rate limit reached. Returning commits fetched so far.");
          break;
        }
      }
      throw new Error(`GitHub API error: ${res.status} ${res.statusText}`);
    }

    const data = await res.json();
    if (data.length === 0) break;

    for (const item of data) {
      allCommits.push({
        sha: item.sha,
        message: item.commit.message,
        authorName: item.commit.author?.name ?? "Unknown",
        authorEmail: item.commit.author?.email ?? "",
        committedAt: item.commit.author?.date ?? "",
        linesAdded: 0,
        linesRemoved: 0,
      });
    }

    if (data.length < count) break;
  }

  // Fetch diff stats in parallel batches of 10
  const BATCH_SIZE = 10;
  for (let i = 0; i < allCommits.length; i += BATCH_SIZE) {
    const batch = allCommits.slice(i, i + BATCH_SIZE);
    const statsPromises = batch.map(async (commit) => {
      try {
        const res = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/commits/${commit.sha}`,
          { headers }
        );
        if (res.ok) {
          const data = await res.json();
          commit.linesAdded = data.stats?.additions ?? 0;
          commit.linesRemoved = data.stats?.deletions ?? 0;
        }
      } catch {
        // Keep defaults of 0 if stats fetch fails
      }
    });
    await Promise.all(statsPromises);
  }

  return allCommits;
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/lib/__tests__/github.test.ts
```

Expected: All 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/github.ts src/lib/__tests__/github.test.ts
git commit -m "feat: add GitHub API client with URL parsing and commit fetching"
```

---

### Task 5: AI Classification Pipeline

**Files:**
- Create: `src/lib/classifier.ts`, `src/lib/__tests__/classifier.test.ts`

- [ ] **Step 1: Write the test for prompt building**

Create `src/lib/__tests__/classifier.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { buildClassificationPrompt, parseClassificationResponse } from "../classifier";

describe("buildClassificationPrompt", () => {
  it("includes commit messages and stats in the prompt", () => {
    const prompt = buildClassificationPrompt([
      {
        sha: "abc123",
        message: "fixed it",
        linesAdded: 2000,
        linesRemoved: 500,
      },
    ]);

    expect(prompt).toContain("fixed it");
    expect(prompt).toContain("2000");
    expect(prompt).toContain("500");
    expect(prompt).toContain("abc123");
  });

  it("includes all category slugs in the prompt", () => {
    const prompt = buildClassificationPrompt([
      { sha: "abc", message: "test", linesAdded: 0, linesRemoved: 0 },
    ]);

    expect(prompt).toContain("most-cryptic");
    expect(prompt).toContain("most-desperate");
    expect(prompt).toContain("3am-energy");
    expect(prompt).toContain("brutally-honest");
    expect(prompt).toContain("lazy");
    expect(prompt).toContain("overengineered-message");
    expect(prompt).toContain("passive-aggressive");
  });
});

describe("parseClassificationResponse", () => {
  it("parses valid JSON response", () => {
    const json = JSON.stringify([
      {
        sha: "abc123",
        interesting: true,
        categories: [{ slug: "lazy", confidence: 0.9 }],
      },
      {
        sha: "def456",
        interesting: false,
        categories: [],
      },
    ]);

    const result = parseClassificationResponse(json);
    expect(result).toHaveLength(2);
    expect(result[0].interesting).toBe(true);
    expect(result[0].categories[0].slug).toBe("lazy");
    expect(result[1].interesting).toBe(false);
  });

  it("handles JSON wrapped in markdown code block", () => {
    const json = '```json\n[{"sha":"abc","interesting":false,"categories":[]}]\n```';
    const result = parseClassificationResponse(json);
    expect(result).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/lib/__tests__/classifier.test.ts
```

Expected: FAIL -- functions not found.

- [ ] **Step 3: Implement the classifier**

Create `src/lib/classifier.ts`:

```typescript
import Anthropic from "@anthropic-ai/sdk";
import { CATEGORIES } from "./config/categories";

export interface CommitForClassification {
  sha: string;
  message: string;
  linesAdded: number;
  linesRemoved: number;
}

export interface ClassificationResult {
  sha: string;
  interesting: boolean;
  categories: { slug: string; confidence: number }[];
}

export function buildClassificationPrompt(
  commits: CommitForClassification[]
): string {
  const categoryList = CATEGORIES.map(
    (c) => `- ${c.slug}: ${c.description}`
  ).join("\n");

  const commitList = commits
    .map(
      (c) =>
        `- SHA: ${c.sha}\n  Message: "${c.message}"\n  Lines added: ${c.linesAdded}, Lines removed: ${c.linesRemoved}`
    )
    .join("\n");

  return `You are analyzing git commit messages to find interesting, funny, or notable ones.

For each commit, determine:
1. Is it "interesting"? Filter out mundane messages like "update README", "fix typo", "merge branch main", "bump version", "initial commit", or any generic conventional commit that is boring. Keep messages that are funny, cryptic, desperate, honest, lazy, or otherwise entertaining. Be selective -- only about 20-30% of commits should be interesting.
2. For interesting commits, classify into one or more categories with a confidence score (0.0 to 1.0).

The diff stats (lines added/removed) provide important context. A message like "fix typo" with 2000 lines changed is funnier than the same message with 1 line changed.

Categories:
${categoryList}

Commits to analyze:
${commitList}

Respond with ONLY a JSON array, no other text:
[
  { "sha": "...", "interesting": true, "categories": [{ "slug": "category-slug", "confidence": 0.95 }] },
  { "sha": "...", "interesting": false, "categories": [] }
]`;
}

export function parseClassificationResponse(
  text: string
): ClassificationResult[] {
  let cleaned = text.trim();

  // Strip markdown code block if present
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
  }

  const parsed = JSON.parse(cleaned);

  if (!Array.isArray(parsed)) {
    throw new Error("Expected JSON array from classification response");
  }

  return parsed.map((item: ClassificationResult) => ({
    sha: item.sha,
    interesting: Boolean(item.interesting),
    categories: Array.isArray(item.categories)
      ? item.categories.map((c: { slug: string; confidence: number }) => ({
          slug: c.slug,
          confidence: Number(c.confidence),
        }))
      : [],
  }));
}

export async function classifyCommits(
  commits: CommitForClassification[]
): Promise<ClassificationResult[]> {
  const client = new Anthropic();
  const BATCH_SIZE = 25;
  const results: ClassificationResult[] = [];

  for (let i = 0; i < commits.length; i += BATCH_SIZE) {
    const batch = commits.slice(i, i + BATCH_SIZE);
    const prompt = buildClassificationPrompt(batch);

    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      messages: [{ role: "user", content: prompt }],
    });

    const text =
      response.content[0].type === "text" ? response.content[0].text : "";
    const batchResults = parseClassificationResponse(text);
    results.push(...batchResults);
  }

  return results;
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/lib/__tests__/classifier.test.ts
```

Expected: All 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/classifier.ts src/lib/__tests__/classifier.test.ts
git commit -m "feat: add AI classification pipeline with Claude API"
```

---

### Task 6: POST /api/repos Route

**Files:**
- Create: `src/app/api/repos/route.ts`

- [ ] **Step 1: Implement the repos route**

Create `src/app/api/repos/route.ts`:

```typescript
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
```

- [ ] **Step 2: Verify the route loads (manual smoke test)**

```bash
npm run dev &
sleep 3
curl -s -X POST http://localhost:3000/api/repos \
  -H "Content-Type: application/json" \
  -d '{"url": "invalid"}' | head -c 200
```

Expected: `{"error":"Not a GitHub URL: invalid"}` (400 response confirming the route works and validates input).

Kill the dev server after testing.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/repos/route.ts
git commit -m "feat: add POST /api/repos route with GitHub fetch and AI classification pipeline"
```

---

### Task 7: GET /api/commits Route

**Files:**
- Create: `src/app/api/commits/route.ts`

- [ ] **Step 1: Implement the commits route**

Create `src/app/api/commits/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commits, commitCategories, repositories } from "@/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const category = searchParams.get("category");
  const repoId = searchParams.get("repo_id");
  const sort = searchParams.get("sort") ?? "newest";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)));
  const offset = (page - 1) * limit;

  // Build conditions
  const conditions = [eq(commits.isInteresting, true)];
  if (repoId) {
    conditions.push(eq(commits.repositoryId, parseInt(repoId, 10)));
  }

  // If filtering by category, get matching commit IDs first
  let categoryCommitIds: number[] | null = null;
  if (category) {
    const catCommits = await db
      .select({ commitId: commitCategories.commitId })
      .from(commitCategories)
      .where(eq(commitCategories.category, category));
    categoryCommitIds = catCommits.map((c) => c.commitId);

    if (categoryCommitIds.length === 0) {
      return NextResponse.json({
        commits: [],
        pagination: { page, total_pages: 0, total: 0 },
      });
    }
  }

  // Get total count
  const whereClause = and(...conditions);
  let totalQuery = db
    .select({ count: sql<number>`count(*)` })
    .from(commits)
    .where(whereClause);

  const [{ count: totalRaw }] = await totalQuery;
  let total = totalRaw;

  // Get commits
  const orderBy =
    sort === "upvotes" ? desc(commits.upvotes) : desc(commits.committedAt);

  let results = await db
    .select()
    .from(commits)
    .where(whereClause)
    .orderBy(orderBy)
    .limit(limit)
    .offset(offset);

  // Filter by category in application code if needed
  if (categoryCommitIds) {
    const idSet = new Set(categoryCommitIds);
    results = results.filter((c) => idSet.has(c.id));
    total = categoryCommitIds.length;
  }

  // Enrich with categories and repo info
  const enriched = await Promise.all(
    results.map(async (commit) => {
      const cats = await db
        .select()
        .from(commitCategories)
        .where(eq(commitCategories.commitId, commit.id));

      const repo = await db.query.repositories.findFirst({
        where: eq(repositories.id, commit.repositoryId),
      });

      return {
        id: commit.id,
        message: commit.message,
        author_name: commit.authorName,
        committed_at: commit.committedAt,
        lines_added: commit.linesAdded,
        lines_removed: commit.linesRemoved,
        upvotes: commit.upvotes,
        categories: cats.map((c) => ({
          slug: c.category,
          confidence: c.confidence,
        })),
        repository: repo ? { name: repo.name } : null,
      };
    })
  );

  return NextResponse.json({
    commits: enriched,
    pagination: {
      page,
      total_pages: Math.ceil(total / limit),
      total,
    },
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/commits/route.ts
git commit -m "feat: add GET /api/commits route with filtering, sorting, and pagination"
```

---

### Task 8: POST /api/commits/[id]/upvote and GET /api/categories Routes

**Files:**
- Create: `src/app/api/commits/[id]/upvote/route.ts`, `src/app/api/categories/route.ts`

- [ ] **Step 1: Implement the upvote route**

Create `src/app/api/commits/[id]/upvote/route.ts`:

```typescript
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
```

- [ ] **Step 2: Implement the categories route**

Create `src/app/api/categories/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { db } from "@/db";
import { categories } from "@/db/schema";

export async function GET() {
  const allCategories = await db.select().from(categories);

  return NextResponse.json({
    categories: allCategories.map((c) => ({
      slug: c.slug,
      name: c.name,
      description: c.description,
      emoji: c.emoji,
    })),
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/commits/\[id\]/upvote/route.ts src/app/api/categories/route.ts
git commit -m "feat: add upvote and categories API routes"
```

---

### Task 9: Minimal Frontend -- Repo Submission Form (Client Component)

**Files:**
- Create: `src/components/repo-form.tsx`

- [ ] **Step 1: Create the repo submission form**

Create `src/components/repo-form.tsx`:

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RepoForm() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }

      const [owner, name] = data.repository.name.split("/");
      router.push(`/repo/${owner}/${name}`);
    } catch {
      setError("Failed to submit repository");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div style={{ display: "flex", gap: "8px" }}>
        <Input
          type="text"
          placeholder="https://github.com/owner/repo"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={loading}
        />
        <Button type="submit" disabled={loading}>
          {loading ? "Fetching..." : "Submit"}
        </Button>
      </div>
      {error && <p style={{ color: "red", marginTop: "8px" }}>{error}</p>}
    </form>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/repo-form.tsx
git commit -m "feat: add repo submission form client component"
```

---

### Task 10: Minimal Frontend -- Upvote Button (Client Component)

**Files:**
- Create: `src/components/upvote-button.tsx`

- [ ] **Step 1: Create the upvote button**

Create `src/components/upvote-button.tsx`:

```typescript
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface UpvoteButtonProps {
  commitId: number;
  initialUpvotes: number;
}

export function UpvoteButton({ commitId, initialUpvotes }: UpvoteButtonProps) {
  const [upvotes, setUpvotes] = useState(initialUpvotes);
  const [loading, setLoading] = useState(false);

  async function handleUpvote() {
    setLoading(true);
    try {
      const res = await fetch(`/api/commits/${commitId}/upvote`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setUpvotes(data.upvotes);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={handleUpvote} disabled={loading}>
      Upvote ({upvotes})
    </Button>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/upvote-button.tsx
git commit -m "feat: add upvote button client component"
```

---

### Task 11: Minimal Frontend -- Home Page

**Files:**
- Modify: `src/app/page.tsx`, `src/app/layout.tsx`

- [ ] **Step 1: Update the root layout**

Replace the contents of `src/app/layout.tsx`:

```typescript
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Commit Hall of Fame",
  description: "The best (worst) commit messages from real repositories",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <main style={{ maxWidth: "800px", margin: "0 auto", padding: "24px" }}>
          {children}
        </main>
      </body>
    </html>
  );
}
```

- [ ] **Step 2: Implement the home page**

Replace the contents of `src/app/page.tsx`:

```typescript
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
```

- [ ] **Step 3: Commit**

```bash
git add src/app/layout.tsx src/app/page.tsx
git commit -m "feat: add minimal home page with repo submission and leaderboard"
```

---

### Task 12: Minimal Frontend -- Repo Detail Page

**Files:**
- Create: `src/app/repo/[owner]/[name]/page.tsx`

- [ ] **Step 1: Implement the repo detail page**

Create `src/app/repo/[owner]/[name]/page.tsx`:

```typescript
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
```

- [ ] **Step 2: Commit**

```bash
git add src/app/repo/
git commit -m "feat: add minimal repo detail page with category filtering and pagination"
```

---

### Task 13: End-to-End Smoke Test

- [ ] **Step 1: Seed the database**

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
npm run db:seed
```

Expected: Migration applied, 7 categories seeded.

- [ ] **Step 2: Start the dev server and verify categories endpoint**

```bash
npm run dev &
sleep 3
curl -s http://localhost:3000/api/categories | npx json
```

Expected: JSON with 7 categories.

- [ ] **Step 3: Submit a real repo (requires ANTHROPIC_API_KEY in .env.local)**

```bash
curl -s -X POST http://localhost:3000/api/repos \
  -H "Content-Type: application/json" \
  -d '{"url": "https://github.com/anthropics/claude-code", "limit": 30}'
```

Expected: JSON response with repository info and stats showing some interesting commits.

- [ ] **Step 4: Verify commits endpoint**

```bash
curl -s "http://localhost:3000/api/commits?sort=newest&limit=5"
```

Expected: JSON with interesting commits, categories, and pagination.

- [ ] **Step 5: Verify the frontend loads**

Open http://localhost:3000 in a browser. Verify:
- The repo submission form renders
- After submitting, it redirects to the repo page
- Commits display with category badges and upvote buttons

Kill the dev server.

- [ ] **Step 6: Final commit**

```bash
git add .
git commit -m "chore: verify end-to-end flow works"
```
