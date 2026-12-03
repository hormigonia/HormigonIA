"""
Modulo Geotecnia y Ensayos In Situ - HormigonIA (v3.5)
Normativas de referencia:
- DCP: ASTM D6951 / IRAM
- Limites de Atterberg: IRAM 10505 / ASTM D4318
- Granulometria de Suelos: IRAM 10507
- Clasificacion de Suelos: USCS (ASTM D2487) y AASHTO (M 145 / IRAM)
- Compactacion Proctor: IRAM 10511 (Estandar) / IRAM 10512 (Modificado) / ASTM D698/D1557
- Densidad In Situ (Cono de Arena): IRAM 10536 / ASTM D1556
- Control de Hormigon Fresco In Situ: IRAM 1536 (Asentamiento) / IRAM 1534 (Moldeo de Probetas)
"""

import math
from typing import List, Dict, Any, Optional, Tuple


# ==============================================================================
# 1. ENSAYO PENETROMETRO DINAMICO DE CONO (DCP - ASTM D6951)
# ==============================================================================

def procesar_ensayo_dcp(
    readings: List[Dict[str, float]],
    hammer_mass_kg: float = 8.0,
    soil_type: str = "general"
) -> Dict[str, Any]:
    """
    Procesa las lecturas de penetracion del DCP TRL (ASTM D6951).
    readings: Lista ordenada [{"blows": int, "penetration_mm": float}]
    hammer_mass_kg: 8.0 (estandar) o 4.6 (para suelos muy blandos)
    soil_type: 'general', 'clay_plastic', o 'sand'
    """
    if not readings or len(readings) < 2:
        raise ValueError("Se requieren al menos 2 lecturas para procesar el ensayo DCP.")

    # Asegurar orden por golpes acumulados
    sorted_readings = sorted(readings, key=lambda x: x.get("blows", 0))
    
    intervals = []
    total_depth_mm = sorted_readings[-1]["penetration_mm"] - sorted_readings[0]["penetration_mm"]
    total_blows = sorted_readings[-1]["blows"] - sorted_readings[0]["blows"]

    if total_blows <= 0 or total_depth_mm <= 0:
        raise ValueError("Los valores acumulados de penetracion y golpes deben ser crecientes.")

    for i in range(1, len(sorted_readings)):
        prev = sorted_readings[i - 1]
        curr = sorted_readings[i]
        
        delta_blows = curr["blows"] - prev["blows"]
        delta_pen = curr["penetration_mm"] - prev["penetration_mm"]
        
        if delta_blows <= 0:
            continue
            
        dpi = delta_pen / delta_blows  # mm / golpe
        
        # Correlacion ASTM D6951
        cbr = calcular_cbr_desde_dpi(dpi, hammer_mass_kg, soil_type)
        
        # Tension admisible preliminar para fundaciones directas (kg/cm2)
        # Basado en correlaciones empiricas (Meyerhof / Bowles / AASHTO)
        sigma_adm_kg_cm2 = calcular_sigma_adm_desde_cbr(cbr)
        
        # Modulo de reaccion de subrasante k30 (kg/cm3) para diseno de soleras/plateas
        k30_kg_cm3 = round(1.2 * (cbr ** 0.77), 2) if cbr > 0 else 0.5
        
        intervals.append({
            "depth_from_mm": prev["penetration_mm"],
            "depth_to_mm": curr["penetration_mm"],
            "depth_mid_m": round((prev["penetration_mm"] + curr["penetration_mm"]) / 2000.0, 3),
            "delta_blows": delta_blows,
            "delta_pen_mm": round(delta_pen, 1),
            "dpi_mm_blow": round(dpi, 2),
            "cbr_pct": round(cbr, 1),
            "sigma_adm_kg_cm2": round(sigma_adm_kg_cm2, 2),
            "sigma_adm_kpa": round(sigma_adm_kg_cm2 * 98.07, 1),
            "k30_kg_cm3": k30_kg_cm3
        })

    # Deteccion automatica de estratos por quiebre de pendiente
    estratos = agrupar_en_estratos(intervals)
    
    # Resumen global ponderado
    dpi_promedio = total_depth_mm / total_blows
    cbr_promedio = calcular_cbr_desde_dpi(dpi_promedio, hammer_mass_kg, soil_type)
    sigma_adm_global = calcular_sigma_adm_desde_cbr(cbr_promedio)

    return {
        "resumen": {
            "profundidad_total_m": round(total_depth_mm / 1000.0, 3),
            "golpes_totales": total_blows,
            "dpi_medio_mm_golpe": round(dpi_promedio, 2),
            "cbr_medio_pct": round(cbr_promedio, 1),
            "sigma_adm_medio_kg_cm2": round(sigma_adm_global, 2),
            "calificacion_subrasante": clasificar_aptitud_subrasante(cbr_promedio)
        },
        "intervalos": intervals,
        "estratos": estratos
    }


