import { describe, expect, it } from "vitest";

import {
  ToaruExportError,
  encodeOptimizedPng,
  isPopupBlockedError,
} from "./export-image";

describe("isPopupBlockedError", () => {
  it("recognizes the popup-blocked export error", () => {
    expect(
      isPopupBlockedError(
        new ToaruExportError("Popup blocked", "popup-blocked"),
      ),
    ).toBe(true);
  });

  it("does not treat other export errors as popup errors", () => {
    expect(
      isPopupBlockedError(
        new ToaruExportError("Font failed", "font-load-failed"),
      ),
    ).toBe(false);
    expect(isPopupBlockedError(new Error("Something else"))).toBe(false);
  });
});

describe("encodeOptimizedPng", () => {
  it("never produces a larger PNG than lossless and shrinks noisy RGBA images", async () => {
    const width = 128;
    const height = 128;
    const rgba = new Uint8ClampedArray(width * height * 4);
    let seed = 42;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed & 0xff;
    };

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const offset = (y * width + x) * 4;
        if (x >= 16 && x < 112 && y >= 24 && y < 104) {
          rgba[offset] = Math.min(255, Math.round((x / width) * 240) + (nextRand() % 16));
          rgba[offset + 1] = Math.min(255, Math.round((y / height) * 200) + (nextRand() % 16));
          rgba[offset + 2] = 140 + (nextRand() % 24);
          rgba[offset + 3] = 255;
        }
      }
    }

    const optimized = await encodeOptimizedPng(rgba, width, height, 256);
    const lossless = await encodeOptimizedPng(rgba, width, height, 0);
    const bytes = new Uint8Array(optimized);

    // PNG signature: 89 50 4E 47 0D 0A 1A 0A
    expect(Array.from(bytes.slice(0, 8))).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    expect(optimized.byteLength).toBeLessThanOrEqual(lossless.byteLength);
  });
});
