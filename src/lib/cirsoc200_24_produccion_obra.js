/**
 * Motor puro de Producción, Control en Obra, Curado, Desencofrado y Vida Útil
 * Reglamento CIRSOC 200-24 (Cap. 2, 4, 6, 7 y 8) — República Argentina.
 * Cero DOM, cero dependencias externas y validación estricta de números finitos.
 */

export const CIRSOC_TOLERANCIAS_PESAJE_4_7 = {
  cemento: { key: "cemento", label: "Cemento", tolPct: 1.0 },
  adiciones: { key: "adiciones", label: "Adiciones minerales", tolPct: 1.0 },
  agregadoFino: { key: "agregadoFino", label: "Agregado fino", tolPct: 2.0 },
  agregadoGrueso: { key: "agregadoGrueso", label: "Agregado grueso", tolPct: 2.0 },
  agregadoGrueso2: { key: "agregadoGrueso2", label: "Agregado grueso 2", tolPct: 2.0 },
  agua: { key: "agua", label: "Agua de mezclado (incl. hielo)", tolPct: 1.0 },
  aditivos: { key: "aditivos", label: "Aditivos químicos, pigmentos y fibras", tolPct: 3.0 }
};

export const CIRSOC_LIMITES_LOTE_4_6 = {
  MODO_1: {
    comprimidos: {
      label: "Elementos comprimidos (columnas, tabiques)",
      volumenMaxM3: 200,
      pastonesMax: 100,
      plazoMax: "2 semanas",
      plazoDias: 14,
      superficieMaxM2: 1000,
      plantasMax: 2
    },
    flexion: {
      label: "Elementos solicitados por flexión (vigas, losas)",
      volumenMaxM3: 200,
      pastonesMax: 100,
      plazoMax: "2 semanas",
      plazoDias: 14,
      superficieMaxM2: 2000,
      plantasMax: 2
    },
    grandes_dimensiones: {
      label: "Elementos de grandes dimensiones",
      volumenMaxM3: 400,
      pastonesMax: 200,
      plazoMax: "2 semanas",
      plazoDias: 14,
      superficieMaxM2: null,
      plantasMax: null
    }
  },
  MODO_2: {
    comprimidos: {
      label: "Elementos comprimidos (columnas, tabiques)",
      volumenMaxM3: 100,
      pastonesMax: 50,
      plazoMax: "1 día",
      plazoDias: 1,
      superficieMaxM2: 500,
      plantasMax: 1
    },
    flexion: {
      label: "Elementos solicitados por flexión (vigas, losas)",
      volumenMaxM3: 100,
      pastonesMax: 50,
      plazoMax: "1 día",
      plazoDias: 1,
      superficieMaxM2: 1000,
      plantasMax: 1
    },
    grandes_dimensiones: {
      label: "Elementos de grandes dimensiones",
      volumenMaxM3: 200,
      pastonesMax: 100,
      plazoMax: "1 día",
      plazoDias: 1,
      superficieMaxM2: null,
      plantasMax: null
    }
  }
};

export const CIRSOC_PHI_CARBONATACION_2_7 = {
  A2: {
    label: "Exterior A2 (protegido de la lluvia)",
    menor_H25: 1.5,
    H25_H30: 1.0,
    mayor_H30: 0.8
  },
  A3: {
    label: "Exterior A3 (no protegido de la lluvia)",
    menor_H25: 0.75,
    H25_H30: 0.5,
    mayor_H30: 0.4
  },
  A1: {
    label: "A1 (sumergido o enterrado saturado)",
    menor_H25: 0.45,
    H25_H30: 0.4,
    mayor_H30: 0.3
  }
};

const PUNTOS_SN_TABLA_6_1 = [
  [15, 1.16],
  [20, 1.08],
  [25, 1.03],
  [30, 1.0]
];

function isFiniteNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function fmt(val, dec = 2) {
  return Number(val).toFixed(dec).replace(".", ",");
}

function normalizePesajeMap(raw = {}) {
  const aliases = {
    cemento: "cemento",
    cement: "cemento",
    adiciones: "adiciones",
    adicion: "adiciones",
    agregadoFino: "agregadoFino",
    arena: "agregadoFino",
    agregadoGrueso: "agregadoGrueso",
    grava: "agregadoGrueso",
    agregadoGrueso2: "agregadoGrueso2",
    gravilla: "agregadoGrueso2",
    grava2: "agregadoGrueso2",
    agua: "agua",
    hielo: "agua",
    aditivos: "aditivos",
    aditivo: "aditivos"
  };

  const out = {};
  for (const [k, v] of Object.entries(raw || {})) {
    const canonical = aliases[k];
    if (!canonical) continue;
    if (v === undefined || v === null || v === "") continue;
    out[canonical] = v;
  }
  return out;
}

