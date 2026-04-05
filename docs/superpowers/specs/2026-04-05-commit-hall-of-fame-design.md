# Commit Hall of Fame -- Design Spec

## Overview

A web application where users submit a GitHub repository URL, the app fetches commit messages, an AI filters and categorizes the interesting/funny ones, and users browse and upvote their favorites. Built as a demo app for a vibe coding workshop -- the backend is fully complete, the frontend uses shadcn components with no custom styling, so an AI agent can build the polished frontend live during the demo.

## Goals

- Showcase AI-assisted development in a workshop setting
- Provide a complete, working backend that an AI agent can build a frontend for during a live demo
- Entertain with curated, AI-classified commit messages from real repositories

## Tech Stack

- **Framework:** Next.js (App Router)
- **Database:** SQLite via Drizzle ORM
- **UI Components:** shadcn/ui (default styling, no custom CSS)
- **AI:** Claude API (Anthropic SDK) for commit classification
- **External API:** GitHub REST API for fetching commits

## Data Model

### repositories

| Column       | Type      | Notes                    |
|-------------|-----------|--------------------------|
| id          | integer   | PK, auto-increment       |
| url         | text      | Unique, full GitHub URL   |
| name        | text      | "owner/repo" format       |
| fetched_at  | timestamp | When commits were last fetched |
| commit_count| integer   | Total commits fetched     |
| created_at  | timestamp |                          |

### commits

| Column         | Type      | Notes                          |
|---------------|-----------|--------------------------------|
| id            | integer   | PK, auto-increment             |
| repository_id | integer   | FK -> repositories              |
| sha           | text      | Unique                         |
| message       | text      | Full commit message             |
| author_name   | text      |                                |
| author_email  | text      |                                |
| committed_at  | timestamp |                                |
| lines_added   | integer   | From GitHub diff stats          |
| lines_removed | integer   | From GitHub diff stats          |
| is_interesting| boolean   | AI filter result                |
| upvotes       | integer   | Default 0, denormalized counter |
| created_at    | timestamp |                                |

### commit_categories

| Column     | Type    | Notes                        |
|-----------|---------|------------------------------|
| id        | integer | PK, auto-increment           |
| commit_id | integer | FK -> commits                 |
| category  | text    | Category slug (denormalized, avoids joins) |
| confidence| real    | AI confidence score 0-1       |

### categories

| Column      | Type    | Notes                              |
|------------|---------|-------------------------------------|
| id         | integer | PK, auto-increment                  |
| slug       | text    | Unique                              |
| name       | text    | Display name                        |
| description| text    | Used in the AI classification prompt |
| emoji      | text    | For display                         |

Seeded from the config file at startup/migration.

## Categories (Configurable)

Defined in `src/lib/config/categories.ts`. Initial set:

| Slug                    | Name                    | Description                                                        |
|------------------------|-------------------------|--------------------------------------------------------------------|
| most-cryptic           | Most Cryptic            | Message is incomprehensible or wildly vague given the diff size     |
| most-desperate         | Most Desperate          | Conveys frustration, exhaustion, or pleading                        |
| 3am-energy             | 3am Energy              | Chaotic, unhinged, sleep-deprived vibes                             |
| brutally-honest        | Brutally Honest         | Blunt admission of bad practices or uncertainty                     |
| lazy                   | Lazy                    | Minimal effort message for a significant change                     |
| overengineered-message | Overengineered Message  | The message is more complex than the change warrants                |
| passive-aggressive     | Passive Aggressive      | Subtle blame, sarcasm, or grudging compliance                       |

Adding/removing categories means editing the config file and re-seeding.

## API Routes

### POST /api/repos

Submit a GitHub repository for commit analysis.

**Input:**
```json
{ "url": "https://github.com/owner/repo", "limit": 100 }
```

- `limit` is optional, defaults to 100
- Parses owner/repo from the URL
- If repo already exists in DB, returns existing data (no re-fetch unless `?refresh=true` query param)
- If `refresh=true`, re-runs the full fetch + classify pipeline

**Pipeline:**
1. Parse owner/repo from URL
2. Check if already in DB (return early if exists and no refresh)
3. Fetch commits from GitHub API (paginated up to `limit`)
4. Fetch diff stats (lines added/removed) for each commit
5. Send commits in batches (~25) to Claude API for classification
6. Store repository, all commits, and classifications in SQLite
7. Return result

**Response:**
```json
{
  "repository": { "id": 1, "name": "facebook/react", "url": "...", "fetched_at": "..." },
  "stats": { "total_fetched": 100, "interesting_count": 23 }
}
```

### GET /api/commits

Browse interesting commits.

**Query params:**
- `category` -- filter by category slug (optional)
- `repo_id` -- filter by repository (optional)
- `sort` -- `upvotes` or `newest` (default: `newest`)
- `page` -- page number (default: 1)
- `limit` -- items per page (default: 20)

Only returns commits where `is_interesting = true`.

