import { describe, expect, it } from "vitest";
import {
  CIRSOC_200_24_CONCRETE_CLASSES,
  CIRSOC_200_24_LIMITS,
  calcularResistenciaDisenoFcr,
  corregirProbeta10x20Cirsoc,
  evaluarConformidadCirsoc200_24,
  evaluarMaterialCementicioCirsoc,
  getCirsocExposureRequirements,
  getMaxPulverulentoTabla44,
  mapLegacyExposureSelectValue,
  normalizeCirsocExposureCode
} from "../src/lib/cirsoc200_24.js";

describe("CIRSOC 200-24 / CIRSOC 201-25 (Resolución 11/2026)", () => {
  it("expone las clases de hormigón Tabla 2.8: H-15 y H-20 hasta H-110", () => {
    const codes = CIRSOC_200_24_CONCRETE_CLASSES.map((c) => c.code);
    expect(codes[0]).toBe("H-15");
    expect(codes[1]).toBe("H-20");
    expect(codes[codes.length - 1]).toBe("H-110");
    expect(codes).toContain("H-60");
    expect(codes).toContain("H-100");
    expect(CIRSOC_200_24_CONCRETE_CLASSES).toHaveLength(14);
  });

  it("aplica Tabla 2.5 exacta para CL1, CL2, Q4, C1, C2, M1-M3 y compatibilidad CL -> CL1", () => {
    expect(normalizeCirsocExposureCode("CL")).toBe("CL1");
    expect(mapLegacyExposureSelectValue("cl")).toBe("cl1");
    expect(mapLegacyExposureSelectValue("H1")).toBe("a3");

    const cl1Arm = getCirsocExposureRequirements("CL1", "armado");
    expect(cl1Arm.maxWc).toBe(0.50);
    expect(cl1Arm.minFc).toBe(30);
    expect(cl1Arm.minCementKgM3).toBe(280);

    const cl1Pret = getCirsocExposureRequirements("CL1", "pretensado");
    expect(cl1Pret.maxWc).toBe(0.50);
    expect(cl1Pret.minFc).toBe(35);

    const cl2Arm = getCirsocExposureRequirements("CL2", "armado");
    expect(cl2Arm.maxWc).toBe(0.40);
    expect(cl2Arm.minFc).toBe(40);
    expect(cl2Arm.descripcion).toContain("Cl₂");

    const cl2Pret = getCirsocExposureRequirements("CL2", "pretensado");
    expect(cl2Pret.maxWc).toBe(0.40);
    expect(cl2Pret.minFc).toBe(45);

    const q4Arm = getCirsocExposureRequirements("Q4", "armado");
    expect(q4Arm.maxWc).toBe(0.40);
    expect(q4Arm.minFc).toBe(40);
    expect(q4Arm.minCementKgM3).toBe(380);
    expect(q4Arm.descripcion).toContain("biogénico");

    const q4Pret = getCirsocExposureRequirements("Q4", "pretensado");
    expect(q4Pret.minFc).toBe(45);
    expect(q4Pret.minCementKgM3).toBe(380);

    const c1 = getCirsocExposureRequirements("C1", "armado");
    expect(c1.maxWc).toBe(0.45);
    expect(c1.minFc).toBe(30);
    expect(c1.minAirPct).toBe(5.0);

    const c2 = getCirsocExposureRequirements("C2", "pretensado");
    expect(c2.maxWc).toBe(0.40);
    expect(c2.minFc).toBe(35);
    expect(c2.minAirPct).toBe(6.0);
  });

  it("verifica límite térmico 465 kg/m³, mínimos 280/380 kg/m³ y Tabla 4.4 de pulverulento", () => {
    expect(getMaxPulverulentoTabla44(13.2)).toBe(480);
    expect(getMaxPulverulentoTabla44(19.0)).toBe(440);
    expect(getMaxPulverulentoTabla44(26.5)).toBe(410);
    expect(getMaxPulverulentoTabla44(37.5)).toBe(380);
    expect(getMaxPulverulentoTabla44(53.0)).toBe(350);

    // 430 cemento + 45 adición = 475 kg/m³ (> 465 kg/m³ -> alerta térmica)
    const termico = evaluarMaterialCementicioCirsoc({
      cementoKgM3: 430,
      adicionesKgM3: 45,
      pulverulentoTotalKgM3: 490,
      tmnMm: 19.0,
      exposicion: "A2",
      tipoHormigon: "armado"
    });
    expect(termico.ok).toBe(true);
    expect(termico.data.superaLimiteTermico).toBe(true);
    expect(termico.data.superaPulverulento).toBe(true);
    expect(termico.warnings.some((w) => w.includes("465 kg/m³"))).toBe(true);
    expect(termico.warnings.some((w) => w.includes("Tabla 4.4"))).toBe(true);

    // Mínimo general 280 kg/m³ (no alerta con 285 kg/m³ en A2)
    const ok285 = evaluarMaterialCementicioCirsoc({
      cementoKgM3: 285,
      adicionesKgM3: 0,
      exposicion: "A2",
      tipoHormigon: "armado"
    });
    expect(ok285.warnings).toHaveLength(0);

    // Q4 exige >= 380 kg/m³
    const failQ4 = evaluarMaterialCementicioCirsoc({
      cementoKgM3: 350,
      adicionesKgM3: 0,
      exposicion: "Q4",
      tipoHormigon: "armado"
    });
    expect(failQ4.warnings.some((w) => w.includes("380 kg/m³"))).toBe(true);
  });

  it("calcula f'cr (art. 4.2.2.2, piso sn = 3,0 MPa y Tabla 4.5) para f'c = 25 y f'c = 45 MPa", () => {
    // f'c = 25 MPa, Modo 1 con sn = 4,0 MPa -> max(25 + 1.34*4, 25 + 2.33*4 - 3.5) = max(30.36, 30.82) = 30.82
    const m1_25 = calcularResistenciaDisenoFcr({ fcMpa: 25, modo: "MODO_1", snMpa: 4.0 });
    expect(m1_25.ok).toBe(true);
    expect(m1_25.data.fcrMpa).toBeCloseTo(30.82, 4);

    // f'c = 45 MPa (> 35), Modo 1 con sn = 4,0 MPa -> max(45 + 1.34*4, 0.90*45 + 2.33*4) = max(50.36, 49.82) = 50.36
    // Con sn = 6,0 MPa -> max(45 + 8.04, 40.5 + 13.98) = max(53.04, 54.48) = 54.48
    const m1_45_s4 = calcularResistenciaDisenoFcr({ fcMpa: 45, modo: "MODO_1", snMpa: 4.0 });
    const m1_45_s6 = calcularResistenciaDisenoFcr({ fcMpa: 45, modo: "MODO_1", snMpa: 6.0 });
    expect(m1_45_s4.data.fcrMpa).toBeCloseTo(50.36, 4);
    expect(m1_45_s6.data.fcrMpa).toBeCloseTo(54.48, 4);

    // Modo 2 con f'c = 25, sn = 2,0 (< 3,0 -> piso sn = 3,0) -> max(25+5+1.34*3, 25+2.33*3) = max(34.02, 31.99) = 34.02
    const m2_25 = calcularResistenciaDisenoFcr({ fcMpa: 25, modo: "MODO_2", snMpa: 2.0 });
    expect(m2_25.data.snAplicadoMpa).toBe(3.0);
    expect(m2_25.data.fcrMpa).toBeCloseTo(34.02, 4);

    // Modo 2 con f'c = 45, sn = 4,0 -> max(45+5+5.36, 45+9.32) = 55.36
    const m2_45 = calcularResistenciaDisenoFcr({ fcMpa: 45, modo: "MODO_2", snMpa: 4.0 });
    expect(m2_45.data.fcrMpa).toBeCloseTo(55.36, 4);

    // Sin sn conocido (Tabla 4.5)
    expect(calcularResistenciaDisenoFcr({ fcMpa: 20, snMpa: null }).data.fcrMpa).toBe(27.0);
    expect(calcularResistenciaDisenoFcr({ fcMpa: 25, snMpa: null }).data.fcrMpa).toBe(33.5);
    expect(calcularResistenciaDisenoFcr({ fcMpa: 45, snMpa: null }).data.fcrMpa).toBe(55.0);
  });

  it("evalúa criterio individual Modo 1 para f'c <= 35 y > 35 MPa y factor 0,95 en probetas 10x20 cm", () => {
    // Modo 1 f'c = 45 MPa -> reqIndividual = 45 - 4.5 = 40.5 MPa (NO 45 - 3.5 = 41.5)
    const conf45Ok = evaluarConformidadCirsoc200_24({
      fcMpa: 45,
      modo: "MODO_1",
      mediasAmasadas: [41.0, 47.0, 48.0]
    });
    expect(conf45Ok.ok).toBe(true);
    expect(conf45Ok.data.reqIndividualMpa).toBeCloseTo(40.5, 4);
    expect(conf45Ok.data.conforme).toBe(true);

    const conf45Fail = evaluarConformidadCirsoc200_24({
      fcMpa: 45,
      modo: "MODO_1",
      mediasAmasadas: [40.2, 47.5, 48.5]
    });
    expect(conf45Fail.data.conforme).toBe(false);

    // Modo 2 f'c = 25 MPa -> media móvil >= 30 y individual >= 25
    const m2 = evaluarConformidadCirsoc200_24({
      fcMpa: 25,
      modo: "MODO_2",
      mediasAmasadas: [26.0, 31.0, 33.5]
    });
    expect(m2.data.reqMediaMovil3Mpa).toBe(30);
    expect(m2.data.reqIndividualMpa).toBe(25);
    expect(m2.data.conforme).toBe(true);

    // Probetas 10x20 cm: factor 0.95 y alerta si < 3 probetas
    expect(CIRSOC_200_24_LIMITS.factorTamano10x20).toBe(0.95);
    const p2 = corregirProbeta10x20Cirsoc({ tensionMpa: 40.0, molde: "100x200", cantidadCompaneras: 2 });
    expect(p2.ok).toBe(true);
    expect(p2.data.factorTamano).toBe(0.95);
    expect(p2.data.tensionEquivalente15x30Mpa).toBeCloseTo(38.0, 4);
    expect(p2.warnings.some((w) => w.includes("3 probetas"))).toBe(true);

    const p3 = corregirProbeta10x20Cirsoc({ tensionMpa: 40.0, molde: "100x200", cantidadCompaneras: 3 });
    expect(p3.warnings).toHaveLength(0);
  });
});
