import { expect, it } from "vitest";
import { normalizePageStateValue, parsePageStateKey } from "../packages/core/src/modules/page-state.js";
it("keeps supported UI preferences and rejects removed note state", () => {
  expect(parsePageStateKey("ui.notesFloat")).toBeNull();
  expect(parsePageStateKey("ui.secret")).toBeNull();
  expect(parsePageStateKey("ui.filesView")).toBe("ui.filesView");
  expect(normalizePageStateValue("ui.filesView", "list")).toBe("list");
  expect(() => normalizePageStateValue("ui.filesView", "invalid")).toThrow();
});
it("validates the remembered document page width", () => {
  expect(parsePageStateKey("ui.docPageWidth")).toBe("ui.docPageWidth");
  expect(normalizePageStateValue("ui.docPageWidth", "a4")).toBe("a4");
  expect(normalizePageStateValue("ui.docPageWidth", "a3")).toBe("a3");
  expect(normalizePageStateValue("ui.docPageWidth", "fluid")).toBe("fluid");
  expect(() => normalizePageStateValue("ui.docPageWidth", "a2")).toThrow();
  expect(() => normalizePageStateValue("ui.docPageWidth", 4)).toThrow();
});