/**
 * Verificación de tolerancias de pesaje por pastón (CIRSOC 200-24 Tabla 4.7).
 */
export function verificarToleranciasPesajeCirsoc(nominales = {}, medidos = {}) {
  const errors = [];
  const warnings = [];

  const nom = normalizePesajeMap(nominales);
  const med = normalizePesajeMap(medidos);

  const keysToEval = Object.keys(CIRSOC_TOLERANCIAS_PESAJE_4_7).filter(
    (k) => nom[k] !== undefined || med[k] !== undefined
  );

  if (keysToEval.length === 0) {
    return {
      ok: false,
      errors: ["Ingresá al menos un material con masa nominal mayor a 0 para verificar tolerancias de pesaje."],
      warnings
    };
  }

  for (const k of keysToEval) {
    const meta = CIRSOC_TOLERANCIAS_PESAJE_4_7[k];
    const nVal = nom[k] ?? 0;
    const mVal = med[k] ?? 0;
    if (!isFiniteNum(nVal) || nVal < 0) {
      errors.push(`${meta.label}: la masa nominal debe ser un número mayor o igual a 0.`);
    }
    if (!isFiniteNum(mVal) || mVal < 0) {
      errors.push(`${meta.label}: la masa medida debe ser un número mayor o igual a 0.`);
    }
  }

  const hasPositiveNominal = keysToEval.some((k) => isFiniteNum(nom[k]) && nom[k] > 0);
  if (errors.length === 0 && !hasPositiveNominal) {
    errors.push("Al menos un material debe tener masa nominal mayor a 0.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const items = [];
  for (const k of keysToEval) {
    const meta = CIRSOC_TOLERANCIAS_PESAJE_4_7[k];
    const nominal = nom[k] ?? 0;
    const medido = med[k] ?? 0;
    if (nominal === 0 && medido === 0) continue;

    if (nominal === 0 && medido > 0) {
      items.push({
        key: k,
        material: meta.label,
        nominal,
        medido,
        toleranciaPct: meta.tolPct,
        desvioAbs: medido,
        desvioPct: null,
        conforme: false,
        estado: "NO CONFORME"
      });
      warnings.push(
        `${meta.label}: se pesaron ${fmt(medido, 2)} con nominal 0 (fuera de dosificación — NO CONFORME).`
      );
      continue;
    }

    const desvioAbs = medido - nominal;
    const desvioPct = (desvioAbs / nominal) * 100;
    const conforme = Math.abs(desvioPct) <= meta.tolPct + 1e-9;
    const estado = conforme ? "CONFORME" : "NO CONFORME";

    items.push({
      key: k,
      material: meta.label,
      nominal,
      medido,
      toleranciaPct: meta.tolPct,
      desvioAbs,
      desvioPct,
      conforme,
      estado
    });

    if (!conforme) {
      warnings.push(
        `${meta.label}: desvío de ${desvioPct >= 0 ? "+" : ""}${fmt(desvioPct, 2)}% supera tolerancia Tabla 4.7 (±${fmt(meta.tolPct, 1)}%).`
      );
    }
  }

  if (items.length === 0) {
    return {
      ok: false,
      errors: ["No hay materiales con cantidades mayores a 0 para verificar."],
      warnings
    };
  }

  const noConformes = items.filter((it) => !it.conforme);
  const conformeGlobal = noConformes.length === 0;

  return {
    ok: true,
    data: {
      items,
      conformeGlobal,
      estadoGlobal: conformeGlobal ? "CONFORME" : "NO CONFORME",
      noConformes
    },
    errors: [],
    warnings
  };
}

/**
 * Límites máximos de lote por modo de control y tipo de elemento (CIRSOC 200-24 Tabla 4.6).
 */
export function obtenerLimitesLoteCirsoc(modo = "MODO_1", tipoElemento = "comprimidos", datosLote = null) {
  const warnings = [];
  const rawModo = String(modo || "MODO_1").trim().toUpperCase();
  const modoNorm = rawModo === "2" || rawModo === "MODO_2" ? "MODO_2" : rawModo === "1" || rawModo === "MODO_1" ? "MODO_1" : null;
  if (!modoNorm) {
    return { ok: false, errors: [`Modo de control inválido (${modo}). Usar MODO_1 o MODO_2.`], warnings };
  }

  const tablaModo = CIRSOC_LIMITES_LOTE_4_6[modoNorm];
  const elemNorm = String(tipoElemento || "comprimidos").trim().toLowerCase();
  const limites = tablaModo[elemNorm];
  if (!limites) {
    return {
      ok: false,
      errors: [`Tipo de elemento inválido (${tipoElemento}). Usar comprimidos, flexion o grandes_dimensiones.`],
      warnings
    };
  }

  const excesos = [];
  if (datosLote && typeof datosLote === "object") {
    const checks = [
      ["volumenM3", limites.volumenMaxM3, "Volumen del lote", "m³"],
      ["pastones", limites.pastonesMax, "Cantidad de pastones", "pastones"],
      ["dias", limites.plazoDias, "Tiempo de hormigonado", "días"],
      ["superficieM2", limites.superficieMaxM2, "Superficie en planta", "m²"],
      ["plantas", limites.plantasMax, "Cantidad de plantas", "plantas"]
    ];
    for (const [field, maxVal, label, unit] of checks) {
      const val = datosLote[field];
      if (val === undefined || val === null || val === "") continue;
      if (!isFiniteNum(val) || val < 0) {
        return { ok: false, errors: [`${label} debe ser mayor o igual a 0.`], warnings };
      }
      if (maxVal !== null && val > maxVal + 1e-9) {
        const msg = `${label} (${fmt(val, 1)} ${unit}) excede el máximo de Tabla 4.6 (${fmt(maxVal, 0)} ${unit}).`;
        excesos.push(msg);
        warnings.push(msg);
      }
    }
  }

  return {
    ok: true,
    data: {
      modo: modoNorm,
      tipoElemento: elemNorm,
      ...limites,
      cumpleLote: excesos.length === 0,
      excesos
    },
    errors: [],
    warnings
  };
}

/**
 * Factor de corrección k del desvío estándar muestral sn (CIRSOC 200-24 Tabla 6.1).
 */
export function calcularFactorAjusteSnCirsoc(nEnsayos, snMpa = null) {
  const errors = [];
  const warnings = [];

  if (!isFiniteNum(nEnsayos) || nEnsayos < 0 || !Number.isInteger(nEnsayos)) {
    errors.push("La cantidad de ensayos (n) debe ser un número entero mayor o igual a 0.");
  }
  if (snMpa !== null && snMpa !== undefined && (!isFiniteNum(snMpa) || snMpa <= 0)) {
    errors.push("El desvío estándar muestral sn debe ser mayor a 0 MPa.");
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  if (nEnsayos < 15) {
    const motivo = "n < 15 ensayos: factor Tabla 6.1 no aplicable (adoptar f'cr según Tabla 6.2).";
    warnings.push(motivo);
    return {
      ok: true,
      data: {
        nEnsayos,
        aplicable: false,
        factorK: null,
        snMpa: snMpa ?? null,
        snAjustadoMpa: null,
        motivo
      },
      errors: [],
      warnings
    };
  }

  let factorK = 1.0;
  if (nEnsayos < 30) {
    for (let i = 0; i < PUNTOS_SN_TABLA_6_1.length - 1; i++) {
      const [n1, k1] = PUNTOS_SN_TABLA_6_1[i];
      const [n2, k2] = PUNTOS_SN_TABLA_6_1[i + 1];
      if (nEnsayos >= n1 && nEnsayos <= n2) {
        factorK = k1 + ((nEnsayos - n1) / (n2 - n1)) * (k2 - k1);
        break;
      }
    }
  }

  const factorRounded = Number(factorK.toFixed(4));
  const snAjustadoMpa = snMpa !== null && snMpa !== undefined ? Number((snMpa * factorK).toFixed(3)) : null;

  return {
    ok: true,
    data: {
      nEnsayos,
      aplicable: true,
      factorK: factorRounded,
      snMpa: snMpa ?? null,
      snAjustadoMpa,
      motivo: nEnsayos >= 30 ? "n ≥ 30 ensayos: factor unitario (k = 1,00)." : "Factor interpolado linealmente de Tabla 6.1."
    },
    errors: [],
    warnings
  };
}

/**
 * Verificación de testigos calados ante lote no conforme (CIRSOC 200-24 art. 6.3.3).
 */
export function evaluarTestigosLoteNoConformeCirsoc(fc, resistenciasTestigos) {
  const errors = [];
  const warnings = [];

  if (!isFiniteNum(fc) || fc <= 0 || fc > 150) {
    errors.push("La resistencia especificada f'c debe ser mayor a 0 y hasta 150 MPa.");
  }
  if (!Array.isArray(resistenciasTestigos) || resistenciasTestigos.length === 0) {
    errors.push("Debe ingresar al menos un valor de resistencia de testigo calado (MPa).");
  } else {
    resistenciasTestigos.forEach((r, idx) => {
      if (!isFiniteNum(r) || r <= 0 || r > 180) {
        errors.push(`Testigo #${idx + 1}: la resistencia debe ser mayor a 0 y hasta 180 MPa.`);
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  if (resistenciasTestigos.length < 3) {
    warnings.push("Art. 6.3.3 recomienda extraer un mínimo de 3 testigos por sector dudoso.");
  }

  const limiteIndividual = 0.75 * fc;
  const limiteMedia = 0.85 * fc;
  const suma = resistenciasTestigos.reduce((acc, v) => acc + v, 0);
  const fcm = suma / resistenciasTestigos.length;
  const fcMin = Math.min(...resistenciasTestigos);

  const detalle = resistenciasTestigos.map((r, idx) => {
    const ratio = r / fc;
    const cumple = r >= limiteIndividual - 1e-9;
    return {
      index: idx + 1,
      resistenciaMpa: Number(r.toFixed(2)),
      ratioFc: Number(ratio.toFixed(3)),
      cumpleIndividual: cumple
    };
  });

  const cumpleIndividual = detalle.every((d) => d.cumpleIndividual);
  const cumpleMedia = fcm >= limiteMedia - 1e-9;
  const conforme = cumpleIndividual && cumpleMedia;

  if (!cumpleIndividual) {
    warnings.push(
      `Testigo individual mínimo (${fmt(fcMin, 2)} MPa) por debajo de 0,75·f'c (${fmt(limiteIndividual, 2)} MPa).`
    );
  }
  if (!cumpleMedia) {
    warnings.push(
      `Media de testigos (${fmt(fcm, 2)} MPa) por debajo de 0,85·f'c (${fmt(limiteMedia, 2)} MPa).`
    );
  }

  return {
    ok: true,
    data: {
      fc,
      cantidad: resistenciasTestigos.length,
      fcm: Number(fcm.toFixed(2)),
      fcMin: Number(fcMin.toFixed(2)),
      limiteIndividual: Number(limiteIndividual.toFixed(2)),
      limiteMedia: Number(limiteMedia.toFixed(2)),
      cumpleIndividual,
      cumpleMedia,
      conforme,
      estado: conforme ? "CONFORME" : "NO CONFORME",
      detalle
    },
    errors: [],
    warnings
  };
}

/**
 * Función de madurez Nurse-Saul M = sum((T + 10) * dt) (CIRSOC 200-24 art. 6.4.3).
 */
export function calcularMadurezCirsoc(registros, unidadTiempo = "h") {
  const errors = [];
  const warnings = [];

  if (!Array.isArray(registros) || registros.length === 0) {
    return {
      ok: false,
      errors: ["Debe ingresar al menos un intervalo de temperatura y tiempo para calcular madurez."],
      warnings
    };
  }

  const unitNorm = String(unidadTiempo || "h").toLowerCase().startsWith("d") ? "d" : "h";
  let madurezAcumulada = 0;
  let tiempoTotal = 0;
  let congeladoDetectado = false;
  const tramos = [];

  registros.forEach((reg, idx) => {
    const tempC = reg?.tempC ?? reg?.T;
    const dt = reg?.dt ?? reg?.deltaT;
    if (!isFiniteNum(tempC) || tempC < -40 || tempC > 100) {
      errors.push(`Tramo #${idx + 1}: la temperatura debe estar entre -40 °C y 100 °C.`);
      return;
    }
    if (!isFiniteNum(dt) || dt <= 0 || dt > 10000) {
      errors.push(`Tramo #${idx + 1}: el intervalo de tiempo Δt debe ser mayor a 0.`);
      return;
    }

    if (tempC <= -10) {
      congeladoDetectado = true;
    }
    const factorT = Math.max(0, tempC + 10);
    const aporte = factorT * dt;
    madurezAcumulada += aporte;
    tiempoTotal += dt;
    tramos.push({
      index: idx + 1,
      tempC,
      dt,
      tempEfectiva: factorT,
      aporte: Number(aporte.toFixed(2))
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  if (congeladoDetectado) {
    warnings.push("Se detectaron tramos con T ≤ -10 °C: el datum Nurse-Saul asume aporte nulo (hidratación detenida).");
  }

  const madurezCHora = unitNorm === "h" ? madurezAcumulada : madurezAcumulada * 24;
  const madurezCDia = unitNorm === "d" ? madurezAcumulada : madurezAcumulada / 24;

  return {
    ok: true,
    data: {
      datumC: -10,
      unidad: unitNorm === "d" ? "°C·día" : "°C·h",
      unidadTiempo: unitNorm,
      tiempoTotal: Number(tiempoTotal.toFixed(2)),
      madurezPrincipal: Number(madurezAcumulada.toFixed(2)),
      madurezCHora: Number(madurezCHora.toFixed(2)),
      madurezCDia: Number(madurezCDia.toFixed(2)),
      tramos
    },
    errors: [],
    warnings
  };
}

/**
 * Plazos mínimos de curado húmedo continuo (CIRSOC 200-24 Tabla 4.9).
 */
export function obtenerPlazoCuradoCirsoc({
  edadDisenoDias = 28,
  tipoCemento = "CPN",
  categoriaResistencia = 40
} = {}) {
  const warnings = [];
  const edad = Number(edadDisenoDias);
  const cat = Number(categoriaResistencia);
  const cem = String(tipoCemento || "CPN").trim().toUpperCase();

  if (edad !== 7 && edad !== 28) {
    return { ok: false, errors: ["La edad de diseño según Tabla 4.9 debe ser 7 o 28 días."], warnings };
  }
  if (![30, 40, 50].includes(cat)) {
    return { ok: false, errors: ["La categoría de resistencia del cemento debe ser 30, 40 o 50."], warnings };
  }

  if (edad === 7) {
    if (cem !== "ARI" || cat !== 50) {
      return {
        ok: false,
        errors: ["En Tabla 4.9, la edad de diseño de 7 días aplica exclusivamente a cemento ARI categoría 50."],
        warnings
      };
    }
    return {
      ok: true,
      data: {
        edadDisenoDias: 7,
        tipoCemento: "ARI",
        categoriaResistencia: 50,
        plazoCuradoDias: 3,
        referencia: "CIRSOC 200-24 Tabla 4.9 (ARI cat. 50 a 7 días)"
      },
      errors: [],
      warnings
    };
  }

  const familiaEstandar = ["CPN", "CPF", "CPC", "CPE", "CPP", "CPN_CPF_CPC_CPE_CPP"];
  if (familiaEstandar.includes(cem)) {
    const dias = cat >= 40 ? 5 : 8;
    return {
      ok: true,
      data: {
        edadDisenoDias: 28,
        tipoCemento: cem,
        categoriaResistencia: cat,
        plazoCuradoDias: dias,
        referencia: `CIRSOC 200-24 Tabla 4.9 (${cem} cat. ${cat} a 28 días)`
      },
      errors: [],
      warnings
    };
  }

  if (cem === "CAH") {
    return {
      ok: true,
      data: {
        edadDisenoDias: 28,
        tipoCemento: "CAH",
        categoriaResistencia: cat,
        plazoCuradoDias: 8,
        referencia: `CIRSOC 200-24 Tabla 4.9 (CAH cat. ${cat} a 28 días)`
      },
      errors: [],
      warnings
    };
  }

  return {
    ok: false,
    errors: [`Tipo de cemento no contemplado en Tabla 4.9 (${tipoCemento}).`],
    warnings
  };
}

/**
 * Plazos mínimos orientativos para remoción de encofrados laterales con CPN (Tabla 7.1).
 */
export function obtenerPlazoDesencofradoLateralCirsoc({
  elemento = "tabiques_columnas_laterales",
  tempSuperficialC = 16
} = {}) {
  const warnings = [];
  if (!isFiniteNum(tempSuperficialC) || tempSuperficialC < -20 || tempSuperficialC > 65) {
    return {
      ok: false,
      errors: ["La temperatura superficial del hormigón debe estar entre -20 °C y 65 °C."],
      warnings
    };
  }

  const tabla71 = {
    tabiques_columnas_laterales: {
      label: "Tabiques, columnas y laterales de vigas o viguetas",
      horas: [9, 12, 18, 30]
    },
    casetonado_menor_75: {
      label: "Encofrados interiores de casetonados (ancho ≤ 75 cm)",
      horas: [48, 72, 120, 192]
    },
    casetonado_mayor_75: {
      label: "Encofrados interiores de casetonados (ancho > 75 cm)",
      horas: [72, 96, 144, 240]
    }
  };

  const elemKey = String(elemento || "tabiques_columnas_laterales").trim();
  const cfg = tabla71[elemKey];
  if (!cfg) {
    return {
      ok: false,
      errors: [`Elemento inválido para Tabla 7.1 (${elemento}).`],
      warnings
    };
  }

  let idx = 3;
  let escalonLabel = "2 °C";
  if (tempSuperficialC >= 24) {
    idx = 0;
    escalonLabel = "≥ 24 °C";
  } else if (tempSuperficialC >= 16) {
    idx = 1;
    escalonLabel = "16 °C";
  } else if (tempSuperficialC >= 8) {
    idx = 2;
    escalonLabel = "8 °C";
  } else if (tempSuperficialC >= 2) {
    idx = 3;
    escalonLabel = "2 °C";
  } else {
    idx = 3;
    escalonLabel = "< 2 °C (piso Tabla 7.1)";
    warnings.push(
      "Temperatura superficial < 2 °C: los días de helada no computan; verificar madurez o probetas curadas en obra antes de desencofrar."
    );
  }

  const plazoHoras = cfg.horas[idx];
  const plazoDias = Number((plazoHoras / 24).toFixed(2));

  return {
    ok: true,
    data: {
      elemento: elemKey,
      elementoLabel: cfg.label,
      tempSuperficialC,
      escalonTabla: escalonLabel,
      plazoHoras,
      plazoDias,
      etiquetaPlazo: plazoHoras >= 48 ? `${plazoDias} días (${plazoHoras} h)` : `${plazoHoras} h`
    },
    errors: [],
    warnings
  };
}

/**
 * Plazos mínimos orientativos para remoción de apuntalamientos con CPN (Tabla 7.2).
 */
export function obtenerPlazoApuntalamientoCirsoc({
  elemento = "losas_1dir",
  luzM = 4.5,
  sobrecargaMayorPesoPropio = false
} = {}) {
  const warnings = [];
  if (!isFiniteNum(luzM) || luzM <= 0 || luzM > 60) {
    return { ok: false, errors: ["La luz libre del elemento debe ser mayor a 0 y hasta 60 m."], warnings };
  }

  const elemNorm = String(elemento || "losas_1dir").trim().toLowerCase();
  const tabla72 = {
    losas_1dir: {
      label: "Losas en una dirección",
      menor_3: [4, 3],
      entre_3_6: [7, 4],
      mayor_6: [10, 7]
    },
    vigas: {
      label: "Vigas y nervios",
      menor_3: [7, 4],
      entre_3_6: [14, 7],
      mayor_6: [21, 14]
    }
  };

  const cfg = tabla72[elemNorm];
  if (!cfg) {
    return { ok: false, errors: [`Tipo de elemento inválido para Tabla 7.2 (${elemento}). Usar losas_1dir o vigas.`], warnings };
  }

  let tramoLuz = "entre_3_6";
  let tramoLabel = "3 m a 6 m";
  if (luzM < 3.0) {
    tramoLuz = "menor_3";
    tramoLabel = "< 3 m";
  } else if (luzM > 6.0) {
    tramoLuz = "mayor_6";
    tramoLabel = "> 6 m";
  }

  const scMayor = Boolean(sobrecargaMayorPesoPropio);
  const plazoDias = cfg[tramoLuz][scMayor ? 1 : 0];

  return {
    ok: true,
    data: {
      elemento: elemNorm,
      elementoLabel: cfg.label,
      luzM,
      tramoLuz,
      tramoLabel,
      sobrecargaMayorPesoPropio: scMayor,
      plazoDias,
      notaResistencia: "Plazos orientativos para CPN sin retardadores ni días < 5 °C; priorizar ensayo de probetas curadas en obra."
    },
    errors: [],
    warnings
  };
}

/**
 * Recubrimientos efectivos mínimos Ref (mm) según Tablas 8.3, 8.4 y 8.5 (vida útil 50 o 100 años).
 */
export function obtenerRecubrimientoEfectivoCirsoc(
  tipoEstructura = "in_situ_no_pretensado",
  condicion = "expuesto_suelo_intemperie",
  elemento = "vigas_columnas",
  db = 16,
  vidaUtil = 50
) {
  let opts = { tipoEstructura, condicion, elemento, db, vidaUtil };
  if (tipoEstructura && typeof tipoEstructura === "object") {
    opts = {
      tipoEstructura: tipoEstructura.tipoEstructura ?? "in_situ_no_pretensado",
      condicion: tipoEstructura.condicion ?? "expuesto_suelo_intemperie",
      elemento: tipoEstructura.elemento ?? "vigas_columnas",
      db: tipoEstructura.db ?? 16,
      vidaUtil: tipoEstructura.vidaUtil ?? 50
    };
  }

  const warnings = [];
  const vu = Number(opts.vidaUtil);
  const diam = Number(opts.db);
  if (vu !== 50 && vu !== 100) {
    return { ok: false, errors: ["La vida útil de diseño para Tablas 8.3–8.5 debe ser 50 o 100 años."], warnings };
  }
  if (!isFiniteNum(diam) || diam <= 0 || diam > 60) {
    return { ok: false, errors: ["El diámetro de barra db debe ser mayor a 0 y hasta 60 mm."], warnings };
  }

  const tipo = String(opts.tipoEstructura || "in_situ_no_pretensado").trim();
  const cond = String(opts.condicion || "expuesto_suelo_intemperie").trim();
  const elem = String(opts.elemento || "vigas_columnas").trim();
  const vuKey = vu === 100 ? 100 : 50;

  let tablaRef = "";
  let valorTablaMm = null;

  if (tipo === "in_situ_no_pretensado") {
    tablaRef = "Tabla 8.3 (In situ no pretensado)";
    if (cond === "contra_suelo") {
      valorTablaMm = vuKey === 100 ? 85 : 75;
    } else if (cond === "expuesto_suelo_intemperie") {
      if (diam <= 16) valorTablaMm = vuKey === 100 ? 50 : 40;
      else valorTablaMm = vuKey === 100 ? 60 : 50;
    } else if (cond === "interior_protegido") {
      if (elem === "losas_tabiques_nervaduras") {
        valorTablaMm = diam <= 32 ? (vuKey === 100 ? 25 : 20) : (vuKey === 100 ? 45 : 40);
      } else if (elem === "cascaras_laminas") {
        valorTablaMm = diam <= 16 ? (vuKey === 100 ? 20 : 15) : (vuKey === 100 ? 25 : 20);
      } else {
        valorTablaMm = vuKey === 100 ? 45 : 40;
      }
    }
  } else if (tipo === "in_situ_pretensado") {
    tablaRef = "Tabla 8.4 (In situ pretensado)";
    if (cond === "contra_suelo") {
      valorTablaMm = vuKey === 100 ? 85 : 75;
    } else if (cond === "expuesto_suelo_intemperie") {
      valorTablaMm = elem === "losas_tabiques_nervaduras" ? (vuKey === 100 ? 40 : 30) : (vuKey === 100 ? 50 : 40);
    } else if (cond === "interior_protegido") {
      if (elem === "losas_tabiques_nervaduras") valorTablaMm = vuKey === 100 ? 25 : 20;
      else if (elem === "cascaras_laminas") valorTablaMm = vuKey === 100 ? 20 : 15;
      else valorTablaMm = vuKey === 100 ? 45 : 40;
    }
  } else if (tipo === "prefabricado") {
    tablaRef = "Tabla 8.5 (Prefabricado)";
    if (cond === "contra_suelo") {
      valorTablaMm = vuKey === 100 ? 60 : 50;
    } else if (cond === "expuesto_suelo_intemperie") {
      if (elem === "losas_tabiques_nervaduras" || elem === "tabiques_paneles") {
        valorTablaMm = diam <= 32 ? (vuKey === 100 ? 20 : 15) : (vuKey === 100 ? 25 : 20);
      } else {
        if (diam <= 16) valorTablaMm = vuKey === 100 ? 40 : 30;
        else if (diam <= 32) valorTablaMm = vuKey === 100 ? 50 : 40;
        else valorTablaMm = vuKey === 100 ? 60 : 50;
      }
    } else if (cond === "interior_protegido") {
      if (elem === "losas_tabiques_nervaduras" || elem === "tabiques_paneles" || elem === "cascaras_laminas") {
        valorTablaMm = vuKey === 100 ? 20 : 15;
      } else {
        valorTablaMm = vuKey === 100 ? 25 : 20;
      }
    }
  }

  if (valorTablaMm === null) {
    return {
      ok: false,
      errors: [`Combinación inválida (${tipo} / ${cond} / ${elem}) para Tablas 8.3–8.5.`],
      warnings
    };
  }

  const gobernoDiametroDb = diam > valorTablaMm;
  const refEfectivoMm = Math.max(valorTablaMm, diam);
  if (gobernoDiametroDb) {
    warnings.push(
      `El diámetro de barra db (${fmt(diam, 0)} mm) supera al valor tabular (${valorTablaMm} mm) y pasa a gobernar Ref.`
    );
  }

  return {
    ok: true,
    data: {
      tipoEstructura: tipo,
      condicion: cond,
      elemento: elem,
      db: diam,
      vidaUtil: vuKey,
      tablaRef,
      valorTablaMm,
      refEfectivoMm,
      gobernoDiametroDb
    },
    errors: [],
    warnings
  };
}

function resolveClaseHormigonColumna27(claseHormigon) {
  if (typeof claseHormigon === "number" && Number.isFinite(claseHormigon)) {
    if (claseHormigon < 25) return "menor_H25";
    if (claseHormigon <= 30) return "H25_H30";
    return "mayor_H30";
  }
  const s = String(claseHormigon || "H-30").trim();
  if (s === "menor_H25" || s === "H25_H30" || s === "mayor_H30") return s;
  const match = s.match(/(\d+(?:[.,]\d+)?)/);
  if (match) {
    const num = Number(match[1].replace(",", "."));
    if (Number.isFinite(num)) {
      if (num < 25) return "menor_H25";
      if (num <= 30) return "H25_H30";
      return "mayor_H30";
    }
  }
  return null;
}

/**
 * Cálculo prestacional de recubrimiento efectivo y nominal frente a carbonatación (art. 2.2.13 y Tabla 2.7).
 */
export function calcularRecubrimientoNominalCarbonatacion({
  kn,
  vidaUtil = 50,
  claseExposicion = "A2",
  claseHormigon = "H-30",
  nivelControl = "in_situ_control"
} = {}) {
  const errors = [];
  const warnings = [];

  if (!isFiniteNum(kn) || kn <= 0 || kn > 30) {
    errors.push("El coeficiente de carbonatación natural Kn debe ser mayor a 0 y hasta 30 mm/año^0,5.");
  }
  if (!isFiniteNum(vidaUtil) || vidaUtil <= 0 || vidaUtil > 200) {
    errors.push("La vida útil t debe ser mayor a 0 y hasta 200 años.");
  }

  const expNorm = String(claseExposicion || "A2").trim().toUpperCase();
  const filaPhi = CIRSOC_PHI_CARBONATACION_2_7[expNorm];
  if (!filaPhi) {
    errors.push(`Clase de exposición inválida para Tabla 2.7 (${claseExposicion}). Usar A1, A2 o A3.`);
  }

  const colClase = resolveClaseHormigonColumna27(claseHormigon);
  if (!colClase) {
    errors.push(`Clase de hormigón inválida para Tabla 2.7 (${claseHormigon}).`);
  }

  const deltaMap = {
    prefabricado_control: 0,
    in_situ_control: 5,
    in_situ_general: 10,
    resto: 10
  };
  const ctrlNorm = String(nivelControl || "in_situ_control").trim();
  const deltaRMm = deltaMap[ctrlNorm];
  if (deltaRMm === undefined) {
    errors.push(`Nivel de control inválido (${nivelControl}). Usar prefabricado_control, in_situ_control o resto.`);
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const phi = filaPhi[colClase];
  const refCarbonatacionMm = phi * kn * Math.sqrt(vidaUtil);
  const rNomMm = refCarbonatacionMm + deltaRMm;

  if (kn > 5.0) {
    warnings.push(
      `Art. 2.2.13: Kn = ${fmt(kn, 2)} mm/año^0,5 supera 5,0; se recomienda rediseñar la mezcla para reducir la velocidad de carbonatación.`
    );
  }

  return {
    ok: true,
    data: {
      kn,
      vidaUtil,
      claseExposicion: expNorm,
      claseHormigonCol: colClase,
      nivelControl: ctrlNorm,
      phi,
      refCarbonatacionMm: Number(refCarbonatacionMm.toFixed(2)),
      deltaRMm,
      rNomMm: Number(rNomMm.toFixed(2))
    },
    errors: [],
    warnings
  };
}
