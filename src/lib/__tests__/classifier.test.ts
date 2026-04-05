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
