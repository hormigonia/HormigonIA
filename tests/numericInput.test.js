import { describe, expect, it } from "vitest";
import {
  formatCommaNumber,
  isValidNumericText,
  parseDecimalNumber,
  parseIntegerNumber
} from "../src/lib/numericInput.js";

describe("numericInput: normalización decimal/entero compartida", () => {
  it("parseDecimalNumber acepta coma y punto y rechaza formatos ambiguos", () => {
    expect(parseDecimalNumber("0,45")).toBe(0.45);
    expect(parseDecimalNumber("0.45")).toBe(0.45);
    expect(parseDecimalNumber(" 2 350,5 ")).toBe(2350.5);
    expect(parseDecimalNumber(",5")).toBe(0.5);
    expect(parseDecimalNumber("-10,5")).toBe(-10.5);
    expect(parseDecimalNumber("")).toBeUndefined();
    expect(parseDecimalNumber("12,3,4")).toBeUndefined();
    expect(parseDecimalNumber("abc")).toBeUndefined();
    expect(parseDecimalNumber(NaN)).toBeUndefined();
    expect(parseDecimalNumber(true)).toBeUndefined();
  });

  it("parseIntegerNumber acepta enteros puros y rechaza decimales o texto", () => {
    expect(parseIntegerNumber("28")).toBe(28);
    expect(parseIntegerNumber(" 0 ")).toBe(0);
    expect(parseIntegerNumber("12.5")).toBeUndefined();
    expect(parseIntegerNumber("12,5")).toBeUndefined();
    expect(parseIntegerNumber("")).toBeUndefined();
    expect(parseIntegerNumber("abc")).toBeUndefined();
    expect(parseIntegerNumber(false)).toBeUndefined();
  });

  it("formatCommaNumber e isValidNumericText funcionan según modo", () => {
    expect(formatCommaNumber(1.5)).toBe("1,5");
    expect(formatCommaNumber(3, 1)).toBe("3,0");
    expect(formatCommaNumber("abc")).toBe("");
    expect(isValidNumericText("")).toBe(true);
    expect(isValidNumericText("1,5")).toBe(true);
    expect(isValidNumericText("1,5", { integer: true })).toBe(false);
    expect(isValidNumericText("15", { integer: true })).toBe(true);
    expect(isValidNumericText("r", { allowR: true })).toBe(true);
    expect(isValidNumericText("xyz", { allowR: true })).toBe(false);
  });
});
