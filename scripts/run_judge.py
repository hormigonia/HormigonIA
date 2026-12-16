"""
Runner CLI standalone para ejecutar "El Juez" + Hypothesis sin contaminar `requirements.txt`
ni las suites `pytest` normales.

Uso:
  uv run --with-requirements requirements.txt --with hypothesis --with httpx python scripts/run_judge.py
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.tests.judge.engine import run_all_attacks, write_report  # noqa: E402


def main() -> int:
    os.environ.setdefault("PYTHONUTF8", "1")
    summary = run_all_attacks(hypothesis_examples=45)
    report_path = ROOT_DIR / "docs" / "judge_report.md"
    write_report(report_path, summary)

    crit = sum(1 for v in summary.violations if v.severity == "CRÍTICO")
    high = sum(1 for v in summary.violations if v.severity == "ALTO")
    med = sum(1 for v in summary.violations if v.severity == "MEDIO")

    print(
        f"[EL JUEZ] Endpoints: {summary.endpoints_covered} | Requests: {summary.total_requests} | "
        f"Tiempo: {summary.elapsed_seconds}s | Hallazgos: CRITICO={crit}, ALTO={high}, MEDIO={med}"
    )
    print(f"[EL JUEZ] Reporte guardado en: {report_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