def calcular_cbr_desde_dpi(dpi: float, hammer_mass_kg: float = 8.0, soil_type: str = "general") -> float:
    """
    Ecuaciones normativas de correlacion segun ASTM D6951.
    """
    if dpi <= 0:
        return 100.0

    # Si se utilizo masa reducida (4.6 kg), se aplica factor de escala normativo
    dpi_efectivo = dpi if hammer_mass_kg >= 7.0 else dpi / 2.0

    if soil_type == "clay_plastic":
        # Ecuacion para arcillas muy plasticas (CL con CBR < 10)
        cbr = 1.0 / ((0.017019 * dpi_efectivo) ** 2)
    elif soil_type == "sand":
        cbr = 245.0 / (dpi_efectivo ** 1.12)
    else:
        # Ecuacion general ASTM D6951 (suelos estandar)
        if dpi_efectivo > 0:
            cbr = 292.0 / (dpi_efectivo ** 1.12)
        else:
            cbr = 100.0

    # Limites fisicos realistas de CBR
    return max(0.5, min(100.0, cbr))


def calcular_sigma_adm_desde_cbr(cbr: float) -> float:
    """
    Estima la tension admisible preliminar de terreno (kg/cm2) para fundacion directa
    con factor de seguridad Fs >= 3.
    """
    if cbr <= 0:
        return 0.2
    # Correlacion empirica conservadora para estimacion inicial en campana
    sigma = 0.075 * cbr
    return max(0.3, min(3.5, sigma))


def clasificar_aptitud_subrasante(cbr: float) -> str:
    if cbr < 3:
        return "Muy mala (Inadecuada, requiere estabilizacion o reemplazo)"
    elif cbr < 6:
        return "Pobre a Regular (Apta para subbase tratada o fundacion liviana)"
    elif cbr < 10:
        return "Buena (Adecuada para subrasante vial y plateas residenciales)"
    elif cbr < 20:
        return "Muy Buena (Excelente estrato de soporte / subbase granular)"
    else:
        return "Excelente (Estrato granular de alta capacidad portante)"


