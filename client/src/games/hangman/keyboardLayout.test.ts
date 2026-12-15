import { HANGMAN_ALPHABET } from "@veroplay/shared";
import { describe, expect, it } from "vitest";
import { layoutRows, parseLayout } from "./keyboardLayout";

describe("hangman keyboard layout", () => {
  it("has every letter once in both layouts", () => {
    for (const layout of ["abc", "qwerty"] as const) {
      expect(layoutRows(layout).flat().sort()).toEqual(
        [...HANGMAN_ALPHABET].sort(),
      );
    }
  });

  it("falls back to the alphabetical layout", () => {
    expect(parseLayout("qwerty")).toBe("qwerty");
    expect(parseLayout(null)).toBe("abc");
    expect(parseLayout("dvorak")).toBe("abc");
  });
});
