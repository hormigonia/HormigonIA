"""
Mezclador de 2, 3 y 4 Áridos según Método de Fuller:
- Parábola ideal: y(d) = 100 * sqrt(d / D_fuller)
- Modo analítico exacto para 2 y 3 áridos por Módulo Granulométrico (MG)
- Modo optimización restringida (p_i >= 0, sum(p_i) == 100%) para 2, 3 o 4 áridos
  implementado exclusivamente con biblioteca estándar de Python (sin numpy/scipy).
"""

from __future__ import annotations

import math
from typing import Any, Optional

from .granulometria import analizar_granulometria
from .validators import make_result, round_safe, to_finite_float

# Serie geométrica estándar para el Módulo Granulométrico teórico de Fuller
FULLER_MG_SIEVES = [0.063, 0.125, 0.25, 0.5, 1.0, 2.0, 4.0, 8.0, 16.0, 32.0, 64.0]


def parabola_fuller_pct(d_mm: float, d_fuller_mm: float) -> float:
    if d_fuller_mm <= 0.0:
        return 100.0
    if d_mm <= 0.0:
        return 0.0
    if d_mm >= d_fuller_mm:
        return 100.0
    return 100.0 * math.sqrt(d_mm / d_fuller_mm)


def calcular_mg_fuller(d_fuller_mm: float) -> float:
    """
    Calcula el Módulo Granulométrico teórico de la parábola de Fuller hasta D_fuller.
    Ej.: D=16 -> ~5.74; D=32 -> ~6.69.
    """
    if d_fuller_mm <= 0.0:
        return 0.0
    total = 0.0
    for d in FULLER_MG_SIEVES:
        if d < d_fuller_mm - 1e-6:
            total += 1.0 - math.sqrt(d / d_fuller_mm)
    return float(round_safe(total, 2) or 0.0)


def _solve_linear_system(a_mat: list[list[float]], b_vec: list[float]) -> Optional[list[float]]:
    """Resuelve Ax = b por eliminación gaussiana con pivoteo parcial en Python puro."""
    n = len(b_vec)
    aug = [row[:] + [b_vec[i]] for i, row in enumerate(a_mat)]

    for col in range(n):
        pivot_row = max(range(col, n), key=lambda r: abs(aug[r][col]))
        if abs(aug[pivot_row][col]) < 1e-12:
            return None
        aug[col], aug[pivot_row] = aug[pivot_row], aug[col]
        piv = aug[col][col]
        for j in range(col, n + 1):
            aug[col][j] /= piv
        for r in range(n):
            if r == col:
                continue
            factor = aug[r][col]
            if abs(factor) < 1e-15:
                continue
            for j in range(col, n + 1):
                aug[r][j] -= factor * aug[col][j]

    return [aug[i][n] for i in range(n)]


