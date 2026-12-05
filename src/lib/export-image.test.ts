import { describe, expect, it } from "vitest";

import { ToaruExportError, isPopupBlockedError } from "./export-image";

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
