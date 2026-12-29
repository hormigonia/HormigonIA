"""
Traducción determinística al español geotécnico para textos provenientes de Macrostrat.

Solo usa stdlib (`re`). Preserva nombres propios locales (Formación Pampeana,
Pampeano, Puelches, Unidad Basal, etc.) y formatea rangos de edad numéricos
con coma decimal y guion largo (ej. `Quaternary (2.6–0.0 Ma)` -> `Cuaternario (2,6–0,0 Ma)`).
"""

from __future__ import annotations

import re

# Términos de tiempo geológico (eras, períodos, épocas, prefijos estratigráficos).
_AGE_TERMS: list[tuple[str, str]] = [
    ("Undifferentiated", "Indiferenciado"),
    ("Phanerozoic", "Fanerozoico"),
    ("Precambrian", "Precámbrico"),
    ("Proterozoic", "Proterozoico"),
    ("Neoproterozoic", "Neoproterozoico"),
    ("Mesoproterozoic", "Mesoproterozoico"),
    ("Paleoproterozoic", "Paleoproterozoico"),
    ("Archean", "Arcaico"),
    ("Cenozoic", "Cenozoico"),
    ("Mesozoic", "Mesozoico"),
    ("Paleozoic", "Paleozoico"),
    ("Quaternary", "Cuaternario"),
    ("Neogene", "Neógeno"),
    ("Paleogene", "Paleógeno"),
    ("Holocene", "Holoceno"),
    ("Pleistocene", "Pleistoceno"),
    ("Pliocene", "Plioceno"),
    ("Miocene", "Mioceno"),
    ("Oligocene", "Oligoceno"),
    ("Eocene", "Eoceno"),
    ("Paleocene", "Paleoceno"),
    ("Cretaceous", "Cretácico"),
    ("Jurassic", "Jurásico"),
    ("Triassic", "Triásico"),
    ("Permian", "Pérmico"),
    ("Pennsylvanian", "Pensilvánico"),
    ("Mississippian", "Misisípico"),
    ("Carboniferous", "Carbonífero"),
    ("Devonian", "Devónico"),
    ("Silurian", "Silúrico"),
    ("Ordovician", "Ordovícico"),
    ("Cambrian", "Cámbrico"),
    ("Tertiary", "Terciario"),
    ("Present", "Actual"),
    ("Early", "Temprano"),
    ("Middle", "Medio"),
    ("Late", "Tardío"),
    ("Lower", "Inferior"),
    ("Upper", "Superior"),
]

_AGE_MAP_LOWER: dict[str, str] = {en.lower(): es for en, es in _AGE_TERMS}