def _extract_passing_curve(item: dict[str, Any], sieves_grid: list[float], norma: str, errors: list[str], idx: int) -> dict[str, Any]:
    nombre = str(item.get("nombre") or item.get("slot") or f"Árido {idx + 1}").strip()
    slot = str(item.get("slot") or "").strip().lower() or None

    mg = to_finite_float(item.get("mg"), None)
    d_max = to_finite_float(item.get("dMaxMm"), None)
    curva_pasante = item.get("curvaPasante")

    if mg is not None and mg < 0:
        errors.append(f"{nombre}: el módulo granulométrico (MG) no puede ser negativo.")
        return {}

    passing_by_grid: Optional[list[float]] = None

    if isinstance(curva_pasante, list) and len(curva_pasante) > 0:
        pts: list[tuple[float, float]] = []
        for p in curva_pasante:
            ab = to_finite_float(p.get("aberturaMm"), None)
            pas = to_finite_float(p.get("pasantePct"), None)
            if ab is None or ab < 0 or pas is None or pas < 0 or pas > 100:
                errors.append(f"{nombre}: punto de curva granulométrica inválido (abertura >= 0, pasante 0..100).")
                return {}
            pts.append((ab, pas))
        pts.sort(key=lambda x: x[0])

        def interp(d: float) -> float:
            for ab, pas in pts:
                if abs(ab - d) < 0.01:
                    return pas
            if d <= pts[0][0]:
                return pts[0][1]
            if d >= pts[-1][0]:
                return pts[-1][1]
            for i in range(len(pts) - 1):
                d0, y0 = pts[i]
                d1, y1 = pts[i + 1]
                if d0 <= d <= d1:
                    return y0 + ((d - d0) / (d1 - d0)) * (y1 - y0) if d1 > d0 else y0
            return 100.0

        passing_by_grid = [interp(d) for d in sieves_grid]
        if mg is None:
            mg = sum((100.0 - y) / 100.0 for d, y in zip(sieves_grid, passing_by_grid) if d > 0 and d < max(sieves_grid))
        if d_max is None:
            for ab, pas in pts:
                if (100.0 - pas) < 15.0:
                    d_max = ab
                    break
            if d_max is None:
                d_max = pts[-1][0]

    elif item.get("tamices") or item.get("tamicesMap"):
        g_res = analizar_granulometria(
            {
                "norma": norma,
                "tipoArido": slot or ("arena" if idx == 0 else "grava"),
                "tamices": item.get("tamices"),
                "tamicesMap": item.get("tamicesMap"),
            }
        )
        if not g_res["ok"]:
            errors.extend(g_res["errors"])
            return {}
        g_data = g_res["data"]
        if not g_data.get("ensayado"):
            errors.append(f"{nombre}: la granulometría informada tiene peso total 0 g.")
            return {}
        if mg is None:
            mg = g_data["mg"]
        if d_max is None:
            d_max = g_data["dMaxMm"]
        pts = sorted(
            [(float(r["aberturaMm"]), float(r["pasanteAcumuladoPct"])) for r in g_data["tabla"] if r["aberturaMm"] > 0],
            key=lambda x: x[0],
        )

        def interp_tbl(d: float) -> float:
            if not pts:
                return 0.0
            if d <= pts[0][0]:
                return pts[0][1]
            if d >= pts[-1][0]:
                return pts[-1][1]
            for i in range(len(pts) - 1):
                d0, y0 = pts[i]
                d1, y1 = pts[i + 1]
                if d0 <= d <= d1:
                    return y0 + ((d - d0) / (d1 - d0)) * (y1 - y0) if d1 > d0 else y0
            return 100.0

        passing_by_grid = [interp_tbl(d) for d in sieves_grid]

    elif mg is not None:
        # Generar curva sintética monotónica coherente con su MG sobre la grilla estándar
        passing_by_grid = _synthetic_curve_from_mg(mg, sieves_grid)
    else:
        errors.append(f"{nombre}: debe informar 'mg', 'curvaPasante' o 'tamices'.")
        return {}

    return {
        "nombre": nombre,
        "slot": slot,
        "mg": float(mg),
        "dMaxMm": float(d_max) if d_max is not None else None,
        "passing": passing_by_grid,
    }


def _synthetic_curve_from_mg(target_mg: float, sieves_grid: list[float]) -> list[float]:
    """Construye una curva granulométrica monotónica (0..100%) cuyo MG coincide con target_mg."""
    grid = [d for d in sieves_grid if d > 0]
    n = len(grid)
    if n == 0:
        return []
    # En escala logarítmica, desplazamos una curva sigmoide hasta ajustar el MG objetivo
    # sum(1 - pasante_j / 100) = target_mg  =>  sum(pasante_j / 100) = n - target_mg
    target_sum_p = max(0.0, min(float(n), float(n) - target_mg))

    def eval_curve(center: float) -> list[float]:
        return [100.0 / (1.0 + math.exp(-(i - center) * 1.15)) for i in range(n)]

    lo, hi = -25.0, float(n) + 25.0
    for _ in range(50):
        mid = 0.5 * (lo + hi)
        s = sum(v / 100.0 for v in eval_curve(mid))
        if s > target_sum_p:
            lo = mid
        else:
            hi = mid
    return eval_curve(0.5 * (lo + hi))


