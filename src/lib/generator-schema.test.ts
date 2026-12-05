import { describe, expect, it } from "vitest";

import {
  GENERATOR_DEFAULTS,
  TEXT_DEFAULTS,
  generatorSearchSchema,
  parseGeneratorSearch,
  stringifyGeneratorSearch,
} from "./generator-schema";

describe("parseGeneratorSearch", () => {
  it("keeps raw strings instead of JSON coercion", () => {
    const parsed = parseGeneratorSearch(
      "?toaru=123&kagaku=001&no=true&railgun=false",
    );

    expect(parsed).toEqual({
      toaru: "123",
      kagaku: "001",
      no: "true",
      railgun: "false",
    });
  });

  it("accepts a query string with or without a leading question mark", () => {
    expect(parseGeneratorSearch("toaru=abc")).toEqual({ toaru: "abc" });
    expect(parseGeneratorSearch("?toaru=abc")).toEqual({ toaru: "abc" });
  });

  it("uses the first value for repeated keys", () => {
    expect(parseGeneratorSearch("?toaru=first&toaru=second").toaru).toBe(
      "first",
    );
  });

  it("preserves an explicitly empty value", () => {
    expect(parseGeneratorSearch("?toaru=").toaru).toBe("");
  });
});

describe("generatorSearchSchema", () => {
  it("round-trips empty, numeric-looking, boolean-looking and Unicode text", () => {
    const source = {
      ...GENERATOR_DEFAULTS,
      preset: "custom" as const,
      direction: "vertical" as const,
      format: "svg" as const,
      scale: 0.5,
      startColor: "#abcdef",
      stopColor: "#123456",
      toaru: "",
      kagaku: "001",
      no: "true",
      railgun: "超電磁砲🚀",
      nato: "レールガン 改",
    };

    const query = stringifyGeneratorSearch(source);
    const parsed = generatorSearchSchema.parse(parseGeneratorSearch(query));

    expect(parsed).toEqual(source);
    expect(query).toContain("toaru=&");
    expect(query).toContain("kagaku=001");
    expect(query).toContain("no=true");
    expect(query).not.toContain("%22");
  });

  it("falls back to defaults for invalid or missing values", () => {
    const parsed = generatorSearchSchema.parse(
      parseGeneratorSearch(
        "?preset=invalid&direction=diagonal&format=gif&scale=99&startColor=red&stopColor=%23GGGGGG",
      ),
    );

    expect(parsed).toEqual(GENERATOR_DEFAULTS);
  });

  it("accepts the inclusive scale bounds", () => {
    expect(
      generatorSearchSchema.parse(parseGeneratorSearch("?scale=0.1")).scale,
    ).toBe(0.1);
    expect(
      generatorSearchSchema.parse(parseGeneratorSearch("?scale=4")).scale,
    ).toBe(4);
  });

  it("uses text defaults when the parameters are absent", () => {
    const parsed = generatorSearchSchema.parse({});

    expect(parsed.toaru).toBe(TEXT_DEFAULTS.toaru);
    expect(parsed.railgun).toBe(TEXT_DEFAULTS.railgun);
  });

  it("drops unknown parameters", () => {
    const parsed = generatorSearchSchema.parse(
      parseGeneratorSearch("?unknown=value&toaru=kept"),
    );

    expect(parsed).not.toHaveProperty("unknown");
    expect(parsed.toaru).toBe("kept");
  });
});

describe("stringifyGeneratorSearch", () => {
  it("returns an empty query for all defaults", () => {
    expect(stringifyGeneratorSearch(GENERATOR_DEFAULTS)).toBe("");
  });

  it("omits only values that exactly equal the default", () => {
    expect(
      stringifyGeneratorSearch({ ...GENERATOR_DEFAULTS, scale: 1.5 }),
    ).toBe("?scale=1.5");
    expect(
      stringifyGeneratorSearch({ ...GENERATOR_DEFAULTS, toaru: "" }),
    ).toBe("?toaru=");
    expect(
      stringifyGeneratorSearch({ ...GENERATOR_DEFAULTS, no: "true" }),
    ).toBe("?no=true");
  });

  it("round-trips new presets and highlight box positions", () => {
    const query = stringifyGeneratorSearch({
      ...GENERATOR_DEFAULTS,
      preset: "item",
      box: "3",
    });
    expect(query).toBe("?preset=item&box=3");
    const parsed = generatorSearchSchema.parse(parseGeneratorSearch(query));
    expect(parsed.preset).toBe("item");
    expect(parsed.box).toBe("3");

    const hiddenBox = generatorSearchSchema.parse(
      parseGeneratorSearch("?preset=accelerator&box=none"),
    );
    expect(hiddenBox.preset).toBe("accelerator");
    expect(hiddenBox.box).toBe("none");
  });

  it("keeps non-default custom colors", () => {
    expect(
      stringifyGeneratorSearch({
        ...GENERATOR_DEFAULTS,
        preset: "custom",
        startColor: "#000000",
        stopColor: "#ffffff",
      }),
    ).toBe("?preset=custom&startColor=%23000000&stopColor=%23ffffff");
  });
});
