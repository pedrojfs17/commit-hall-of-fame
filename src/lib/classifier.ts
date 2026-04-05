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
  const totalBatches = Math.ceil(commits.length / BATCH_SIZE);
  const results: ClassificationResult[] = [];

  console.log(`[Classifier] Classifying ${commits.length} commits in ${totalBatches} batch(es) with Claude...`);

  for (let i = 0; i < commits.length; i += BATCH_SIZE) {
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const batch = commits.slice(i, i + BATCH_SIZE);
    const prompt = buildClassificationPrompt(batch);

    console.log(`[Classifier] Batch ${batchNum}/${totalBatches}: sending ${batch.length} commits to Claude API...`);

    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      messages: [{ role: "user", content: prompt }],
    });

    const text =
      response.content[0].type === "text" ? response.content[0].text : "";
    const batchResults = parseClassificationResponse(text);
    const interesting = batchResults.filter((r) => r.interesting).length;
    console.log(`[Classifier] Batch ${batchNum}/${totalBatches}: ${interesting}/${batch.length} marked as interesting`);
    results.push(...batchResults);
  }

  const totalInteresting = results.filter((r) => r.interesting).length;
  console.log(`[Classifier] Done. ${totalInteresting}/${commits.length} commits are interesting.`);
  return results;
}
