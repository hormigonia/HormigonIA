import { describe, expect, it } from "vitest";
import {
  calcularFactorAjusteSnCirsoc,
  calcularMadurezCirsoc,
  calcularRecubrimientoNominalCarbonatacion,
  evaluarTestigosLoteNoConformeCirsoc,
  obtenerLimitesLoteCirsoc,
  obtenerPlazoApuntalamientoCirsoc,
  obtenerPlazoCuradoCirsoc,
  obtenerPlazoDesencofradoLateralCirsoc,
  obtenerRecubrimientoEfectivoCirsoc,
  verificarToleranciasPesajeCirsoc
} from "../src/lib/cirsoc200_24_produccion_obra.js";

describe("CIRSOC 200-24 Etapa 4 — Producción, Obra, Curado y Vida Útil", () => {
  it("verifica tolerancias de pesaje por pastón Tabla 4.7 (conforme vs desvío cemento > 1%)", () => {
    const conforme = verificarToleranciasPesajeCirsoc(
      { cemento: 350, adiciones: 40, arena: 780, grava: 1050, agua: 165, aditivos: 3.0 },
      { cemento: 352.5, adiciones: 40.2, arena: 790, grava: 1065, agua: 166.0, aditivos: 3.06 }
    );
    expect(conforme.ok).toBe(true);
    expect(conforme.data.conformeGlobal).toBe(true);
    expect(conforme.data.estadoGlobal).toBe("CONFORME");

    // Desvío en cemento de 356 sobre 350 (+1,71% > ±1,0%)
    const noConforme = verificarToleranciasPesajeCirsoc(
      { cemento: 350, arena: 780, grava: 1050, agua: 165 },
      { cemento: 356, arena: 785, grava: 1055, agua: 165 }
    );
    expect(noConforme.ok).toBe(true);
    expect(noConforme.data.conformeGlobal).toBe(false);
    expect(noConforme.data.estadoGlobal).toBe("NO CONFORME");
    expect(noConforme.data.noConformes.some((it) => it.key === "cemento")).toBe(true);
    expect(noConforme.warnings.length).toBeGreaterThan(0);
  });

  it("obtiene límites de lote Tabla 4.6 e interpola factor de ajuste sn Tabla 6.1 para n = 18", () => {
    const m1 = obtenerLimitesLoteCirsoc("MODO_1", "flexion");
    expect(m1.ok).toBe(true);
    expect(m1.data.volumenMaxM3).toBe(200);
    expect(m1.data.pastonesMax).toBe(100);
    expect(m1.data.superficieMaxM2).toBe(2000);
    expect(m1.data.plantasMax).toBe(2);

    const m2 = obtenerLimitesLoteCirsoc("MODO_2", "grandes_dimensiones", { volumenM3: 220 });
    expect(m2.ok).toBe(true);
    expect(m2.data.volumenMaxM3).toBe(200);
    expect(m2.data.cumpleLote).toBe(false);
    expect(m2.warnings.length).toBeGreaterThan(0);

    // n < 15 -> no aplicable
    const snLow = calcularFactorAjusteSnCirsoc(12, 3.0);
    expect(snLow.ok).toBe(true);
    expect(snLow.data.aplicable).toBe(false);
    expect(snLow.data.factorK).toBeNull();

    // n = 18 -> interpolación lineal entre (15, 1.16) y (20, 1.08): 1.16 + 0.6 * (-0.08) = 1.112
    const sn18 = calcularFactorAjusteSnCirsoc(18, 3.5);
    expect(sn18.ok).toBe(true);
    expect(sn18.data.aplicable).toBe(true);
    expect(sn18.data.factorK).toBeCloseTo(1.112, 4);
    expect(sn18.data.snAjustadoMpa).toBeCloseTo(3.892, 3);

    expect(calcularFactorAjusteSnCirsoc(25).data.factorK).toBeCloseTo(1.03, 4);
    expect(calcularFactorAjusteSnCirsoc(35).data.factorK).toBe(1.0);
  });

  it("evalúa testigos art. 6.3.3 (0,75 f'c individual / 0,85 f'c media) y madurez Nurse-Saul art. 6.4.3", () => {
    const okTest = evaluarTestigosLoteNoConformeCirsoc(30, [26.0, 27.0, 25.5]);
    expect(okTest.ok).toBe(true);
    expect(okTest.data.conforme).toBe(true);
    expect(okTest.data.limiteIndividual).toBe(22.5);
    expect(okTest.data.limiteMedia).toBe(25.5);
    expect(okTest.data.fcm).toBeCloseTo(26.17, 2);

    // Falla individual (< 22.5 MPa) aunque media > 25.5
    const failInd = evaluarTestigosLoteNoConformeCirsoc(30, [21.8, 28.0, 29.0]);
    expect(failInd.data.cumpleIndividual).toBe(false);
    expect(failInd.data.cumpleMedia).toBe(true);
    expect(failInd.data.conforme).toBe(false);

    // Falla media (< 25.5 MPa) aunque todos >= 22.5
    const failMed = evaluarTestigosLoteNoConformeCirsoc(30, [23.0, 24.0, 24.5]);
    expect(failMed.data.cumpleIndividual).toBe(true);
    expect(failMed.data.cumpleMedia).toBe(false);
    expect(failMed.data.conforme).toBe(false);

    // Madurez Nurse-Saul: (20+10)*24 + (15+10)*12 + (-12 -> 0)*6 = 720 + 300 = 1020 °C·h
    const mad = calcularMadurezCirsoc(
      [
        { tempC: 20, dt: 24 },
        { tempC: 15, dt: 12 },
        { tempC: -12, dt: 6 }
      ],
      "h"
    );
    expect(mad.ok).toBe(true);
    expect(mad.data.madurezCHora).toBe(1020);
    expect(mad.data.madurezCDia).toBeCloseTo(42.5, 2);
    expect(mad.warnings.length).toBeGreaterThan(0);
  });

  it("calcula plazos mínimos de curado (Tabla 4.9), desencofrado lateral (Tabla 7.1) y apuntalamiento (Tabla 7.2)", () => {
    expect(obtenerPlazoCuradoCirsoc({ edadDisenoDias: 7, tipoCemento: "ARI", categoriaResistencia: 50 }).data.plazoCuradoDias).toBe(3);
    expect(obtenerPlazoCuradoCirsoc({ edadDisenoDias: 28, tipoCemento: "CPC", categoriaResistencia: 40 }).data.plazoCuradoDias).toBe(5);
    expect(obtenerPlazoCuradoCirsoc({ edadDisenoDias: 28, tipoCemento: "CPN", categoriaResistencia: 30 }).data.plazoCuradoDias).toBe(8);
    expect(obtenerPlazoCuradoCirsoc({ edadDisenoDias: 28, tipoCemento: "CAH", categoriaResistencia: 40 }).data.plazoCuradoDias).toBe(8);

    expect(obtenerPlazoDesencofradoLateralCirsoc({ elemento: "tabiques_columnas_laterales", tempSuperficialC: 25 }).data.plazoHoras).toBe(9);
    expect(obtenerPlazoDesencofradoLateralCirsoc({ elemento: "tabiques_columnas_laterales", tempSuperficialC: 16 }).data.plazoHoras).toBe(12);
    expect(obtenerPlazoDesencofradoLateralCirsoc({ elemento: "tabiques_columnas_laterales", tempSuperficialC: 8 }).data.plazoHoras).toBe(18);
    expect(obtenerPlazoDesencofradoLateralCirsoc({ elemento: "tabiques_columnas_laterales", tempSuperficialC: 3 }).data.plazoHoras).toBe(30);
    expect(obtenerPlazoDesencofradoLateralCirsoc({ elemento: "casetonado_menor_75", tempSuperficialC: 16 }).data.plazoDias).toBe(3);
    expect(obtenerPlazoDesencofradoLateralCirsoc({ elemento: "casetonado_mayor_75", tempSuperficialC: 8 }).data.plazoDias).toBe(6);

    expect(obtenerPlazoApuntalamientoCirsoc({ elemento: "losas_1dir", luzM: 2.5, sobrecargaMayorPesoPropio: false }).data.plazoDias).toBe(4);
    expect(obtenerPlazoApuntalamientoCirsoc({ elemento: "losas_1dir", luzM: 4.5, sobrecargaMayorPesoPropio: true }).data.plazoDias).toBe(4);
    expect(obtenerPlazoApuntalamientoCirsoc({ elemento: "vigas", luzM: 5.0, sobrecargaMayorPesoPropio: false }).data.plazoDias).toBe(14);
    expect(obtenerPlazoApuntalamientoCirsoc({ elemento: "vigas", luzM: 7.5, sobrecargaMayorPesoPropio: false }).data.plazoDias).toBe(21);
  });

  it("calcula recubrimientos efectivos Tablas 8.3–8.5 (50/100 años) y Rnom por carbonatación (Tabla 2.7)", () => {
    const rec50 = obtenerRecubrimientoEfectivoCirsoc("in_situ_no_pretensado", "expuesto_suelo_intemperie", "vigas_columnas", 16, 50);
    const rec100 = obtenerRecubrimientoEfectivoCirsoc("in_situ_no_pretensado", "expuesto_suelo_intemperie", "vigas_columnas", 16, 100);
    expect(rec50.ok).toBe(true);
    expect(rec100.ok).toBe(true);
    expect(rec50.data.refEfectivoMm).toBe(40);
    expect(rec100.data.refEfectivoMm).toBe(50);

    // Regla mínima db > valor tabular (losa interior 15/20 mm con barra db=25 mm)
    const govDb = obtenerRecubrimientoEfectivoCirsoc("prefabricado", "interior_protegido", "losas_tabiques_nervaduras", 25, 50);
    expect(govDb.data.valorTablaMm).toBe(15);
    expect(govDb.data.refEfectivoMm).toBe(25);
    expect(govDb.data.gobernoDiametroDb).toBe(true);

    // Carbonatación prestacional: Ref = phi * Kn * t^0.5; Rnom = Ref + deltaR
    // A2, H-30 -> phi = 1.00; Kn = 2.8, t = 100 -> Ref = 1.00 * 2.8 * 10 = 28.0 mm; in_situ_control -> deltaR = 5 -> Rnom = 33.0 mm
    const carb = calcularRecubrimientoNominalCarbonatacion({
      kn: 2.8,
      vidaUtil: 100,
      claseExposicion: "A2",
      claseHormigon: "H-30",
      nivelControl: "in_situ_control"
    });
    expect(carb.ok).toBe(true);
    expect(carb.data.phi).toBe(1.0);
    expect(carb.data.refCarbonatacionMm).toBe(28.0);
    expect(carb.data.deltaRMm).toBe(5);
    expect(carb.data.rNomMm).toBe(33.0);

    // Prefabricado Δr = 0 y advertencia Kn > 5
    const carbHighKn = calcularRecubrimientoNominalCarbonatacion({
      kn: 5.5,
      vidaUtil: 50,
      claseExposicion: "A3",
      claseHormigon: "H-35",
      nivelControl: "prefabricado_control"
    });
    expect(carbHighKn.ok).toBe(true);
    expect(carbHighKn.data.phi).toBe(0.4);
    expect(carbHighKn.data.deltaRMm).toBe(0);
    expect(carbHighKn.warnings.some((w) => w.includes("2.2.13"))).toBe(true);
  });
});
