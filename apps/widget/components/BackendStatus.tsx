"use client";

import { createCoreClient } from "@nexora/api";
import { useQuery } from "@tanstack/react-query";

const core = createCoreClient();

/** F01 "Done when": the app calls the local backend (core-service's /health/). */
export function BackendStatus() {
  const health = useQuery({
    queryKey: ["core-health"],
    queryFn: async () => {
      const { data, error } = await core.GET("/health/");
      if (error || !data) throw new Error("core-service did not answer");
      return data;
    },
    retry: false,
  });

  if (health.isPending) {
    return <p className="text-slate-500">Checking the backend…</p>;
  }
  if (health.isError) {
    return (
      <p className="font-medium text-red-700" role="alert">
        Backend: not reachable. Is core-service running? (docker compose up in the backend repo)
      </p>
    );
  }
  return (
    <p className="font-medium text-green-700">
      Backend: connected ({health.data.service}, status {health.data.status})
    </p>
  );
}