# Frases compuestas de litología / geología (ordenadas de más larga a más corta).
_COMPOUND_PHRASES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bquaternary\s+unconsolidated\s+deposits\b", re.IGNORECASE), "depósitos no consolidados del Cuaternario"),
    (re.compile(r"\bcenozoic\s+sedimentary\s+rocks\b", re.IGNORECASE), "rocas sedimentarias cenozoicas"),
    (re.compile(r"\bmesozoic\s+sedimentary\s+rocks\b", re.IGNORECASE), "rocas sedimentarias mesozoicas"),
    (re.compile(r"\bpaleozoic\s+sedimentary\s+rocks\b", re.IGNORECASE), "rocas sedimentarias paleozoicas"),
    (re.compile(r"\bcenozoic\s+volcanic\s+rocks\b", re.IGNORECASE), "rocas volcánicas cenozoicas"),
    (re.compile(r"\bmesozoic\s+volcanic\s+rocks\b", re.IGNORECASE), "rocas volcánicas mesozoicas"),
    (re.compile(r"\bmetamorphic\s+rocks\b", re.IGNORECASE), "rocas metamórficas"),
    (re.compile(r"\bsedimentary\s+rocks\b", re.IGNORECASE), "rocas sedimentarias"),
    (re.compile(r"\bvolcanic\s+rocks\b", re.IGNORECASE), "rocas volcánicas"),
    (re.compile(r"\bplutonic\s+rocks\b", re.IGNORECASE), "rocas plutónicas"),
    (re.compile(r"\bigneous\s+rocks\b", re.IGNORECASE), "rocas ígneas"),
    (re.compile(r"\bunconsolidated\s+deposits\b", re.IGNORECASE), "depósitos no consolidados"),
    (re.compile(r"\balluvial\s+deposits\b", re.IGNORECASE), "depósitos aluviales"),
    (re.compile(r"\bcolluvial\s+deposits\b", re.IGNORECASE), "depósitos coluviales"),
    (re.compile(r"\bfluvial\s+deposits\b", re.IGNORECASE), "depósitos fluviales"),
    (re.compile(r"\blacustrine\s+deposits\b", re.IGNORECASE), "depósitos lacustres"),
    (re.compile(r"\bglacial\s+deposits\b", re.IGNORECASE), "depósitos glaciales"),
    (re.compile(r"\bmarine\s+deposits\b", re.IGNORECASE), "depósitos marinos"),
    (re.compile(r"\bcontinental\s+deposits\b", re.IGNORECASE), "depósitos continentales"),
    (re.compile(r"\ba?eolian\s+deposits\b", re.IGNORECASE), "depósitos eólicos"),
    (re.compile(r"\bgypsum\s+evaporites?\b", re.IGNORECASE), "evaporita de yeso"),
    (re.compile(r"\banhydrite\s+evaporites?\b", re.IGNORECASE), "evaporita de anhidrita"),
    (re.compile(r"\bhalite\s+evaporites?\b", re.IGNORECASE), "evaporita de halita"),
    (re.compile(r"\bglacial\s+till\b", re.IGNORECASE), "till glacial"),
]

# Diccionario de litologías y modificadores (en minúsculas).
_LITH_MAP: dict[str, str] = {
    "siliciclastic": "silicoclástico",
    "siliciclastics": "silicoclásticos",
    "carbonate": "carbonático",
    "carbonates": "carbonáticos",
    "evaporite": "evaporita",
    "evaporites": "evaporitas",
    "gypsum": "yeso",
    "anhydrite": "anhidrita",
    "halite": "halita",
    "alluvium": "aluvión",
    "alluvial": "aluvial",
    "colluvium": "coluvión",
    "colluvial": "coluvial",
    "loess": "loess",
    "sand": "arena",
    "sands": "arenas",
    "sandy": "arenoso",
    "sandstone": "arenisca",
    "sandstones": "areniscas",
    "silt": "limo",
    "silts": "limos",
    "silty": "limoso",
    "siltstone": "limolita",
    "clay": "arcilla",
    "clays": "arcillas",
    "clayey": "arcilloso",
    "claystone": "arcillita",
    "mud": "fango",
    "mudstone": "lutita",
    "shale": "lutita",
    "shales": "lutitas",
    "gravel": "grava",
    "gravels": "gravas",
    "gravelly": "gravoso",
    "conglomerate": "conglomerado",
    "conglomerates": "conglomerados",
    "breccia": "brecha",
    "limestone": "caliza",
    "limestones": "calizas",
    "dolomite": "dolomita",
    "dolostone": "dolomía",
    "marl": "marga",
    "chalk": "creta",
    "chert": "sílex",
    "coal": "carbón",
    "peat": "turba",
    "till": "till glacial",
    "glacial": "glacial",
    "fluvial": "fluvial",
    "lacustrine": "lacustre",
    "aeolian": "eólico",
    "eolian": "eólico",
    "marine": "marino",
    "continental": "continental",
    "nonmarine": "no marino",
    "sedimentary": "sedimentario",
    "igneous": "ígneo",
    "volcanic": "volcánico",
    "plutonic": "plutónico",
    "metamorphic": "metamórfico",
    "basalt": "basalto",
    "basalts": "basaltos",
    "andesite": "andesita",
    "rhyolite": "riolita",
    "dacite": "dacita",
    "tuff": "toba",
    "pumice": "pómez",
    "granite": "granito",
    "granites": "granitos",
    "granodiorite": "granodiorita",
    "diorite": "diorita",
    "gabbro": "gabro",
    "gneiss": "gneis",
    "schist": "esquisto",
    "slate": "pizarra",
    "phyllite": "filita",
    "quartzite": "cuarcita",
    "marble": "mármol",
    "amphibolite": "anfibolita",
    "unconsolidated": "no consolidado",
    "deposits": "depósitos",
    "deposit": "depósito",
    "sediments": "sedimentos",
    "sediment": "sedimento",
    "rocks": "rocas",
    "rock": "roca",
    "major": "predominante",
    "minor": "menor",
    "undifferentiated": "indiferenciado",
    "mixed": "mixto",
}