**Response:**
```json
{
  "commits": [
    {
      "id": 1,
      "message": "fixed it",
      "author_name": "dev",
      "committed_at": "...",
      "lines_added": 2047,
      "lines_removed": 503,
      "upvotes": 12,
      "categories": [{ "slug": "lazy", "name": "Lazy", "confidence": 0.95 }],
      "repository": { "name": "facebook/react" }
    }
  ],
  "pagination": { "page": 1, "total_pages": 3, "total": 47 }
}
```

### POST /api/commits/[id]/upvote

Upvote a commit message.

**Input:** No body required.
**Response:** `{ "upvotes": 13 }`

Increments the denormalized `upvotes` counter on the commits table.

### GET /api/categories

List all configured categories.

**Response:**
```json
{
  "categories": [
    { "slug": "lazy", "name": "Lazy", "description": "...", "emoji": "..." }
  ]
}
```

## AI Classification Pipeline

### Approach

Commits are sent to Claude in batches of ~25. Each batch includes the commit message, SHA, and diff stats (lines added/removed).

### Prompt Structure

The prompt includes:
- The full list of configured categories with their descriptions (read from config)
- Instructions to determine if each commit is "interesting" (filter out mundane messages)
- Instructions to classify interesting commits into one or more categories with confidence scores
- Lines added/removed context so the AI can judge absurdity (e.g., "fix typo" with 500+ lines changed)

### Response Format

Claude returns structured JSON:
```json
[
  {
    "sha": "abc123",
    "interesting": true,
    "categories": [
      { "slug": "lazy", "confidence": 0.95 },
      { "slug": "most-desperate", "confidence": 0.7 }
    ]
  },
  {
    "sha": "def456",
    "interesting": false,
    "categories": []
  }
]
```

### Key Decisions

- Batch processing (not per-commit) to minimize API calls and cost
- Categories config feeds directly into the prompt -- changing categories is a config change, not a code change
- Confidence scores enable sorting within categories (highest confidence first)
- A commit can belong to multiple categories

## GitHub API Integration

### Authentication

- Unauthenticated by default (60 requests/hour, public repos only)
- Optional GitHub Personal Access Token via `GITHUB_TOKEN` env var (5,000 requests/hour, private repos)

### Fetching Strategy

- Uses `GET /repos/{owner}/{repo}/commits` endpoint (paginated, 100 per page)
- Configurable total limit (default 100)
- For diff stats, uses the individual commit endpoint which includes `stats.additions` and `stats.deletions`

### Rate Limit Handling

- Check rate limit headers on responses
- If approaching limit, stop fetching and process what we have
- Return a warning in the response if the fetch was truncated

## Frontend (Minimal)

Two pages using shadcn components with zero custom styling. This is the "before" state that the AI agent transforms during the live demo.

### Components Used (shadcn/ui)

- **Button** -- submit, upvote, category filters
- **Input** -- repo URL input
- **Card** -- commit message display
- **Badge** -- category labels
- **Tabs** -- category filtering
- **Table** -- leaderboard (optional, could use cards)

### Page: / (Home)

- H1: "Commit Hall of Fame"
- Input + Button: GitHub repo URL submission
- Section: Recently submitted repos (links to repo pages)
- Section: Top commits by upvotes (global leaderboard)

### Page: /repo/[owner]/[name]

- Heading: repo name
- Stats: total commits fetched, interesting ones found
- Tabs/Buttons: category filters
- List of commit Cards, each showing:
  - Commit message
  - Author name
  - Lines added / lines removed
  - Category Badges
  - Upvote Button with count
- Pagination: prev/next buttons

## Authentication

None. Fully anonymous. No user accounts, no session tracking. Upvoting is unlimited (acceptable for a demo app).

## Environment Variables

```
ANTHROPIC_API_KEY=     # Required -- Claude API key for classification
GITHUB_TOKEN=          # Optional -- GitHub PAT for higher rate limits / private repos
```

## Project Structure

```
commit-hall-of-fame/
  src/
    app/
      layout.tsx
      page.tsx
      repo/[owner]/[name]/
        page.tsx
      api/
        repos/
          route.ts
        commits/
          route.ts
          [id]/
            upvote/
              route.ts
        categories/
          route.ts
    components/
      ui/                        # shadcn components
    db/
      index.ts                   # Drizzle client + SQLite connection
      schema.ts                  # Table definitions
      seed.ts                    # Category seeding from config
    lib/
      github.ts                  # GitHub API client
      classifier.ts              # Claude API classification pipeline
      utils.ts                   # shadcn cn() utility
      config/
        categories.ts            # Category definitions
  drizzle.config.ts
  .env.local
  package.json
  tsconfig.json
  next.config.ts
```

## Out of Scope

- User authentication / accounts
- "Explain" button (this is the feature to be built live during the demo by an AI agent)
- Custom styling / theming (the AI agent does this during the demo)
- Deployment configuration
- Rate limiting on our own API
- Caching layer
- Real-time updates / WebSockets

## Demo Feature (Not Built -- For Live Demo)

**"Explain" Button:** An AI-powered button on each commit card that generates context explaining why the commit message is funny/notable. This is the PRD/Issue that the AI agent implements during the workshop live demo.
