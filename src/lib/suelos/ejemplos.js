/**
 * Datasets de ejemplo oficiales (Lecciones 1 a 10) para verificación en tests
 * y para el botón "Cargar ejemplo del ensayo" en la interfaz.
 */

export const EJEMPLO_BASE_CTE = {
  favorableT1: {
    variabilidad: "baja",
    cimentacionHabitual: "directa",
    rellenoAntropicoEspesorM: 0,
    pendienteGrados: 3
  },
  desfavorableT3ExpansivoSalino: {
    suelosExpansivos: true,
    presenciaSalesSolubles: true,
    phSolucionSaturada: 6.1,
    pendienteGrados: 8
  }
};

export const EJEMPLO_FISICAS_L3 = {
  diametroCm: 5,
  alturaCm: 10,
  psG: 365.75,
  gammaSGcm3: 2.7
};

export const EJEMPLO_ATTERBERG_L4 = {
  metodoLL: "astm",
  puntosLL: [
    { golpes: 37, humedadPct: 15 },
    { golpes: 28, humedadPct: 22 },
    { golpes: 19, humedadPct: 26 },
    { golpes: 13, humedadPct: 33 }
  ],
  lpPct: 5.42,
  humedadNaturalPct: 8.0
};

export const EJEMPLO_ATTERBERG_L5 = {
  metodoLL: "lineal",
  puntosLL: [
    { golpes: 30, humedadPct: 30 },
    { golpes: 17, humedadPct: 45 }
  ],
  lpPct: 17.29,
  humedadNaturalPct: 24.0
};

export const EJEMPLO_GRANULOMETRIA_L6_PARAMETROS = {
  norma: "UNE",
  d10: 0.16,
  d30: 1.25,
  d60: 6.3,
  gravaTotalPct: 54.0,
  arenaTotalPct: 44.0,
  finosPct: 2.0
};

export const EJEMPLO_GRANULOMETRIA_L7_UNE = {
  norma: "UNE",
  tamices: [
    { tamiz: "40 mm", aberturaMm: 40, pasantePct: 100 },
    { tamiz: "25 mm", aberturaMm: 25, pasantePct: 78 },
    { tamiz: "20 mm", aberturaMm: 20, pasantePct: 60.24 },
    { tamiz: "12.5 mm", aberturaMm: 12.5, pasantePct: 45.0 },
    { tamiz: "6.3 mm", aberturaMm: 6.3, pasantePct: 31.35 },
    { tamiz: "2.0 mm", aberturaMm: 2.0, pasantePct: 20.0 },
    { tamiz: "0.40 mm", aberturaMm: 0.4, pasantePct: 10.4 },
    { tamiz: "0.08 mm", aberturaMm: 0.08, pasantePct: 3.0 }
  ]
};

export const EJEMPLO_RECONOCIMIENTO_C2_T1 = {
  grupoTerreno: "T1",
  tipoConstruccion: "C2",
  superficiePlantaM2: 450,
  nivelFreatico: false,
  terrenoExcavable: true,
  requiereSPT: true,
  requiereMuestrasInalteradas: true
};

export const EJEMPLO_SPT_L9 = [
  { profundidadM: 2.0, n0_15: 3, n15_30: 5, n30_45: 6 },
  { profundidadM: 5.0, n0_15: 10, n15_30: 13, n30_45: 16 },
  { profundidadM: 8.5, n0_15: 12, n15_30: 18, n30_45: 21 },
  { profundidadM: 12.5, n0_15: 20, n15_30: 45, n30_45: 51 }
];

export const EJEMPLO_PROCTOR_L10 = {
  opciones: {
    preset: "UNE_NORMAL",
    volumenMoldeCm3: 1000,
    golpesPorCapa: 26,
    capas: 3,
    gammaSGcm3: 2.65
  },
  puntos: [
    { pMoldeSueloAguaG: 6925, pMoldeG: 5230, humedadPct: 10.96 },
    { pMoldeSueloAguaG: 7060, pMoldeG: 5230, humedadPct: 12.5 },
    { pMoldeSueloAguaG: 7215, pMoldeG: 5230, humedadPct: 14.5 },
    { pMoldeSueloAguaG: 7205, pMoldeG: 5230, humedadPct: 16.5 },
    { pMoldeSueloAguaG: 7130, pMoldeG: 5230, humedadPct: 18.5 }
  ],
  controlObra: {
    gammaDMaxGcm3: 1.75,
    diametroCm: 6,
    alturaCm: 10,
    pNatG: 534.94,
    perdidaAguaG: 63,
    exigenciaPct: 95
  }
};