def _solve_constrained_simplex_ls(curves: list[list[float]], target: list[float]) -> tuple[list[float], float]:
    """
    Minimiza sum_j (sum_i w_i * curves[i][j] - target[j])^2
    sujeto a w_i >= 0 y sum(w_i) = 1 mediante conjunto activo exacto sobre las caras del simplex.
    """
    k = len(curves)
    m = len(target)
    best_w: Optional[list[float]] = None
    best_sse = float("inf")

    for mask in range(1, 1 << k):
        active = [i for i in range(k) if mask & (1 << i)]
        p = len(active)
        if p == 1:
            w_cand = [1.0 if i == active[0] else 0.0 for i in range(k)]
        else:
            # Sistema KKT (p+1)x(p+1): [A^T A + reg*I, 1; 1^T, 0] [w_active; lambda] = [A^T b; 1]
            mat = [[0.0] * (p + 1) for _ in range(p + 1)]
            rhs = [0.0] * (p + 1)
            for a_idx, ia in enumerate(active):
                for b_idx, ib in enumerate(active):
                    dot = sum(curves[ia][j] * curves[ib][j] for j in range(m))
                    if a_idx == b_idx:
                        dot += 1e-8  # estabiliza casos colineales
                    mat[a_idx][b_idx] = dot
                mat[a_idx][p] = 1.0
                mat[p][a_idx] = 1.0
                rhs[a_idx] = sum(curves[ia][j] * target[j] for j in range(m))
            rhs[p] = 1.0

            sol = _solve_linear_system(mat, rhs)
            if sol is None:
                continue
            w_active = sol[:p]
            if any(val < -1e-7 for val in w_active):
                continue
            w_cand = [0.0] * k
            for pos, orig_idx in enumerate(active):
                w_cand[orig_idx] = max(0.0, w_active[pos])
            s_w = sum(w_cand)
            if s_w <= 0.0:
                continue
            w_cand = [val / s_w for val in w_cand]

        sse = 0.0
        for j in range(m):
            pred = sum(w_cand[i] * curves[i][j] for i in range(k))
            diff = pred - target[j]
            sse += diff * diff

        if sse < best_sse:
            best_sse = sse
            best_w = w_cand

    if best_w is None:
        best_w = [1.0 / k] * k
        best_sse = sum(
            (sum(best_w[i] * curves[i][j] for i in range(k)) - target[j]) ** 2
            for j in range(m)
        )

    rmse = math.sqrt(best_sse / max(1, m))
    return best_w, rmse