_UNIT_SPANISH_MARKERS = re.compile(
    r"\b(formaci[oó]n|grupo|miembro|complejo|unidad|dep[oó]sitos|rocas|silicocl[aá]stico|aluv[ií][oó]n|arenas|arcillas)\b",
    re.IGNORECASE,
)

# Patrón `<Edad EN> <Litología EN>` (1 palabra de edad + 1 palabra litológica).
_AGE_KEYS_RE = "|".join(re.escape(k) for k in sorted(_AGE_MAP_LOWER.keys(), key=len, reverse=True))
_LITH_KEYS_RE = "|".join(re.escape(k) for k in sorted(_LITH_MAP.keys(), key=len, reverse=True))

_RE_AGE_WORD = re.compile(rf"\b({_AGE_KEYS_RE})\b", re.IGNORECASE)
_RE_LITH_WORD = re.compile(rf"\b({_LITH_KEYS_RE})\b", re.IGNORECASE)
_RE_UNIT_AGE_LITH = re.compile(
    rf"^\s*({_AGE_KEYS_RE})\s+({_LITH_KEYS_RE})\s*$",
    re.IGNORECASE,
)
_RE_AGE_RANGE = re.compile(r"(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*Ma\b")
_RE_SINGLE_AGE = re.compile(r"(\d+)\.(\d+)\s*Ma\b")
_RE_PREFIX_AGE = re.compile(
    r"\b(Early|Middle|Late|Lower|Upper)\s+(" + _AGE_KEYS_RE + r")\b",
    re.IGNORECASE,
)


def _match_initial_case(original: str, translated: str) -> str:
    if not original or not translated:
        return translated
    if original[0].isupper():
        return translated[0].upper() + translated[1:]
    return translated[0].lower() + translated[1:]


def format_age_ranges_es(text: str) -> str:
    """Convierte separadores y punto decimal en rangos de edad (2.6-0.0 Ma -> 2,6–0,0 Ma)."""
    if not text:
        return ""

    def _repl_range(m: re.Match[str]) -> str:
        a = m.group(1).replace(".", ",")
        b = m.group(2).replace(".", ",")
        return f"{a}–{b} Ma"

    out = _RE_AGE_RANGE.sub(_repl_range, text)
    out = _RE_SINGLE_AGE.sub(lambda m: f"{m.group(1)},{m.group(2)} Ma", out)
    return out


def translate_macrostrat_age(text: str) -> str:
    """Traduce edades geológicas y formatea rangos en Ma con coma decimal."""
    raw = str(text or "").strip()
    if not raw:
        return ""

    # Invertir `<Early|Middle|Late|Lower|Upper> <Period>` -> `<Periodo> <temprano|medio|tardío|inferior|superior>`.
    def _repl_prefix(m: re.Match[str]) -> str:
        pref_en = m.group(1).lower()
        base_en = m.group(2).lower()
        pref_es = _AGE_MAP_LOWER.get(pref_en, m.group(1))
        base_es = _AGE_MAP_LOWER.get(base_en, m.group(2))
        return f"{base_es} {pref_es.lower()}"

    out = _RE_PREFIX_AGE.sub(_repl_prefix, raw)
    out = _RE_AGE_WORD.sub(lambda m: _AGE_MAP_LOWER.get(m.group(1).lower(), m.group(1)), out)
    out = format_age_ranges_es(out)
    # Normalizar guion simple entre nombres de épocas si aplica (ej. "Pleistoceno - Holoceno").
    out = re.sub(r"\s+-\s+", " – ", out)
    return out


