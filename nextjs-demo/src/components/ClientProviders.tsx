"use client";

import { Suspense, type ReactNode } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import { GraphDataProvider } from "@/context/GraphDataContext";

function GraphProviderInner({ children }: { children: ReactNode }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const rootCustomer = searchParams.get("root") || "cust_001";
  const mode = pathname?.startsWith("/rest") ? "rest" : "stream";

  return (
    <GraphDataProvider key={mode} rootCustomer={rootCustomer} mode={mode}>
      {children}
    </GraphDataProvider>
  );
}

export function ClientProviders({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <GraphProviderInner>{children}</GraphProviderInner>
    </Suspense>
  );
}
