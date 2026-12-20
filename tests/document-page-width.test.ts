// @vitest-environment jsdom
// @ts-expect-error jsdom is a runtime-only fixture dependency in this workspace.
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useDocumentPageWidth } from "@web/features/documents/document-page-width.js";
import type { DocumentPageWidth } from "@web/features/documents/document-page-layout.js";
import type { Resource } from "@web/shared/api.js";

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@web/shared/api.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("@web/shared/api.js")>(),
  api,
}));
vi.mock("@web/shared/i18n.js", () => ({
  useI18n: () => ({ t: (key: string) => key, locale: "en" }),
}));

type PageStateItem = {
  key: string;
  value: string;
  version: number;
  updatedAt: string;
};

function resource(overrides: Partial<Resource> = {}): Resource {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    kind: "document",
    format: "rich_text",
    title: "文档",
    owner_id: "u1",
    library_id: null,
    parent_id: null,
    version: 1,
    role: "editor",
    access_mode: "inherit",
    visibility: "invited",
    updated_at: "2026-12-19T00:00:00Z",
    created_at: "2026-12-19T00:00:00Z",
    deleted_at: null,
    page_width: "a4",
    ...overrides,
  };
}

let state: {
  mode: DocumentPageWidth;
  change: (value: DocumentPageWidth) => void;
} | null = null;
function Probe({ resource }: { resource: Resource }) {
  const [mode, change] = useDocumentPageWidth(resource, true);
  state = { mode, change };
  return null;
}

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let storageWindow: JSDOM["window"];

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  storageWindow = new JSDOM("", { url: "https://doca.test" }).window;
  vi.stubGlobal("localStorage", storageWindow.localStorage);
  state = null;
  api.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  storageWindow.close();
  vi.unstubAllGlobals();
});

it("applies the local mirror immediately and the account preference on load", async () => {
  localStorage.setItem("doca.doc-page-width", "fluid");
  let release!: (result: { item: PageStateItem | null }) => void;
  api.mockImplementation((path: string, method = "GET") => {
    if (method === "GET" && path.startsWith("/me/page-state"))
      return new Promise((resolve) => {
        release = resolve;
      });
    throw new Error(`Unexpected request ${method} ${path}`);
  });
  await act(() => root.render(createElement(Probe, { resource: resource() })));
  // The mirror paints the first frame while the account preference is in flight.
  expect(state!.mode).toBe("fluid");
  const item: PageStateItem = {
    key: "ui.docPageWidth",
    value: "a3",
    version: 1,
    updatedAt: "2026-12-19T00:00:00Z",
  };
  await act(async () => release({ item }));
  expect(state!.mode).toBe("a3");
  expect(localStorage.getItem("doca.doc-page-width")).toBe("a3");
});

it("falls back to the document value without any saved preference", async () => {
  api.mockImplementation(async (path: string) => {
    if (path.startsWith("/me/page-state")) return { item: null };
    throw new Error(`Unexpected request ${path}`);
  });
  await act(() =>
    root.render(createElement(Probe, { resource: resource({ page_width: "a3" }) })),
  );
  await act(async () => undefined);
  expect(state!.mode).toBe("a3");
});

it("remembers a new choice for the next document", async () => {
  let saved: PageStateItem | null = null;
  api.mockImplementation(async (path: string, method = "GET", body?: unknown) => {
    if (method === "GET" && path.startsWith("/me/page-state"))
      return { item: saved };
    if (method === "PUT" && path === "/me/page-state") {
      expect(body).toMatchObject({ key: "ui.docPageWidth", value: "a3" });
      saved = { key: "ui.docPageWidth", value: "a3", version: 1, updatedAt: "2026-12-19T00:00:00Z" };
      return { item: saved, conflict: false };
    }
    if (method === "PATCH" && path.endsWith("/page-width"))
      return { version: 2, pageWidth: "a3" };
    throw new Error(`Unexpected request ${method} ${path}`);
  });
  await act(() => root.render(createElement(Probe, { resource: resource() })));
  expect(state!.mode).toBe("a4");
  await act(async () => state!.change("a3"));
  expect(state!.mode).toBe("a3");
  expect(localStorage.getItem("doca.doc-page-width")).toBe("a3");
  expect(api).toHaveBeenCalledWith(
    "/resources/11111111-1111-4111-8111-111111111111/page-width",
    "PATCH",
    { pageWidth: "a3", version: 1 },
  );
  // The next document opens from the remembered choice, not its own record.
  await act(() => root.unmount());
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() =>
    root.render(createElement(Probe, { resource: resource({ id: "22222222-2222-4222-8222-222222222222" }) })),
  );
  expect(state!.mode).toBe("a3");
});

it("applies an assistant update and ignores other page state keys", async () => {
  api.mockImplementation(async (path: string) => {
    if (path.startsWith("/me/page-state")) return { item: null };
    throw new Error(`Unexpected request ${path}`);
  });
  await act(() => root.render(createElement(Probe, { resource: resource() })));
  await act(() => {
    window.dispatchEvent(
      new CustomEvent("doca-page-state", { detail: { key: "ui.filesView", value: "list" } }),
    );
    window.dispatchEvent(
      new CustomEvent("doca-page-state", { detail: { key: "ui.docPageWidth", value: "fluid" } }),
    );
  });
  expect(state!.mode).toBe("fluid");
  expect(localStorage.getItem("doca.doc-page-width")).toBe("fluid");
});

it("keeps an explicit choice when a stale preference load lands after it", async () => {
  let release!: (result: { item: PageStateItem | null }) => void;
  api.mockImplementation((path: string, method = "GET") => {
    if (method === "GET" && path.startsWith("/me/page-state"))
      return new Promise((resolve) => {
        release = resolve;
      });
    if (method === "PATCH" && path.endsWith("/page-width"))
      return Promise.resolve({ version: 2, pageWidth: "a3" });
    return Promise.reject(new Error(`Unexpected request ${method} ${path}`));
  });
  await act(() => root.render(createElement(Probe, { resource: resource() })));
  await act(async () => state!.change("a3"));
  expect(state!.mode).toBe("a3");
  const stale: PageStateItem = {
    key: "ui.docPageWidth",
    value: "a4",
    version: 1,
    updatedAt: "2026-12-18T00:00:00Z",
  };
  await act(async () => release({ item: stale }));
  expect(state!.mode).toBe("a3");
  expect(localStorage.getItem("doca.doc-page-width")).toBe("a3");
});

it("reverts a failed change without remembering it", async () => {
  api.mockImplementation(async (path: string, method = "GET") => {
    if (method === "GET" && path.startsWith("/me/page-state")) return { item: null };
    if (method === "PATCH" && path.endsWith("/page-width"))
      throw new Error("conflict");
    throw new Error(`Unexpected request ${method} ${path}`);
  });
  await act(() => root.render(createElement(Probe, { resource: resource() })));
  await act(async () => state!.change("a3"));
  expect(state!.mode).toBe("a4");
  expect(localStorage.getItem("doca.doc-page-width")).toBeNull();
  expect(api.mock.calls.some(([path, method]) => method === "PUT" && path === "/me/page-state")).toBe(false);
});