def translate_macrostrat_lith(text: str) -> str:
    """Traduce descripciones o listas de litología preservando capitalización inicial."""
    raw = str(text or "").strip()
    if not raw:
        return ""

    starts_upper = raw[0].isupper()
    out = raw
    for pattern, repl in _COMPOUND_PHRASES:
        out = pattern.sub(repl, out)

    out = _RE_LITH_WORD.sub(lambda m: _LITH_MAP.get(m.group(1).lower(), m.group(1)), out)
    out = _RE_AGE_WORD.sub(lambda m: _AGE_MAP_LOWER.get(m.group(1).lower(), m.group(1)).lower(), out)
    out = format_age_ranges_es(out)

    if not out:
        return out
    if starts_upper:
        return out[0].upper() + out[1:]
    return out[0].lower() + out[1:]


def translate_macrostrat_unit_name(text: str) -> str:
    """
    Traduce nombres genéricos de unidades Macrostrat en inglés
    (ej. `Quaternary Siliciclastic` -> `Silicoclástico del Cuaternario`)
    sin alterar nombres propios locales (ej. `Formación Pampeana`, `Puelches`).
    """
    raw = str(text or "").strip()
    if not raw:
        return ""

    # Preservar nombres locales ya expresados en español.
    if _UNIT_SPANISH_MARKERS.search(raw):
        return raw

    # Verificar frases compuestas exactas (ej. "Cenozoic sedimentary rocks").
    for pattern, repl in _COMPOUND_PHRASES:
        if pattern.fullmatch(raw):
            return _match_initial_case(raw, repl)

    # Patrón genérico "<Edad> <Litología>" (ej. "Quaternary Siliciclastic").
    m = _RE_UNIT_AGE_LITH.match(raw)
    if m:
        age_es = _AGE_MAP_LOWER.get(m.group(1).lower(), m.group(1))
        lith_es = _LITH_MAP.get(m.group(2).lower(), m.group(2))
        lith_cap = lith_es[0].upper() + lith_es[1:]
        return f"{lith_cap} del {age_es}"

    # Si todo el nombre es exclusivamente una litología conocida (ej. "Siliciclastic").
    low = raw.lower()
    if low in _LITH_MAP:
        return _match_initial_case(raw, _LITH_MAP[low])

    # Si todo el nombre es exclusivamente una edad conocida.
    if low in _AGE_MAP_LOWER:
        return _AGE_MAP_LOWER[low]

    # Si no encaja en patrones genéricos en inglés, preservar intacto (nombres propios).
    return raw


def translate_macrostrat_description(text: str) -> str:
    """Traduce frases y términos geológicos en descripciones largas sin dañar textos en español."""
    raw = str(text or "").strip()
    if not raw:
        return ""

    starts_upper = raw[0].isupper()
    out = raw
    for pattern, repl in _COMPOUND_PHRASES:
        out = pattern.sub(repl, out)

    out = _RE_PREFIX_AGE.sub(
        lambda m: f"{_AGE_MAP_LOWER.get(m.group(2).lower(), m.group(2))} {_AGE_MAP_LOWER.get(m.group(1).lower(), m.group(1)).lower()}",
        out,
    )
    out = _RE_LITH_WORD.sub(lambda m: _LITH_MAP.get(m.group(1).lower(), m.group(1)), out)
    out = _RE_AGE_WORD.sub(lambda m: _AGE_MAP_LOWER.get(m.group(1).lower(), m.group(1)), out)
    out = format_age_ranges_es(out)

    if starts_upper and out:
        return out[0].upper() + out[1:]
    return out
