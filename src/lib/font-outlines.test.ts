import { describe, expect, it } from "vitest";

import {
  FontLoadFailedError,
  extractGlyphOutlines,
  isFontLoadFailedError,
} from "./font-outlines";

describe("FontLoadFailedError", () => {
  it("carries the recognizable font-load-failed code and message", () => {
    const error = new FontLoadFailedError(["Noto Serif Local"]);

    expect(error.code).toBe("font-load-failed");
    expect(error.message).toBe(
      "Failed to load required font: Noto Serif Local.",
    );
    expect(isFontLoadFailedError(error)).toBe(true);
  });

  it("does not recognize unrelated errors", () => {
    expect(isFontLoadFailedError(new Error("font-load-failed"))).toBe(false);
    expect(isFontLoadFailedError(undefined)).toBe(false);
  });
});

describe("extractGlyphOutlines", () => {
  it("resolves empty characters to null without touching fontkit", async () => {
    const result = await extractGlyphOutlines([
      {
        id: "empty",
        char: "",
        x: 0,
        y: 0,
        fontSize: 10,
        fontFamily: "Noto Serif Local",
      },
    ]);

    expect(result).toEqual({ empty: null });
  });
});
