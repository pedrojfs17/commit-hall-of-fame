# Explain Commit Button -- Design Spec

## Overview

Add an "explain" button to each commit card that calls Claude on-demand to generate a short explanation of why the commit message is funny or why it was assigned its categories.

## Decisions

- **Generation timing:** On-demand (per click), not stored
- **Explanation content:** Category/humor reasoning only, referencing diff stats for contrast
- **Display:** Inline collapsible section below the card's action row
- **Loading state:** Simple spinner/skeleton (no streaming)
- **Architecture:** Dedicated API route + client component (no schema changes)

## API Endpoint

### `POST /api/commits/[id]/explain`

**Request:** No body required. Commit ID from URL param.

**Response:**
```json
{ "explanation": "string" }
```

**Errors:**
- `400` -- Invalid commit ID
- `404` -- Commit not found

**Implementation:**

1. Parse and validate `id` param
2. Fetch commit from `commits` table (message, linesAdded, linesRemoved)
3. Fetch associated categories from `commitCategories` table
4. Call Claude (`claude-sonnet-4-20250514`) with a prompt:
   - Provide the commit message, diff stats (+lines/-lines), and assigned categories
   - Ask for a 2-3 sentence explanation of why this commit is funny/notable
   - The explanation should reference the contrast between message and diff size when relevant
5. Return `{ explanation }` from Claude's response

**Prompt structure:**
```
You are explaining why a git commit message is funny or notable.

Commit message: "{message}"
Lines added: {linesAdded}, Lines removed: {linesRemoved}
Categories assigned: {category list with descriptions}

Explain in 2-3 sentences why this commit message is funny or why it fits these categories. Reference the diff stats if the contrast between message and change size is part of the humor.
```

## ExplainButton Component

### `src/components/explain-button.tsx`

Client component following the same pattern as `UpvoteButton`.

**Props:**
- `commitId: number`

**State:**
- `explanation: string | null` -- cached response (avoids re-fetching on toggle)
- `loading: boolean`
- `open: boolean`

**Behavior:**
1. Renders a button labeled "Why?" or similar
2. On click, toggles `open` state
3. If `open` and no `explanation` cached, calls `POST /api/commits/{id}/explain`
4. While loading, shows a skeleton/spinner in the expanded area
5. Once loaded, displays explanation as muted text below the action row
6. Re-toggling uses the cached explanation (no re-fetch)

## Page Integration

The `ExplainButton` is added to the commit card action row in both pages:

- `src/app/page.tsx` -- home page, top commits list
- `src/app/repo/[owner]/[name]/page.tsx` -- repository detail page

Placed alongside `UpvoteButton` and `DeleteButton` in the flex-wrap actions div. The expanded explanation area renders below that div, still inside `CardContent`.

## What This Does NOT Change

- No database schema changes
- No new tables or columns
- No changes to the existing classification flow
- No changes to the commits list API
- No persistent storage of explanations
