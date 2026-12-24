import "@testing-library/jest-dom/vitest";

// The Markdown editor places its menus by the cursor; jsdom has no text layout.
if (typeof Range !== "undefined") {
  Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
}
