"use client";

import { useState } from "react";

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
    <button
      onClick={handleUpvote}
      disabled={loading}
      className="group inline-flex items-center gap-1.5 rounded-lg border border-amber/15 bg-amber/5 px-2.5 py-1 text-xs font-medium text-amber-dim transition-all hover:border-amber/30 hover:bg-amber/10 hover:text-amber disabled:opacity-50"
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        fill="none"
        className="transition-transform group-hover:-translate-y-px"
      >
        <path
          d="M6 2L9.5 7H2.5L6 2Z"
          fill="currentColor"
          opacity="0.6"
        />
      </svg>
      {upvotes}
    </button>
  );
}
