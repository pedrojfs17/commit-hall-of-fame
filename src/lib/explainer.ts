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
