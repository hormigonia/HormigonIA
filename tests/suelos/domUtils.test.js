import { describe, expect, it } from "vitest";
import { parseOptionalNumber, parseSptBlowsInput } from "../../src/components/suelos/domUtils.js";

describe("Normalización decimal (coma y punto) y parseo SPT en Suelos", () => {
  it("parseOptionalNumber acepta coma y punto indistintamente y rechaza formatos ambiguos", () => {
    expect(parseOptionalNumber("12,5")).toBe(12.5);
    expect(parseOptionalNumber("12.5")).toBe(12.5);
    expect(parseOptionalNumber("0,075")).toBe(0.075);
    expect(parseOptionalNumber(",5")).toBe(0.5);
    expect(parseOptionalNumber("  365,75  ")).toBe(365.75);
    expect(parseOptionalNumber("")).toBeUndefined();
    expect(parseOptionalNumber("   ")).toBeUndefined();
    expect(parseOptionalNumber("12,3,4")).toBeUndefined();
    expect(parseOptionalNumber("abc")).toBeUndefined();
    expect(parseOptionalNumber(true)).toBeUndefined();
  });

  it("parseSptBlowsInput acepta golpes con coma/punto y la marca R (Rechazo)", () => {
    expect(parseSptBlowsInput("R")).toBe("R");
    expect(parseSptBlowsInput(" r ")).toBe("R");
    expect(parseSptBlowsInput("15")).toBe(15);
    expect(parseSptBlowsInput("15,0")).toBe(15);
    expect(parseSptBlowsInput("")).toBeUndefined();
    expect(parseSptBlowsInput("XYZ")).toBe("XYZ");
  });
});
