import { describe, expect, it } from "vitest";
import { isLoading } from "./App";

const base = {
  code: "BPS-JOLLET",
  catalogPending: false,
  hasMap: true,
  needsDocument: false,
  hasDocument: false,
};

describe("workspace loading gate", () => {
  it("renders map-only views without waiting for the full document", () => {
    expect(isLoading(base)).toBe(false);
  });

  it("waits for the map of the selected curriculum", () => {
    expect(isLoading({ ...base, hasMap: false })).toBe(true);
  });

  it("waits for the document on directory and learning views", () => {
    expect(isLoading({ ...base, needsDocument: true })).toBe(true);
    expect(
      isLoading({ ...base, needsDocument: true, hasDocument: true }),
    ).toBe(false);
  });

  it("waits for the catalog only while no curriculum is selected", () => {
    expect(
      isLoading({ ...base, code: "", catalogPending: true, hasMap: false }),
    ).toBe(true);
    expect(
      isLoading({ ...base, code: "", catalogPending: false, hasMap: false }),
    ).toBe(false);
  });
});
