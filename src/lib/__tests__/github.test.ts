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
