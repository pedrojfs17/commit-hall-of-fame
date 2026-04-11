# Explain Commit Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Why?" button to each commit card that calls Claude on-demand to explain why a commit message is funny or fits its assigned categories.

**Architecture:** New `POST /api/commits/[id]/explain` route calls Claude with the commit's message, diff stats, and categories. A new `ExplainButton` client component handles the toggle, loading state, and inline display. Both page files add the component to their commit card markup.

**Tech Stack:** Next.js API route, Anthropic SDK (claude-sonnet-4-20250514), React client component, existing Shadcn UI primitives.

---

### File Structure

| Action | Path | Responsibility |
|--------|------|---------------|
| Create | `src/lib/explainer.ts` | Prompt builder + Claude call for commit explanations |
| Create | `src/app/api/commits/[id]/explain/route.ts` | API route handler |
| Create | `src/components/explain-button.tsx` | Client component with toggle, fetch, loading, display |
| Modify | `src/app/page.tsx` | Add ExplainButton to home page commit cards |
| Modify | `src/app/repo/[owner]/[name]/page.tsx` | Add ExplainButton to repo page commit cards |

---

### Task 1: Explainer Module

**Files:**
- Create: `src/lib/explainer.ts`

- [ ] **Step 1: Create the explainer module**

```ts
// src/lib/explainer.ts
import Anthropic from "@anthropic-ai/sdk";
import { CATEGORIES } from "./config/categories";

interface ExplainInput {
  message: string;
  linesAdded: number;
  linesRemoved: number;
  categories: string[];
}

export function buildExplainPrompt(input: ExplainInput): string {
  const categoryDescriptions = input.categories
    .map((slug) => {
      const cat = CATEGORIES.find((c) => c.slug === slug);
      return cat ? `- ${cat.name}: ${cat.description}` : `- ${slug}`;
    })
    .join("\n");

  return `You are explaining why a git commit message is funny or notable.

Commit message: "${input.message}"
Lines added: ${input.linesAdded}, Lines removed: ${input.linesRemoved}
Categories assigned:
${categoryDescriptions}

Explain in 2-3 sentences why this commit message is funny or why it fits these categories. Reference the diff stats if the contrast between message and change size is part of the humor.`;
}

export async function explainCommit(input: ExplainInput): Promise<string> {
  const client = new Anthropic();
  const prompt = buildExplainPrompt(input);

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 256,
    messages: [{ role: "user", content: prompt }],
  });

  const block = response.content[0];
  return block.type === "text" ? block.text : "";
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/explainer.ts
git commit -m "feat: add explainer module for on-demand commit explanations"
```

---

### Task 2: API Route

**Files:**
- Create: `src/app/api/commits/[id]/explain/route.ts`
- Reference: `src/app/api/commits/[id]/upvote/route.ts` (follow same pattern)

- [ ] **Step 1: Create the explain API route**

```ts
// src/app/api/commits/[id]/explain/route.ts
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commits, commitCategories } from "@/db/schema";
import { eq } from "drizzle-orm";
import { explainCommit } from "@/lib/explainer";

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

  const cats = await db
    .select()
    .from(commitCategories)
    .where(eq(commitCategories.commitId, commitId));

  const explanation = await explainCommit({
    message: commit.message,
    linesAdded: commit.linesAdded,
    linesRemoved: commit.linesRemoved,
    categories: cats.map((c) => c.category),
  });

  return NextResponse.json({ explanation });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/commits/\[id\]/explain/route.ts
git commit -m "feat: add POST /api/commits/[id]/explain route"
```

---

### Task 3: ExplainButton Component

**Files:**
- Create: `src/components/explain-button.tsx`
- Reference: `src/components/upvote-button.tsx` (follow same pattern)

- [ ] **Step 1: Create the ExplainButton client component**

```tsx
// src/components/explain-button.tsx
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface ExplainButtonProps {
  commitId: number;
}

export function ExplainButton({ commitId }: ExplainButtonProps) {
  const [explanation, setExplanation] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  async function handleClick() {
    if (open) {
      setOpen(false);
      return;
    }

    setOpen(true);

    if (explanation) {
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/commits/${commitId}/explain`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setExplanation(data.explanation);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Button variant="outline" size="sm" onClick={handleClick} disabled={loading && !open}>
        Why?
      </Button>
      {open && (
        <p className="mt-2 text-sm text-muted-foreground">
          {loading ? "Thinking..." : explanation}
        </p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/explain-button.tsx
git commit -m "feat: add ExplainButton client component"
```

---

### Task 4: Integrate into Home Page

**Files:**
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Add ExplainButton import**

Add to the imports at the top of `src/app/page.tsx`:

```ts
import { ExplainButton } from "@/components/explain-button";
```

- [ ] **Step 2: Add ExplainButton to the commit card action row**

In the commit card markup (~line 180-191), add `<ExplainButton>` after `<DeleteButton>`:

```tsx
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
```

- [ ] **Step 3: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat: add ExplainButton to home page commit cards"
```

---

### Task 5: Integrate into Repo Page

**Files:**
- Modify: `src/app/repo/[owner]/[name]/page.tsx`

- [ ] **Step 1: Add ExplainButton import**

Add to the imports at the top of `src/app/repo/[owner]/[name]/page.tsx`:

```ts
import { ExplainButton } from "@/components/explain-button";
```

- [ ] **Step 2: Add ExplainButton to the commit card action row**

In the commit card markup (~line 172-184), add `<ExplainButton>` after `<DeleteButton>`:

```tsx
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
```

- [ ] **Step 3: Commit**

```bash
git add src/app/repo/\[owner\]/\[name\]/page.tsx
git commit -m "feat: add ExplainButton to repo page commit cards"
```

---

### Task 6: Manual Smoke Test

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Open the home page and verify**

Navigate to `http://localhost:3000`. Verify:
- Each commit card shows a "Why?" button alongside Upvote and Delete
- Clicking "Why?" shows "Thinking..." then displays a 2-3 sentence explanation
- Clicking "Why?" again collapses the explanation
- Re-opening shows the cached explanation instantly (no loading state)

- [ ] **Step 3: Open a repo detail page and verify**

Navigate to a repo page (e.g., click a repo badge on the home page). Verify the same behavior as Step 2.