def agrupar_en_estratos(intervals: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Agrupa intervalos continuos con resistencias similares en estratos geotecnicos.
    """
    if not intervals:
        return []

    estratos = []
    current_stratum = [intervals[0]]

    for item in intervals[1:]:
        # Criterio de quiebre: variacion mayor al 45% en DPI o cambio brusco de estrato
        prev_dpi = current_stratum[-1]["dpi_mm_blow"]
        curr_dpi = item["dpi_mm_blow"]
        
        rel_diff = abs(curr_dpi - prev_dpi) / max(prev_dpi, 0.01)
        
        if rel_diff > 0.45:
            # Cerrar estrato actual
            estratos.append(_consolidar_estrato(current_stratum, len(estratos) + 1))
            current_stratum = [item]
        else:
            current_stratum.append(item)

    if current_stratum:
        estratos.append(_consolidar_estrato(current_stratum, len(estratos) + 1))

    return estratos


def _consolidar_estrato(items: List[Dict[str, Any]], numero: int) -> Dict[str, Any]:
    z_desde = items[0]["depth_from_mm"] / 1000.0
    z_hasta = items[-1]["depth_to_mm"] / 1000.0
    espesor = z_hasta - z_desde
    
    total_delta_pen = sum(x["delta_pen_mm"] for x in items)
    total_delta_blows = sum(x["delta_blows"] for x in items)
    
    dpi_ponderado = total_delta_pen / total_delta_blows if total_delta_blows > 0 else 0
    cbr_ponderado = calcular_cbr_desde_dpi(dpi_ponderado)
    sigma_adm = calcular_sigma_adm_desde_cbr(cbr_ponderado)
    
    # Descripcion cualitativa
    if cbr_ponderado < 3:
        desc = "Estrato blando / comprensible"
    elif cbr_ponderado < 7:
        desc = "Estrato de consistencia media"
    elif cbr_ponderado < 15:
        desc = "Estrato firme / compactado"
    else:
        desc = "Estrato denso / muy firme"

    return {
        "numero": numero,
        "profundidad_desde_m": round(z_desde, 3),
        "profundidad_hasta_m": round(z_hasta, 3),
        "espesor_m": round(espesor, 3),
        "dpi_medio_mm_golpe": round(dpi_ponderado, 2),
        "cbr_pct": round(cbr_ponderado, 1),
        "sigma_adm_kg_cm2": round(sigma_adm, 2),
        "descripcion": desc
    }


# ==============================================================================
# 2. LIMITES DE ATTERBERG (IRAM 10505 / ASTM D4318)
# ==============================================================================

def calcular_limites_atterberg(
    puntos_casagrande: List[Dict[str, float]],
    puntos_limite_plastico: List[Dict[str, float]]
) -> Dict[str, Any]:
    """
    Ajusta la curva de fluidez de Casagrande y calcula LL, LP e IP.
    puntos_casagrande: [{"blows": int, "tare_g": float, "wet_tare_g": float, "dry_tare_g": float}]
    puntos_limite_plastico: [{"tare_g": float, "wet_tare_g": float, "dry_tare_g": float}]
    """
    if not puntos_casagrande or len(puntos_casagrande) < 2:
        raise ValueError("Se requieren al menos 2 puntos en Copa de Casagrande para interpolar el LL.")

    # 1. Calcular humedad w% en cada punto Casagrande
    xy_points = []
    detalles_casagrande = []
    
    for p in puntos_casagrande:
        n = p.get("blows", p.get("blows_n", 0))
        tara = p.get("tare_g", 0.0)
        h_tara = p.get("wet_tare_g", p.get("wet_plus_tare_g", 0.0))
        s_tara = p.get("dry_tare_g", p.get("dry_plus_tare_g", 0.0))
        
        m_seco = s_tara - tara
        m_agua = h_tara - s_tara
        
        if m_seco <= 0 or n <= 0:
            continue
            
        w_pct = (m_agua / m_seco) * 100.0
        log_n = math.log10(n)
        
        xy_points.append((log_n, w_pct, n))
        detalles_casagrande.append({
            "golpes_n": n,
            "humedad_pct": round(w_pct, 2)
        })

    if len(xy_points) < 2:
        raise ValueError("Datos de humedad invalidos o insuficientes en Casagrande.")

    # Regresion lineal: w = m * log10(N) + c
    num_p = len(xy_points)
    sum_x = sum(pt[0] for pt in xy_points)
    sum_y = sum(pt[1] for pt in xy_points)
    sum_xx = sum(pt[0] ** 2 for pt in xy_points)
    sum_xy = sum(pt[0] * pt[1] for pt in xy_points)

    denom = (num_p * sum_xx - sum_x ** 2)
    if abs(denom) < 1e-9:
        slope = 0.0
        intercept = sum_y / num_p
    else:
        slope = (num_p * sum_xy - sum_x * sum_y) / denom
        intercept = (sum_y - slope * sum_x) / num_p

    # Limite Liquido interpolado a N = 25 golpes
    ll = round(slope * math.log10(25.0) + intercept, 2)
    ll = max(0.0, ll)

    # Coeficiente R2
    mean_y = sum_y / num_p
    ss_tot = sum((pt[1] - mean_y) ** 2 for pt in xy_points)
    ss_res = sum((pt[1] - (slope * pt[0] + intercept)) ** 2 for pt in xy_points)
    r_squared = round(1.0 - (ss_res / ss_tot), 3) if ss_tot > 0 else 1.0

    # 2. Calcular Limite Plastico (promedio de rollitos)
    lp_humedades = []
    for p in puntos_limite_plastico:
        tara = p.get("tare_g", 0.0)
        h_tara = p.get("wet_tare_g", p.get("wet_plus_tare_g", 0.0))
        s_tara = p.get("dry_tare_g", p.get("dry_plus_tare_g", 0.0))
        m_seco = s_tara - tara
        m_agua = h_tara - s_tara
        if m_seco > 0:
            lp_humedades.append((m_agua / m_seco) * 100.0)

    if not lp_humedades:
        # Suelo No Plastico (NP)
        lp = 0.0
        ip = 0.0
        es_np = True
    else:
        lp = round(sum(lp_humedades) / len(lp_humedades), 2)
        ip = round(ll - lp, 2)
        es_np = False

    # Linea A de Casagrande: IP_A = 0.73 * (LL - 20)
    linea_a = round(0.73 * (ll - 20.0), 2) if ll >= 20.0 else 0.0
    linea_u = round(0.90 * (ll - 8.0), 2) if ll >= 8.0 else 0.0

    sobre_linea_a = ip >= linea_a

    return {
        "limite_liquido": ll,
        "limite_plastico": lp,
        "indice_plasticidad": max(0.0, ip),
        "es_no_plastico": es_np,
        "linea_a_casagrande": linea_a,
        "linea_u_casagrande": linea_u,
        "sobre_linea_a": sobre_linea_a,
        "regresion": {
            "pendiente": round(slope, 3),
            "intercepto": round(intercept, 2),
            "r2": r_squared
        },
        "detalles_casagrande": detalles_casagrande,
        "humedades_lp": [round(w, 2) for w in lp_humedades]
    }


# ==============================================================================
# 3. GRANULOMETRIA Y CLASIFICACION USCS / AASHTO (IRAM 10507 / ASTM D2487)
# ==============================================================================

def procesar_granulometria_suelos(
    tamices: List[Dict[str, Any]],
    total_dry_mass_g: float
) -> Dict[str, Any]:
    """
    Calcula retenidos acumulados y pasantes de una serie de tamices de suelo.
    tamices: [{"sieve_name": str, "opening_mm": float, "retained_g": float}]
    """
    if not tamices or total_dry_mass_g <= 0:
        raise ValueError("Datos de tamices o masa seca total invalidos.")

    # Ordenar tamices de mayor a menor abertura
    sorted_sieves = sorted(tamices, key=lambda x: x.get("opening_mm", 0.0), reverse=True)
    
    retained_cum_g = 0.0
    curva = []
    
    for s in sorted_sieves:
        opening = s.get("opening_mm", 0.0)
        name = s.get("sieve_name", f"{opening} mm")
        ret_g = s.get("retained_g", 0.0)
        
        retained_cum_g += ret_g
        ret_cum_pct = (retained_cum_g / total_dry_mass_g) * 100.0
        passing_pct = max(0.0, min(100.0, 100.0 - ret_cum_pct))
        
        curva.append({
            "sieve_name": name,
            "opening_mm": opening,
            "retained_g": round(ret_g, 2),
            "retained_cum_pct": round(ret_cum_pct, 2),
            "passing_pct": round(passing_pct, 2)
        })

    # Extraer porcentajes clave
    # Tamiz #4 (4.75 mm) y Tamiz #200 (0.075 mm)
    pasante_no4 = interpolar_pasante(curva, 4.75)
    pasante_no200 = interpolar_pasante(curva, 0.075)
    pasante_no40 = interpolar_pasante(curva, 0.425)
    pasante_no10 = interpolar_pasante(curva, 2.00)

    pct_grava = round(100.0 - pasante_no4, 2)
    pct_arena = round(pasante_no4 - pasante_no200, 2)
    pct_finos = round(pasante_no200, 2)
    pct_grueso = round(100.0 - pct_finos, 2)

    # Diametros caracteristicos D10, D30, D60 para Cu y Cc
    d10 = interpolar_diametro(curva, 10.0)
    d30 = interpolar_diametro(curva, 30.0)
    d60 = interpolar_diametro(curva, 60.0)

    cu = round(d60 / d10, 2) if (d10 and d60 and d10 > 0) else None
    cc = round((d30 ** 2) / (d10 * d60), 2) if (d10 and d30 and d60 and d10 * d60 > 0) else None

    return {
        "curva": curva,
        "fracciones": {
            "grava_pct": pct_grava,
            "arena_pct": pct_arena,
            "finos_no200_pct": pct_finos,
            "grueso_pct": pct_grueso,
            "pasante_no4": round(pasante_no4, 2),
            "pasante_no10": round(pasante_no10, 2),
            "pasante_no40": round(pasante_no40, 2),
            "pasante_no200": round(pasante_no200, 2)
        },
        "diametros": {
            "d10_mm": round(d10, 3) if d10 else None,
            "d30_mm": round(d30, 3) if d30 else None,
            "d60_mm": round(d60, 3) if d60 else None,
            "cu": cu,
            "cc": cc
        }
    }


def interpolar_pasante(curva: List[Dict[str, Any]], tamano_mm: float) -> float:
    """Interpola logaritmicamente el porcentaje pasante para una abertura dada."""
    # Buscar coincidencia exacta
    for pt in curva:
        if abs(pt["opening_mm"] - tamano_mm) < 1e-4:
            return pt["passing_pct"]

    # Buscar tamices que encierran el tamano
    superiores = [pt for pt in curva if pt["opening_mm"] > tamano_mm]
    inferiores = [pt for pt in curva if pt["opening_mm"] < tamano_mm]

    if not superiores:
        return 100.0
    if not inferiores:
        return curva[-1]["passing_pct"]

    pt_sup = superiores[-1]
    pt_inf = inferiores[0]

    d_sup, p_sup = pt_sup["opening_mm"], pt_sup["passing_pct"]
    d_inf, p_inf = pt_inf["opening_mm"], pt_inf["passing_pct"]

    if d_sup <= 0 or d_inf <= 0:
        return p_sup

    log_d_sup = math.log10(d_sup)
    log_d_inf = math.log10(d_inf)
    log_d = math.log10(tamano_mm)

    factor = (log_d - log_d_inf) / (log_d_sup - log_d_inf)
    return p_inf + factor * (p_sup - p_inf)


def interpolar_diametro(curva: List[Dict[str, Any]], target_pct: float) -> Optional[float]:
    """Halla el diametro Dx (mm) correspondiente al target_pct pasante."""
    for i in range(len(curva) - 1):
        p1 = curva[i]["passing_pct"]
        p2 = curva[i + 1]["passing_pct"]
        d1 = curva[i]["opening_mm"]
        d2 = curva[i + 1]["opening_mm"]

        if (p1 >= target_pct >= p2) or (p2 >= target_pct >= p1):
            if abs(p1 - p2) < 1e-6:
                return d1
            if d1 <= 0 or d2 <= 0:
                continue
            log_d1 = math.log10(d1)
            log_d2 = math.log10(d2)
            log_d = log_d2 + (target_pct - p2) / (p1 - p2) * (log_d1 - log_d2)
            return 10.0 ** log_d

    return None


def clasificar_suelo_uscs_aashto(
    granulometria: Dict[str, Any],
    atterberg: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Determina la clasificacion unificada USCS (ASTM D2487) y AASHTO (M 145 / IRAM).
    """
    f = granulometria["fracciones"]
    diam = granulometria["diametros"]
    
    pct_finos = f["finos_no200_pct"]
    pct_grava = f["grava_pct"]
    pct_arena = f["arena_pct"]
    
    ll = atterberg.get("limite_liquido", 0.0)
    lp = atterberg.get("limite_plastico", 0.0)
    ip = atterberg.get("indice_plasticidad", 0.0)
    es_np = atterberg.get("es_no_plastico", False)
    
    linea_a = 0.73 * (ll - 20.0) if ll >= 20.0 else 0.0
    sobre_a = (ip >= linea_a) and not es_np
    
    cu = diam.get("cu")
    cc = diam.get("cc")

    # ==========================
    # ARBOL DE DECISION USCS
    # ==========================
    uscs_simbolo = ""
    uscs_nombre = ""

    if pct_finos >= 50.0:
        # Suelos de grano fino
        if ll >= 50.0:
            if sobre_a:
                uscs_simbolo = "CH"
                uscs_nombre = "Arcilla inorgánica de alta plasticidad (fat clay)"
            else:
                uscs_simbolo = "MH"
                uscs_nombre = "Limo elástico / inorgánico de alta plasticidad"
        else:
            if 4.0 <= ip <= 7.0 and sobre_a:
                uscs_simbolo = "CL-ML"
                uscs_nombre = "Arcilla limosa de baja plasticidad"
            elif ip > 7.0 and sobre_a:
                uscs_simbolo = "CL"
                uscs_nombre = "Arcilla inorgánica de baja plasticidad (lean clay)"
            else:
                uscs_simbolo = "ML"
                uscs_nombre = "Limo inorgánico de baja plasticidad"
    else:
        # Suelos de grano grueso
        es_grava = pct_grava > pct_arena
        
        if es_grava:
            # Gravas
            if pct_finos < 5.0:
                bien_graduada = (cu is not None and cu >= 4.0) and (cc is not None and 1.0 <= cc <= 3.0)
                if bien_graduada:
                    uscs_simbolo = "GW"
                    uscs_nombre = "Grava bien graduada, limpia"
                else:
                    uscs_simbolo = "GP"
                    uscs_nombre = "Grava pobremente graduada, limpia"
            elif pct_finos > 12.0:
                if 4.0 <= ip <= 7.0 and sobre_a:
                    uscs_simbolo = "GC-GM"
                    uscs_nombre = "Grava arcillo-limosa"
                elif ip > 7.0 and sobre_a:
                    uscs_simbolo = "GC"
                    uscs_nombre = "Grava arcillosa"
                else:
                    uscs_simbolo = "GM"
                    uscs_nombre = "Grava limosa"
            else:
                # 5% a 12% finos: Doble simbolo
                bien_graduada = (cu is not None and cu >= 4.0) and (cc is not None and 1.0 <= cc <= 3.0)
                prefijo = "GW" if bien_graduada else "GP"
                sufijo = "GC" if (ip > 7 and sobre_a) else "GM"
                uscs_simbolo = f"{prefijo}-{sufijo}"
                uscs_nombre = f"Grava con finos ({uscs_simbolo})"
        else:
            # Arenas
            if pct_finos < 5.0:
                bien_graduada = (cu is not None and cu >= 6.0) and (cc is not None and 1.0 <= cc <= 3.0)
                if bien_graduada:
                    uscs_simbolo = "SW"
                    uscs_nombre = "Arena bien graduada, limpia"
                else:
                    uscs_simbolo = "SP"
                    uscs_nombre = "Arena pobremente graduada, limpia"
            elif pct_finos > 12.0:
                if 4.0 <= ip <= 7.0 and sobre_a:
                    uscs_simbolo = "SC-SM"
                    uscs_nombre = "Arena arcillo-limosa"
                elif ip > 7.0 and sobre_a:
                    uscs_simbolo = "SC"
                    uscs_nombre = "Arena arcillosa"
                else:
                    uscs_simbolo = "SM"
                    uscs_nombre = "Arena limosa"
            else:
                # 5% a 12% finos: Doble simbolo
                bien_graduada = (cu is not None and cu >= 6.0) and (cc is not None and 1.0 <= cc <= 3.0)
                prefijo = "SW" if bien_graduada else "SP"
                sufijo = "SC" if (ip > 7 and sobre_a) else "SM"
                uscs_simbolo = f"{prefijo}-{sufijo}"
                uscs_nombre = f"Arena con finos ({uscs_simbolo})"

    # ==========================
    # CLASIFICACION AASHTO (M 145)
    # ==========================
    p10 = f["pasante_no10"]
    p40 = f["pasante_no40"]
    p200 = f["pasante_no200"]

    aashto_simbolo = "A-1"
    aashto_gi = 0

    if p200 <= 35.0:
        # Granular
        if p200 <= 15.0 and p40 <= 30.0 and p10 <= 50.0:
            aashto_simbolo = "A-1-a"
        elif p200 <= 25.0 and p40 <= 50.0:
            aashto_simbolo = "A-1-b"
        elif p200 <= 10.0 and p40 >= 51.0 and es_np:
            aashto_simbolo = "A-3"
        elif p200 <= 35.0:
            if ll <= 40.0:
                aashto_simbolo = "A-2-4" if ip <= 10.0 else "A-2-6"
            else:
                aashto_simbolo = "A-2-5" if ip <= 10.0 else "A-2-7"
        aashto_gi = 0
    else:
        # Suelos fino-limosos / arcillosos
        # Indice de Grupo AASHTO:
        # GI = (F - 35)[0.2 + 0.005(LL - 40)] + 0.01(F - 15)(IP - 10)
        f_val = p200
        gi_calc = (f_val - 35.0) * (0.2 + 0.005 * (ll - 40.0)) + 0.01 * (f_val - 15.0) * (ip - 10.0)
        aashto_gi = max(0, int(round(gi_calc)))

        if ll <= 40.0:
            aashto_simbolo = f"A-4 ({aashto_gi})" if ip <= 10.0 else f"A-6 ({aashto_gi})"
        else:
            if ip <= (ll - 30.0):
                aashto_simbolo = f"A-7-5 ({aashto_gi})"
            else:
                aashto_simbolo = f"A-7-6 ({aashto_gi})" if ip > 10.0 else f"A-5 ({aashto_gi})"

    return {
        "uscs": {
            "simbolo": uscs_simbolo,
            "descripcion": uscs_nombre,
            "es_cohesivo": pct_finos >= 50.0 or "C" in uscs_simbolo
        },
        "aashto": {
            "simbolo": aashto_simbolo,
            "indice_grupo": aashto_gi
        }
    }


# ==============================================================================
# 4. COMPACTACION PROCTOR Y CONO DE ARENA (IRAM 10511/10512 / IRAM 10536)
# ==============================================================================

def ajustar_curva_proctor(
    puntos: List[Dict[str, float]],
    tipo_ensayo: str = "MODIFICADO"
) -> Dict[str, Any]:
    """
    Ajusta la curva de compactacion Humedad w% vs Densidad Seca (g/cm3).
    puntos: [{"moisture_pct": float, "dry_density_g_cm3": float}]
    """
    if not puntos or len(puntos) < 3:
        raise ValueError("Se requieren al menos 3 puntos de compactacion para trazar la curva Proctor.")

    # Ajuste cuadratico: gamma_d = A * w^2 + B * w + C
    # Sistema de ecuaciones normales por minimos cuadrados
    n = len(puntos)
    s_x = sum(p["moisture_pct"] for p in puntos)
    s_x2 = sum(p["moisture_pct"] ** 2 for p in puntos)
    s_x3 = sum(p["moisture_pct"] ** 3 for p in puntos)
    s_x4 = sum(p["moisture_pct"] ** 4 for p in puntos)

    s_y = sum(p["dry_density_g_cm3"] for p in puntos)
    s_xy = sum(p["moisture_pct"] * p["dry_density_g_cm3"] for p in puntos)
    s_x2y = sum((p["moisture_pct"] ** 2) * p["dry_density_g_cm3"] for p in puntos)

    # Resolucion 3x3 por Gauss o determinantes
    det = (
        s_x4 * (s_x2 * n - s_x * s_x)
        - s_x3 * (s_x3 * n - s_x * s_x2)
        + s_x2 * (s_x3 * s_x - s_x2 * s_x2)
    )

    if abs(det) < 1e-9:
        raise ValueError("Puntos colineales o mal condicionados para el ajuste parabolico Proctor.")

    det_a = (
        s_x2y * (s_x2 * n - s_x * s_x)
        - s_x3 * (s_xy * n - s_x * s_y)
        + s_x2 * (s_xy * s_x - s_x2 * s_y)
    )
    det_b = (
        s_x4 * (s_xy * n - s_x * s_y)
        - s_x2y * (s_x3 * n - s_x * s_x2)
        + s_x2 * (s_x3 * s_y - s_xy * s_x2)
    )
    det_c = (
        s_x4 * (s_x2 * s_y - s_xy * s_x)
        - s_x3 * (s_x3 * s_y - s_xy * s_x2)
        + s_x2y * (s_x3 * s_x - s_x2 * s_x2)
    )

    a = det_a / det
    b = det_b / det
    c = det_c / det

    # Parabola debe ser concava hacia abajo (a < 0) para tener un maximo
    if a >= 0:
        # Fallback al punto maximo ensayado si el ajuste parabolico no tiene vertice superior
        max_punto = max(puntos, key=lambda p: p["dry_density_g_cm3"])
        w_opt = max_punto["moisture_pct"]
        dms = max_punto["dry_density_g_cm3"]
    else:
        w_opt = -b / (2.0 * a)
        dms = a * (w_opt ** 2) + b * w_opt + c

    # Curva suave para graficacion (20 puntos)
    w_min = min(p["moisture_pct"] for p in puntos) - 2.0
    w_max = max(p["moisture_pct"] for p in puntos) + 2.0
    paso = (w_max - w_min) / 20.0
    
    curva_suave = []
    curva_zav = []  # Zero Air Voids curve (Gs = 2.65)
    gs = 2.65
    
    for i in range(21):
        wi = w_min + i * paso
        gamma_fit = a * (wi ** 2) + b * wi + c
        # ZAV: gamma_zav = (Gs * 1.0) / (1 + (wi * Gs / 100))
        gamma_zav = (gs * 1.0) / (1.0 + (wi * gs / 100.0))
        
        curva_suave.append({"w": round(wi, 2), "dry_density": round(max(0.0, gamma_fit), 3)})
        curva_zav.append({"w": round(wi, 2), "zav_density": round(gamma_zav, 3)})

    return {
        "tipo_ensayo": tipo_ensayo.upper(),
        "densidad_maxima_seca_dms": round(dms, 3),
        "humedad_optima_w_opt": round(w_opt, 2),
        "puntos_ensayados": puntos,
        "curva_ajustada": curva_suave,
        "curva_zav_gs_2_65": curva_zav,
        "coeficientes_parabola": {
            "a": round(a, 6),
            "b": round(b, 5),
            "c": round(c, 4)
        }
    }


def calcular_densidad_cono_arena(
    arena_patron_densidad_g_cm3: float,
    constante_cono_g: float,
    arena_inicial_g: float,
    arena_sobrante_g: float,
    suelo_humedo_extraido_g: float,
    humedad_sitio_pct: float,
    dms_proctor_referencia: float,
    exigencia_compactacion_pct: float = 95.0
) -> Dict[str, Any]:
    """
    Calcula el ensayo de cono de arena in situ (IRAM 10536) y el Grado de Compactacion (GC%).
    """
    if arena_patron_densidad_g_cm3 <= 0 or dms_proctor_referencia <= 0:
        raise ValueError("Densidad de arena patron o DMS de referencia invalidas.")

    arena_utilizada_total = arena_inicial_g - arena_sobrante_g
    arena_en_hoyo = arena_utilizada_total - constante_cono_g

    if arena_en_hoyo <= 0:
        raise ValueError("La masa de arena en el hoyo es negativa. Revise las pesadas.")

    volumen_hoyo_cm3 = arena_en_hoyo / arena_patron_densidad_g_cm3
    densidad_humeda = suelo_humedo_extraido_g / volumen_hoyo_cm3
    densidad_seca = densidad_humeda / (1.0 + (humedad_sitio_pct / 100.0))

    grado_compactacion = (densidad_seca / dms_proctor_referencia) * 100.0
    cumple = grado_compactacion >= exigencia_compactacion_pct

    return {
        "volumen_hoyo_cm3": round(volumen_hoyo_cm3, 1),
        "densidad_humeda_g_cm3": round(densidad_humeda, 3),
        "densidad_seca_g_cm3": round(densidad_seca, 3),
        "humedad_sitio_pct": round(humedad_sitio_pct, 2),
        "dms_proctor_referencia": round(dms_proctor_referencia, 3),
        "grado_compactacion_pct": round(grado_compactacion, 1),
        "exigencia_compactacion_pct": exigencia_compactacion_pct,
        "dictamen": "APROBADO" if cumple else "NO CONFORME (Requiere mayor energia de compactacion)"
    }


# ==============================================================================
# 5. CONTROL DE HORMIGON FRESCO EN SITIO (IRAM 1536 / IRAM 1534)
# ==============================================================================

def registrar_control_hormigon_fresco(
    remito_numero: str,
    clase_especificada: str,
    asentamiento_medido_cm: float,
    asentamiento_nominal_cm: float = 10.0,
    tolerancia_cm: float = 2.0,
    temp_ambiente_c: float = 20.0,
    temp_hormigon_c: float = 22.0,
    agua_agregada_litros: float = 0.0,
    aditivo_en_obra: Optional[str] = None,
    probetas_moldeadas: int = 4,
    fecha_moldeo_iso: Optional[str] = None
) -> Dict[str, Any]:
    """
    Evalua el ensayo de asentamiento en Cono de Abrams y proyecta calendario de rotura.
    """
    diferencia = abs(asentamiento_medido_cm - asentamiento_nominal_cm)
    asentamiento_conforme = diferencia <= tolerancia_cm

    alertas = []
    if temp_hormigon_c > 32.0:
        alertas.append("Alerta: Temperatura del hormigon superior a 32 °C (Riesgo de fraguado acelerado y perdida de slump - CIRSOC 201).")
    elif temp_hormigon_c < 10.0:
        alertas.append("Alerta: Baja temperatura en hormigon fresco (Fraguado retardado - extremar proteccion termica).")

    if agua_agregada_litros > 0.0:
        alertas.append(f"Atencion: Se incorporaron {agua_agregada_litros} L de agua en obra sin dosificacion controlada. Afecta relacion a/c y resistencia final.")

    return {
        "remito": remito_numero,
        "clase": clase_especificada.upper(),
        "asentamiento": {
            "medido_cm": round(asentamiento_medido_cm, 1),
            "nominal_cm": round(asentamiento_nominal_cm, 1),
            "tolerancia_cm": round(tolerancia_cm, 1),
            "conforme": asentamiento_conforme
        },
        "temperaturas": {
            "ambiente_c": temp_ambiente_c,
            "hormigon_c": temp_hormigon_c
        },
        "agua_incorporada_l": agua_agregada_litros,
        "aditivo_obra": aditivo_en_obra,
        "probetas_moldeadas": probetas_moldeadas,
        "fechas_ensayo_programadas": {
            "7_dias": "Fecha + 7 dias (Control temprano)",
            "14_dias": "Fecha + 14 dias (Intermedio optativo)",
            "28_dias": "Fecha + 28 dias (Control contractual de resistencia f'c)"
        },
        "alertas": alertas
    }
