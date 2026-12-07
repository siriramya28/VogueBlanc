import { describe, it, expect } from "vitest";
import { harmony, rgbToHsl } from "../../src/lib/palette";
describe("explainable color feedback", () => {
  it("handles empty and neutral-only outfits", () => {
    expect(harmony([]).title).toBe("Your palette starts here");
    expect(harmony(["#000000", "#ffffff", "#888888"]).title).toBe(
      "Quiet neutrals",
    );
  });
  it("identifies complements without assigning a quality score", () => {
    expect(harmony(["#ff0000", "#00ffff"]).title).toBe(
      "Complementary contrast",
    );
    expect(harmony(["#ff0000", "#00ffff"])).not.toHaveProperty("score");
  });
  it("handles the hue wraparound for near-red tones", () => {
    expect(harmony(["#ff0010", "#ff1000"]).title).toBe("Tonal harmony");
  });
  it("distinguishes neighboring hues from broader mixes", () => {
    expect(harmony(["#ff0000", "#ffff00"]).title).toBe("Analogous palette");
    expect(harmony(["#ff0000", "#00ff00"]).title).toBe("Expressive mix");
  });
  it("calculates canonical hue and safely handles malformed colors", () => {
    expect(rgbToHsl("#0000ff")[0]).toBe(240);
    expect(rgbToHsl("bad")).toEqual([0, 0, 0]);
  });
});
