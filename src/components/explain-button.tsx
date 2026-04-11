"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface ExplainButtonProps {
  commitId: number;
}

export function ExplainButton({ commitId }: ExplainButtonProps) {
  const [explanation, setExplanation] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  async function handleClick() {
    if (open) {
      setOpen(false);
      return;
    }

    setOpen(true);

    if (explanation) {
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/commits/${commitId}/explain`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setExplanation(data.explanation);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Button variant="outline" size="sm" onClick={handleClick} disabled={loading && !open}>
        Why?
      </Button>
      {open && (
        <p className="mt-2 text-sm text-muted-foreground">
          {loading ? "Thinking..." : explanation}
        </p>
      )}
    </div>
  );
}
