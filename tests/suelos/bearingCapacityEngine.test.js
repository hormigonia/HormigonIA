import { describe, expect, it } from "vitest";
import {
  CIRSOC401_TIPOLOGIAS,
  IBC_1806_2_CLASSES,
  KN_PER_TON,
  KPA_PER_KGCM2,
  calcularFactoresTerzaghi,
  calcularPiloteDecourtQuaresma,
  calcularPiloteEstatico,
  calcularSptPortante,
  calcularTerzaghi,
  obtenerFsNormativoCirsoc401,
  obtenerPresionIbc1806
} from "../../src/lib/bearingCapacityEngine.js";

describe("bearingCapacityEngine (CIRSOC 401 Terzaghi / SPT + IBC 1806.2)", () => {
  it("calcula Terzaghi phi = 0° (corte no drenado) para zapata corrida, cuadrada y circular", () => {
    const f = calcularFactoresTerzaghi(0);
    expect(f).toEqual({ nc: 5.7, nq: 1.0, ngamma: 0.0 });

    const corrida = calcularTerzaghi({
      tipoZapata: "corrida",
      cKpa: 50,
      phiDeg: 0,
      gammaKnM3: 18,
      dfM: 1.5,
      bM: 2.0,
      fs: 3.0
    });
    expect(corrida.ok).toBe(true);
    // q_ult = 50 * 5.7 + 18 * 1.5 * 1.0 = 285 + 27 = 312 kPa; q_adm = 104 kPa
    expect(corrida.data.qUltKpa).toBeCloseTo(312, 4);
    expect(corrida.data.qAdmKpa).toBeCloseTo(104, 4);
    expect(corrida.data.qAdmKgCm2).toBeCloseTo(104 / KPA_PER_KGCM2, 4);

    const cuadrada = calcularTerzaghi({
      tipoZapata: "cuadrada",
      cKpa: 50,
      phiDeg: 0,
      gammaKnM3: 18,
      dfM: 1.5,
      bM: 2.0,
      fs: 3.0
    });
    expect(cuadrada.ok).toBe(true);
    // q_ult = 1.3 * 50 * 5.7 + 27 = 370.5 + 27 = 397.5 kPa
    expect(cuadrada.data.qUltKpa).toBeCloseTo(397.5, 4);
    expect(cuadrada.data.qAdmKpa).toBeCloseTo(132.5, 4);
  });

  it("calcula Terzaghi phi = 30° y diferencia factores de forma corrida vs cuadrada vs circular", () => {
    const resCorrida = calcularTerzaghi({
      tipoZapata: "corrida",
      cKpa: 10,
      phiDeg: 30,
      gammaKnM3: 18.5,
      dfM: 1.5,
      bM: 2.0,
      fs: 3.0
    });
    const resCuadrada = calcularTerzaghi({
      tipoZapata: "cuadrada",
      cKpa: 10,
      phiDeg: 30,
      gammaKnM3: 18.5,
      dfM: 1.5,
      bM: 2.0,
      fs: 3.0
    });
    const resCircular = calcularTerzaghi({
      tipoZapata: "circular",
      cKpa: 10,
      phiDeg: 30,
      gammaKnM3: 18.5,
      dfM: 1.5,
      bM: 2.0,
      fs: 3.0
    });

    expect(resCorrida.ok).toBe(true);
    expect(resCorrida.data.nq).toBeCloseTo(22.456, 2);
    expect(resCorrida.data.nc).toBeCloseTo(37.162, 2);
    expect(resCorrida.data.ngamma).toBeGreaterThan(18);
    expect(resCuadrada.data.qAdmKpa).toBeGreaterThan(resCircular.data.qAdmKpa);
    expect(resCorrida.data.qAdmKgCm2).toBeCloseTo(resCorrida.data.qAdmKpa / 98.0665, 5);
  });

  it("calcula correlación SPT en suelos granulares (B <= 1,22 m y B > 1,22 m) y cohesivos", () => {
    // Granular B <= 1.22 con tope Fd = 1.33
    const granSmall = calcularSptPortante({
      n60: 20,
      tipoSuelo: "granular",
      bM: 1.0,
      dfM: 1.5,
      fs: 3.0
    });
    expect(granSmall.ok).toBe(true);
    expect(granSmall.data.fd).toBe(1.33);
    expect(granSmall.data.qAdmKpa).toBeCloseTo(19.16 * 20 * 1.33, 3);

    // Granular B > 1.22
    const granWide = calcularSptPortante({
      n60: 20,
      tipoSuelo: "granular",
      bM: 2.0,
      dfM: 1.0,
      fs: 3.0
    });
    expect(granWide.ok).toBe(true);
    const expectedFd = 1 + 0.33 * (1.0 / 2.0);
    const expectedB = (3.28 * 2.0 + 1) / (3.28 * 2.0);
    expect(granWide.data.fd).toBeCloseTo(expectedFd, 5);
    expect(granWide.data.qAdmKpa).toBeCloseTo(11.98 * 20 * expectedB * expectedB * expectedFd, 3);

    // Cohesivo
    const coh = calcularSptPortante({
      n60: 12,
      tipoSuelo: "cohesivo",
      bM: 2.0,
      dfM: 1.5,
      fs: 3.0
    });
    expect(coh.ok).toBe(true);
    expect(coh.data.quKpa).toBeCloseTo(150, 4);
    expect(coh.data.cuKpa).toBeCloseTo(75, 4);
    expect(coh.data.qAdmKpa).toBeCloseTo((5.14 * 75) / 3.0, 4);
    expect(coh.data.notaTecnica).toContain("CIRSOC 401");
  });

  it("expone las 5 clases oficiales de IBC Table 1806.2 en psf, ksf y kPa", () => {
    expect(IBC_1806_2_CLASSES).toHaveLength(5);
    expect(obtenerPresionIbc1806("crystalline_bedrock").data).toMatchObject({ psf: 12000, ksf: 12.0, kpa: 574.6 });
    expect(obtenerPresionIbc1806("sedimentary_rock").data).toMatchObject({ psf: 4000, ksf: 4.0, kpa: 191.5 });
    expect(obtenerPresionIbc1806("sandy_gravel").data).toMatchObject({ psf: 3000, ksf: 3.0, kpa: 143.6 });
    expect(obtenerPresionIbc1806("sand_silty_clayey").data).toMatchObject({ psf: 2000, ksf: 2.0, kpa: 95.8 });
    expect(obtenerPresionIbc1806("clay_silt").data).toMatchObject({ psf: 1500, ksf: 1.5, kpa: 71.8 });
  });

  it("rechaza entradas inválidas o fuera de rango físico sin NaN", () => {
    expect(calcularTerzaghi({ cKpa: -1, phiDeg: 30, gammaKnM3: 18, dfM: 1, bM: 2, fs: 3 }).ok).toBe(false);
    expect(calcularTerzaghi({ cKpa: 10, phiDeg: 60, gammaKnM3: 18, dfM: 1, bM: 2, fs: 3 }).ok).toBe(false);
    expect(calcularSptPortante({ n60: Number.NaN, tipoSuelo: "granular", bM: 2, dfM: 1, fs: 3 }).ok).toBe(false);
    expect(obtenerPresionIbc1806("inexistente").ok).toBe(false);
  });

  it("soporta zapata rectangular (interpolación B/L), platea neta/bruta y correlación SPT específica para plateas", () => {
    expect(CIRSOC401_TIPOLOGIAS.filter((t) => t.familia === "superficial")).toHaveLength(5);
    expect(CIRSOC401_TIPOLOGIAS.filter((t) => t.familia === "profunda")).toHaveLength(4);

    const rect = calcularTerzaghi({
      tipoZapata: "rectangular",
      cKpa: 20,
      phiDeg: 0,
      gammaKnM3: 18,
      dfM: 1.5,
      bM: 2.0,
      lM: 4.0,
      fs: 3.0
    });
    expect(rect.ok).toBe(true);
    expect(rect.data.ratioBL).toBeCloseTo(0.5, 4);
    expect(rect.data.sc).toBeCloseTo(1.15, 4);
    expect(rect.data.sgamma).toBeCloseTo(0.45, 4);

    const platea = calcularTerzaghi({
      tipoZapata: "platea",
      cKpa: 20,
      phiDeg: 25,
      gammaKnM3: 18,
      dfM: 2.0,
      bM: 10.0,
      lM: 12.0,
      fs: 3.0
    });
    expect(platea.ok).toBe(true);
    expect(platea.data.qSobrecargaKpa).toBeCloseTo(36, 4);
    expect(platea.data.qAdmBrutaKpa).toBeCloseTo(platea.data.qAdmNetaKpa + 36, 4);

    const sptPlatea = calcularSptPortante({
      n60: 20,
      tipoSuelo: "granular",
      tipoZapata: "platea",
      bM: 10.0,
      dfM: 1.5,
      gammaKnM3: 18,
      fs: 3.0
    });
    expect(sptPlatea.ok).toBe(true);
    expect(sptPlatea.data.qAdmNetaKpa).toBeCloseTo(8.0 * 20 * sptPlatea.data.fd, 3);
    expect(sptPlatea.data.qAdmPlatea50mmKpa).toBeCloseTo(16.0 * 20 * sptPlatea.data.fd, 3);
    expect(sptPlatea.data.qAdmBrutaKpa).toBeCloseTo(sptPlatea.data.qAdmNetaKpa + 27, 3);
  });

  it("calcula fundaciones profundas estáticas (punta + fuste, FS 3,0 / 2,0) y Décourt-Quaresma (FSp=4,0, FSf=1,3)", () => {
    expect(obtenerFsNormativoCirsoc401("corrida").fsEstatico).toBe(3.0);
    expect(obtenerFsNormativoCirsoc401("pilote_perforado", { ensayoCarga: false }).fsEstatico).toBe(3.0);
    expect(obtenerFsNormativoCirsoc401("pilote_perforado", { ensayoCarga: true }).fsEstatico).toBe(2.0);
    expect(obtenerFsNormativoCirsoc401("pilote_hincado")).toMatchObject({
      fsPuntaDq: 4.0,
      fsFusteDq: 1.3
    });

    const perf = calcularPiloteEstatico({
      tipologia: "pilote_perforado",
      diametroM: 0.6,
      longitudM: 10.0,
      cKpa: 30,
      phiDeg: 28,
      gammaKnM3: 18.5,
      ensayoCarga: false
    });
    const perfEnsayo = calcularPiloteEstatico({
      tipologia: "pilote_perforado",
      diametroM: 0.6,
      longitudM: 10.0,
      cKpa: 30,
      phiDeg: 28,
      gammaKnM3: 18.5,
      ensayoCarga: true
    });
    const hinc = calcularPiloteEstatico({
      tipologia: "pilote_hincado",
      diametroM: 0.6,
      longitudM: 10.0,
      cKpa: 30,
      phiDeg: 28,
      gammaKnM3: 18.5,
      ensayoCarga: false
    });

    expect(perf.ok).toBe(true);
    expect(perf.data.qAdmKn).toBeCloseTo((perf.data.qpKn + perf.data.qsKn) / 3.0, 4);
    expect(perf.data.qAdmT).toBeCloseTo(perf.data.qAdmKn / KN_PER_TON, 4);
    expect(perfEnsayo.data.qAdmKn).toBeCloseTo(perf.data.qUltKn / 2.0, 4);
    expect(hinc.data.qUltKn).toBeGreaterThan(perf.data.qUltKn);

    const dqPerf = calcularPiloteDecourtQuaresma({
      tipologia: "pilote_perforado",
      diametroM: 0.6,
      longitudM: 10.0,
      nSptPunta: 25,
      nSptFuste: 12,
      tipoSuelo: "arena"
    });
    const dqHinc = calcularPiloteDecourtQuaresma({
      tipologia: "pilote_hincado",
      diametroM: 0.6,
      longitudM: 10.0,
      nSptPunta: 25,
      nSptFuste: 12,
      tipoSuelo: "arena"
    });

    expect(dqPerf.ok).toBe(true);
    expect(dqPerf.data.alpha).toBe(0.5);
    expect(dqPerf.data.beta).toBe(0.5);
    expect(dqPerf.data.fsPunta).toBe(4.0);
    expect(dqPerf.data.fsFuste).toBe(1.3);
    expect(dqPerf.data.qAdmKn).toBeCloseTo(dqPerf.data.qpKn / 4.0 + dqPerf.data.qsKn / 1.3, 4);
    expect(dqHinc.data.alpha).toBe(1.0);
    expect(dqHinc.data.beta).toBe(1.0);
    expect(dqHinc.data.qAdmKn).toBeGreaterThan(dqPerf.data.qAdmKn);
  });
});
