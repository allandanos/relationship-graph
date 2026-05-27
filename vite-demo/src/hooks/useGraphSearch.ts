"use client";

import { useState, useCallback } from "react";
import Graph from "graphology";
import { searchNodes } from "@/lib/degree-traversal";

export function useGraphSearch(graph: Graph | null) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<
    Array<{ id: string; name: string }>
  >([]);

  const search = useCallback(
    (q: string) => {
      setQuery(q);
      if (!graph || !q.trim()) {
        setResults([]);
        return;
      }
      setResults(searchNodes(graph, q));
    },
    [graph]
  );

  const clear = useCallback(() => {
    setQuery("");
    setResults([]);
  }, []);

  return { query, results, search, clear };
}
