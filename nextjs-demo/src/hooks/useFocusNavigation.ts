"use client";

import { useState, useMemo, useCallback, useEffect } from "react";

const DEGREE1_PAGE_SIZE = 10;
const DEGREE2_PAGE_SIZE = 5;

interface BreadcrumbItem {
  id: string;
  name: string;
}

interface FocusNavigationResult {
  focalId: string | null;
  isFocusedOnRoot: boolean;
  breadcrumb: BreadcrumbItem[];
  degree1Page: number;
  degree1PageSize: number;
  degree2PageSize: number;
  pinnedNodeIds: string[];
  navigateTo: (nodeId: string, nodeName: string, currentFocalName: string) => void;
  navigateBack: (ancestorId: string) => void;
  resetFocus: () => void;
  nextPage: () => void;
  prevPage: () => void;
  setDegree1PageSize: (size: number) => void;
  setDegree2PageSize: (size: number) => void;
  syncBreadcrumbFromServer: (focalPath: string[], nodeNames: Map<string, string>) => void;
}

export function useFocusNavigation(
  rootId: string | null
): FocusNavigationResult {
  const [focalId, setFocalId] = useState<string | null>(null);
  const [breadcrumb, setBreadcrumb] = useState<BreadcrumbItem[]>([]);
  const [degree1Page, setDegree1Page] = useState(0);
  const [degree1PageSize, setLocalD1Size] = useState(DEGREE1_PAGE_SIZE);
  const [degree2PageSize, setLocalD2Size] = useState(DEGREE2_PAGE_SIZE);

  const effectiveFocalId = focalId ?? rootId;
  const isFocusedOnRoot = effectiveFocalId === rootId;

  // Reset page when focal changes
  useEffect(() => {
    setDegree1Page(0);
  }, [effectiveFocalId]);

  const pinnedNodeIds = useMemo(() => {
    const ids: string[] = [];
    if (rootId) ids.push(rootId);
    for (const item of breadcrumb) {
      ids.push(item.id);
    }
    return ids;
  }, [rootId, breadcrumb]);

  const navigateTo = useCallback(
    (nodeId: string, _nodeName: string, _currentFocalName: string) => {
      setFocalId(nodeId);
    },
    []
  );

  const syncBreadcrumbFromServer = useCallback(
    (focalPath: string[], nodeNames: Map<string, string>) => {
      if (!rootId || focalPath.length <= 1) {
        setBreadcrumb([]);
        return;
      }
      // focalPath = [root, step1, step2, ..., focal]
      // breadcrumb = [step1, step2, ...] (excludes root and focal)
      const items: BreadcrumbItem[] = [];
      for (let i = 1; i < focalPath.length - 1; i++) {
        const id = focalPath[i];
        items.push({ id, name: nodeNames.get(id) ?? id });
      }
      setBreadcrumb(items);
    },
    [rootId]
  );

  const navigateBack = useCallback(
    (ancestorId: string) => {
      if (ancestorId === rootId) {
        setFocalId(null);
        setBreadcrumb([]);
      } else {
        const idx = breadcrumb.findIndex((b) => b.id === ancestorId);
        if (idx >= 0) {
          setBreadcrumb((prev) => prev.slice(0, idx));
          setFocalId(ancestorId);
        }
      }
    },
    [rootId, breadcrumb]
  );

  const resetFocus = useCallback(() => {
    setFocalId(null);
    setBreadcrumb([]);
  }, []);

  const nextPage = useCallback(() => {
    setDegree1Page((p) => p + 1);
  }, []);

  const prevPage = useCallback(() => {
    setDegree1Page((p) => Math.max(0, p - 1));
  }, []);

  const handleSetDegree1PageSize = useCallback((size: number) => {
    setLocalD1Size(size);
    setDegree1Page(0);
  }, []);

  return {
    focalId: effectiveFocalId,
    isFocusedOnRoot,
    breadcrumb,
    degree1Page,
    degree1PageSize,
    degree2PageSize,
    pinnedNodeIds,
    navigateTo: navigateTo,
    navigateBack,
    resetFocus,
    nextPage,
    prevPage,
    setDegree1PageSize: handleSetDegree1PageSize,
    setDegree2PageSize: setLocalD2Size,
    syncBreadcrumbFromServer,
  };
}
