"use client";

import { Suspense, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { GraphDataProvider } from "@/context/GraphDataContext";

function GraphProviderInner({ children }: { children: ReactNode }) {
  const searchParams = useSearchParams();
  const rootCustomer = searchParams.get("root") || "cust_001";

  return (
    <GraphDataProvider rootCustomer={rootCustomer}>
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
