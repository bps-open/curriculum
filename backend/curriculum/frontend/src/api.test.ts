import { afterEach, expect, it, vi } from "vitest";
import { request } from "./api";

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["a lost connection in Hungarian", new TypeError("Failed to fetch"), "Nincs kapcsolat a szerverrel."],
  ["a cancelled request unchanged", new DOMException("Aborted", "AbortError"), "Aborted"],
])("reports %s", async (_, error, message) => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));
  await expect(request("TEST/")).rejects.toThrow(message);
});
