import { useEffect } from "react";
import type { DocumentPageWidth } from "@web/features/documents/document-page-layout.js";
import { readPageState, writePageState } from "@web/features/page-state/client.js";

// The account page state remembers the last choice across devices. localStorage
// mirrors it so the first frame and offline reads start from the remembered width.
export const pageWidthStateKey = "ui.docPageWidth";
const pageWidthStorageKey = "doca.doc-page-width";

export function parseStoredPageWidth(
  value: string | null,
): DocumentPageWidth | null {
  if (value === "a4" || value === "a3" || value === "fluid") return value;
  return null;
}

export function readStoredPageWidth(): DocumentPageWidth | null {
  try {
    return parseStoredPageWidth(localStorage.getItem(pageWidthStorageKey));
  } catch {
    return null;
  }
}

export function rememberLocalPageWidth(value: DocumentPageWidth) {
  try {
    localStorage.setItem(pageWidthStorageKey, value);
  } catch { /* Private browsing. */ }
}

/** The remembered account preference, when one exists. */
export async function readPreferredPageWidth(): Promise<DocumentPageWidth | null> {
  const item = await readPageState<string>(pageWidthStateKey);
  return item
    ? parseStoredPageWidth(typeof item.value === "string" ? item.value : null)
    : null;
}

/** Record an explicit choice wherever the Web client remembers the view width. */
export function rememberPageWidthChoice(value: DocumentPageWidth) {
  rememberLocalPageWidth(value);
  void writePageState(pageWidthStateKey, value).catch(() => undefined);
  // Open editors and settings views follow along, like assistant-driven updates.
  window.dispatchEvent(
    new CustomEvent("doca-page-state", { detail: { key: pageWidthStateKey, value } }),
  );
}

/** Follow width updates made elsewhere (assistant, settings, another editor). */
export function usePageWidthChoiceEvents(
  onChoice: (value: DocumentPageWidth) => void,
) {
  useEffect(() => {
    const onPageState = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string; value?: unknown }>)
        .detail;
      if (detail?.key !== pageWidthStateKey) return;
      const value = parseStoredPageWidth(
        typeof detail.value === "string" ? detail.value : null,
      );
      if (!value) return;
      rememberLocalPageWidth(value);
      onChoice(value);
    };
    window.addEventListener("doca-page-state", onPageState);
    return () => window.removeEventListener("doca-page-state", onPageState);
  }, [onChoice]);
}