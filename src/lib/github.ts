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
    const token = process.env.GITHUB_TOKEN;
    headers.Authorization = token.startsWith("github_pat_")
      ? `Bearer ${token}`
      : `token ${token}`;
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

  console.log(`[GitHub] Fetching up to ${limit} commits from ${owner}/${repo}...`);
  console.log(`[GitHub] Auth: ${process.env.GITHUB_TOKEN ? "token present" : "unauthenticated (60 req/hr limit)"}`);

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
          console.warn("[GitHub] Rate limit reached. Returning commits fetched so far.");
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

    const rateRemaining = res.headers.get("x-ratelimit-remaining");
    console.log(`[GitHub] Page ${page}: got ${data.length} commits (total: ${allCommits.length}, rate limit remaining: ${rateRemaining})`);

    if (data.length < count) break;
  }

  console.log(`[GitHub] Fetched ${allCommits.length} commits. Now fetching diff stats...`);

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
    console.log(`[GitHub] Stats: ${Math.min(i + BATCH_SIZE, allCommits.length)}/${allCommits.length} commits`);
  }

  console.log(`[GitHub] Done. ${allCommits.length} commits with stats ready.`);
  return allCommits;
}
