"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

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
    <Button variant="outline" size="sm" onClick={handleUpvote} disabled={loading}>
      Upvote ({upvotes})
    </Button>
  );
}
