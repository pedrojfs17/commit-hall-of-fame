"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex gap-3">
        <input
          type="text"
          placeholder="https://github.com/owner/repo"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={loading}
          className="h-11 flex-1 rounded-xl border border-border bg-card px-4 text-sm text-foreground placeholder:text-muted-foreground transition-all outline-none focus:border-amber/40 focus:ring-2 focus:ring-amber/15 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="h-11 rounded-xl bg-amber px-6 text-sm font-medium text-background transition-all hover:bg-amber-light hover:shadow-[0_0_20px_oklch(0.78_0.12_70/20%)] disabled:opacity-40 disabled:hover:shadow-none"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-background/30 border-t-background" />
              Analyzing...
            </span>
          ) : (
            "Submit"
          )}
        </button>
      </div>
      {loading && (
        <p className="text-sm text-amber-dim animate-fade-in">
          Fetching commits and classifying with AI. This may take 15-30
          seconds...
        </p>
      )}
      {error && (
        <p className="text-sm text-destructive animate-fade-in">{error}</p>
      )}
    </form>
  );
}