def calcular_mezcla_fuller(payload: dict[str, Any]) -> dict[str, Any]:
    """Calcula dosificación óptima de 2, 3 o 4 áridos contra la parábola ideal de Fuller."""
    data = payload or {}
    errors: list[str] = []
    warnings: list[str] = []

    raw_aridos = data.get("aridos")
    if not isinstance(raw_aridos, list) or not (2 <= len(raw_aridos) <= 4):
        return make_result(False, None, ["Debe enviar entre 2 y 4 áridos para mezclar por método de Fuller."])

    norma = str(data.get("norma") or "UNE").strip().upper()
    modo = str(data.get("modo") or "auto").strip().lower()  # auto | analitico | optimizacion

    d_fuller_req = to_finite_float(data.get("dFullerMm"), None)
    d_inter_req = to_finite_float(data.get("dIntermedioMm"), None)
    mg_fuller_obj = to_finite_float(data.get("mgFullerObjetivo"), None)
    mg_inter_obj = to_finite_float(data.get("mgIntermedioObjetivo"), None)

    if d_fuller_req is not None and (d_fuller_req < 1.0 or d_fuller_req > 500.0):
        return make_result(False, None, ["dFullerMm debe estar entre 1.0 y 500.0 mm."])
    if d_inter_req is not None and (d_inter_req < 1.0 or d_inter_req > 500.0):
        return make_result(False, None, ["dIntermedioMm debe estar entre 1.0 y 500.0 mm."])

    # Construir grilla común de evaluación
    sieves_grid = [d for d in FULLER_MG_SIEVES if d <= (d_fuller_req or 64.0) + 1e-6]
    if not sieves_grid:
        sieves_grid = list(FULLER_MG_SIEVES)

    parsed_aridos = []
    for idx, item in enumerate(raw_aridos):
        parsed = _extract_passing_curve(item, sieves_grid, norma, errors, idx)
        if errors:
            return make_result(False, None, errors, warnings)
        parsed_aridos.append(parsed)

    for i in range(len(parsed_aridos)):
        for j in range(i + 1, len(parsed_aridos)):
            if abs(parsed_aridos[i]["mg"] - parsed_aridos[j]["mg"]) < 1e-4:
                return make_result(
                    False,
                    None,
                    [
                        f"Los áridos '{parsed_aridos[i]['nombre']}' y '{parsed_aridos[j]['nombre']}' tienen Módulo Granulométrico idéntico ({parsed_aridos[i]['mg']}); cargue fracciones distintas para combinar por Fuller."
                    ],
                )

    # Determinar D_fuller efectivo
    d_candidates = [a["dMaxMm"] for a in parsed_aridos if a["dMaxMm"] is not None]
    d_fuller = d_fuller_req if (d_fuller_req is not None and d_fuller_req > 0) else (max(d_candidates) if d_candidates else 32.0)
    if d_fuller < 1.0 or d_fuller > 500.0:
        return make_result(False, None, ["El tamaño máximo de Fuller efectivo (dFullerMm) debe estar entre 1.0 y 500.0 mm."])

    # Recortar grilla exactamente a <= d_fuller para curva Fuller de referencia
    eval_grid = [d for d in FULLER_MG_SIEVES if d <= d_fuller + 1e-6]
    if not eval_grid:
        eval_grid = [0.063, d_fuller]
    if abs(eval_grid[-1] - d_fuller) > 0.05:
        eval_grid.append(d_fuller)
        # Re-extraer o interpolar hasta d_fuller si hizo falta
        for a in parsed_aridos:
            while len(a["passing"]) < len(eval_grid):
                a["passing"].append(100.0)

    mg_fuller = mg_fuller_obj if mg_fuller_obj is not None else calcular_mg_fuller(d_fuller)
    fuller_target = [parabola_fuller_pct(d, d_fuller) for d in eval_grid]
    curves_eval = [a["passing"][: len(eval_grid)] for a in parsed_aridos]

    k = len(parsed_aridos)
    weights: Optional[list[float]] = None
    metodo_usado = "optimizacion_restringida"

    if k in (2, 3) and modo in ("auto", "analitico"):
        # Ordenar índices por MG ascendente para resolver analíticamente
        order = sorted(range(k), key=lambda i: parsed_aridos[i]["mg"])
        if k == 2:
            i_lo, i_hi = order
            mg_lo = parsed_aridos[i_lo]["mg"]
            mg_hi = parsed_aridos[i_hi]["mg"]
            denom = mg_hi - mg_lo
            if abs(denom) < 1e-9:
                warnings.append("Los dos áridos tienen igual Módulo Granulométrico; se aplicó optimización restringida.")
            else:
                p_lo = (mg_hi - mg_fuller) / denom
                p_hi = 1.0 - p_lo
                if p_lo < -1e-6 or p_hi < -1e-6:
                    warnings.append(
                        f"El sistema analítico de 2 áridos dio proporción negativa ({round_safe(p_lo * 100, 2)}% / {round_safe(p_hi * 100, 2)}%); se ajustó mediante optimización restringida (>= 0%)."
                    )
                else:
                    w_tmp = [0.0, 0.0]
                    w_tmp[i_lo] = max(0.0, p_lo)
                    w_tmp[i_hi] = max(0.0, p_hi)
                    s_w = sum(w_tmp)
                    weights = [x / s_w for x in w_tmp]
                    metodo_usado = "analitico_2_aridos"

        elif k == 3:
            ia, ig, igg = order
            mg_a = parsed_aridos[ia]["mg"]
            mg_g = parsed_aridos[ig]["mg"]
            mg_G = parsed_aridos[igg]["mg"]

            d_mid = d_inter_req if (d_inter_req is not None and d_inter_req > 0) else (parsed_aridos[ig]["dMaxMm"] or (d_fuller / 2.0))
            mg_1 = mg_inter_obj if mg_inter_obj is not None else calcular_mg_fuller(d_mid)
            mg_2 = mg_fuller

            denom_1 = mg_g - mg_a
            denom_2 = mg_G - mg_1
            if abs(denom_1) < 1e-9 or abs(denom_2) < 1e-9:
                warnings.append("Sistema analítico de 3 áridos singular; se aplicó optimización restringida.")
            else:
                frac_a_in_ag = (mg_g - mg_1) / denom_1
                frac_ag = (mg_G - mg_2) / denom_2
                p_a = frac_ag * frac_a_in_ag
                p_g = frac_ag * (1.0 - frac_a_in_ag)
                p_G = 1.0 - frac_ag
                if min(p_a, p_g, p_G) < -1e-6:
                    warnings.append(
                        "El sistema analítico de 3 áridos arrojó proporciones negativas fuera de huso; se resolvió por optimización restringida (>= 0%)."
                    )
                else:
                    w_tmp = [0.0, 0.0, 0.0]
                    w_tmp[ia] = max(0.0, p_a)
                    w_tmp[ig] = max(0.0, p_g)
                    w_tmp[igg] = max(0.0, p_G)
                    s_w = sum(w_tmp)
                    weights = [x / s_w for x in w_tmp]
                    metodo_usado = "analitico_3_aridos"

    if weights is None:
        weights, rmse_opt = _solve_constrained_simplex_ls(curves_eval, fuller_target)
        metodo_usado = "optimizacion_restringida"
        rmse_val = rmse_opt
    else:
        sse = sum(
            (sum(weights[i] * curves_eval[i][j] for i in range(k)) - fuller_target[j]) ** 2
            for j in range(len(eval_grid))
        )
        rmse_val = math.sqrt(sse / max(1, len(eval_grid)))

    # Ajustar porcentajes redondeados para que sumen exactamente 100.00%
    pcts_raw = [w * 100.0 for w in weights]
    pcts_rounded = [round_safe(v, 2) or 0.0 for v in pcts_raw]
    diff_sum = round(100.0 - sum(pcts_rounded), 2)
    if abs(diff_sum) >= 0.01:
        max_idx = max(range(k), key=lambda i: pcts_rounded[i])
        pcts_rounded[max_idx] = round(pcts_rounded[max_idx] + diff_sum, 2)

    proporciones = []
    for i, a in enumerate(parsed_aridos):
        proporciones.append(
            {
                "nombre": a["nombre"],
                "slot": a["slot"],
                "mg": round_safe(a["mg"], 2),
                "porcentajePct": pcts_rounded[i],
                "fraccion": round_safe(weights[i], 4),
            }
        )

    curva_mezcla = []
    for j, d in enumerate(eval_grid):
        pas_mix = sum(weights[i] * curves_eval[i][j] for i in range(k))
        pas_ful = fuller_target[j]
        curva_mezcla.append(
            {
                "aberturaMm": round_safe(d, 3),
                "pasanteMezclaPct": round_safe(pas_mix, 2),
                "pasanteFullerPct": round_safe(pas_ful, 2),
                "desvioPct": round_safe(pas_mix - pas_ful, 2),
            }
        )

    mg_mezcla = sum(weights[i] * parsed_aridos[i]["mg"] for i in range(k))

    curvas_individuales = [
        {
            "nombre": a["nombre"],
            "slot": a["slot"],
            "porcentajePct": pcts_rounded[i],
            "puntos": [
                {
                    "aberturaMm": round_safe(d, 3),
                    "pasantePct": round_safe(curves_eval[i][j], 2),
                }
                for j, d in enumerate(eval_grid)
            ],
        }
        for i, a in enumerate(parsed_aridos)
    ]

    return make_result(
        True,
        {
            "metodoUsado": metodo_usado,
            "dFullerMm": round_safe(d_fuller, 2),
            "mgFuller": round_safe(mg_fuller, 2),
            "mgMezcla": round_safe(mg_mezcla, 2),
            "rmsePct": round_safe(rmse_val, 3),
            "proporciones": proporciones,
            "curvaMezcla": curva_mezcla,
            "curvasIndividuales": curvas_individuales,
        },
        [],
        warnings,
    )
