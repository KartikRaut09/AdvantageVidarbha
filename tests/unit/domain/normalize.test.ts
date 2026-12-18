import { describe, expect, it } from "vitest";
import { inferPartCategory, normalizePartCode, normalizeText } from "@/domain/normalize";

describe("domain/normalize", () => {
  it("resolves bearing variants to canonical code", () => {
    expect(normalizePartCode("6204 2RS")).toBe("6204-2RS");
    expect(normalizePartCode("6204-2RS")).toBe("6204-2RS");
    expect(normalizePartCode("bearing 6204rs")).toBe("6204-2RS");
    expect(normalizePartCode("brg 6204 zz spare shelf")).toBe("6204-ZZ");
  });

  it("applies industrial synonym table cleanly", () => {
    expect(normalizeText("Fenner vee belt A42")).toBe("FENNER V-BELT A42");
    expect(normalizeText("M12 prox sensor PNP NO")).toBe("M12 PROXIMITY SENSOR PNP NO");
    expect(normalizePartCode("Fenner vee belt A42")).toBe("V-BELT-A42");
    expect(normalizePartCode("M12 prox sensor PNP NO")).toBe("PROX-M12-PNP-NO");
  });

  it("infers part categories accurately", () => {
    expect(inferPartCategory("SKF 6204rs")).toBe("bearing");
    expect(inferPartCategory("Vee belt B54")).toBe("belt");
    expect(inferPartCategory("M12 prox sensor")).toBe("sensor");
    expect(inferPartCategory("5/2 solenoid valve 24VDC")).toBe("valve");
  });
});
