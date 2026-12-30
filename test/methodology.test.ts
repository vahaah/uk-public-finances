import { describe, expect, it } from "vitest";

import { onsReleaseSentence } from "@/lib/format";

describe("methodology release dates", () => {
  it("names the snapshot publication and next release", () => {
    expect(onsReleaseSentence("2026-10-20T23:00:00.000Z", "20 November 2026")).toBe(
      "The latest public sector finances release was published on 21 October 2026. The series file names 20 November 2026 as the next release.",
    );
  });

  it("does not invent a date when the snapshot is missing", () => {
    expect(onsReleaseSentence(null, null)).toBe(
      "The latest public sector finances release is not loaded. The series file does not name a next release.",
    );
  });
});
