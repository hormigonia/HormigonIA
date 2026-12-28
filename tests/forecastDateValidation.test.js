import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

function loadPourDateHelpers(elements = {}, { showToast = vi.fn(), showHint = vi.fn() } = {}) {
  const src = fs.readFileSync(path.join(process.cwd(), "public", "app_v2.js"), "utf8");
  const start = src.indexOf("const POUR_DATE_GRACE_MINUTES = 5;");
  const end = src.indexOf("window.validateForecastDateTimeExplicit = validateForecastDateTimeExplicit;");
  if (start === -1 || end === -1) {
    throw new Error("No se encontraron los helpers de fecha de colada en public/app_v2.js");
  }
  const snippet = src.slice(start, end + "window.validateForecastDateTimeExplicit = validateForecastDateTimeExplicit;".length);
  const sandbox = {
    window: {},
    document: {
      getElementById: (id) => elements[id] || null
    },
    showToast,
    showProduccionWeatherPendingHint: showHint,
    Date,
    Math,
    Number,
    String,
    Boolean
  };
  vm.runInNewContext(snippet, sandbox);
  return sandbox.window;
}

describe("Helpers de fecha/hora de colada (validación explícita + normalización silenciosa)", () => {
  it("calcula fecha/hora futura por defecto (now + 1h redondeado hacia arriba a 15 min) y cruza medianoche", () => {
    const helpers = loadPourDateHelpers();

    const r1 = helpers.computeDefaultFuturePourDateTime(new Date(2026, 11, 27, 10, 17, 42));
    expect(r1).toEqual({
      todayStr: "2026-12-27",
      dateStr: "2026-12-27",
      timeStr: "11:30"
    });

    const r2 = helpers.computeDefaultFuturePourDateTime(new Date(2026, 11, 27, 14, 0, 12));
    expect(r2).toEqual({
      todayStr: "2026-12-27",
      dateStr: "2026-12-27",
      timeStr: "15:00"
    });

    const rMidnight = helpers.computeDefaultFuturePourDateTime(new Date(2026, 11, 27, 23, 17, 0));
    expect(rMidnight).toEqual({
      todayStr: "2026-12-27",
      dateStr: "2026-12-28",
      timeStr: "00:30"
    });
  });

  it("respeta el margen de gracia de 5 minutos (4 min atrás = válido, 6 min atrás = expirado)", () => {
    const helpers = loadPourDateHelpers();
    const now = new Date(2026, 11, 27, 12, 0, 0);

    expect(helpers.isPourDateTimeExpired("2026-12-27", "11:56", now, 5)).toBe(false);
    expect(helpers.isPourDateTimeExpired("2026-12-27", "11:55", now, 5)).toBe(false);
    expect(helpers.isPourDateTimeExpired("2026-12-27", "11:54", now, 5)).toBe(true);
    expect(helpers.isPourDateTimeExpired("2026-12-26", "23:59", now, 5)).toBe(true);
    expect(helpers.isPourDateTimeExpired("2026-12-27", "12:00", now, 5)).toBe(false);
    expect(helpers.isPourDateTimeExpired("", "12:00", now, 5)).toBe(true);
  });

  it("normaliza silenciosamente una fecha vencida o vacía sin emitir toasts ni hints", () => {
    const showToast = vi.fn();
    const showHint = vi.fn();
    const dateInput = { value: "2026-12-26", min: "" };
    const timeInput = { value: "09:00" };
    const helpers = loadPourDateHelpers(
      { inputForecastDate: dateInput, inputForecastTime: timeInput },
      { showToast, showHint }
    );

    const now = new Date(2026, 11, 27, 10, 17, 0);
    const changed = helpers.normalizeForecastDateTimeSilent({ now });

    expect(changed).toBe(true);
    expect(dateInput.min).toBe("2026-12-27");
    expect(dateInput.value).toBe("2026-12-27");
    expect(timeInput.value).toBe("11:30");
    expect(showToast).not.toHaveBeenCalled();
    expect(showHint).not.toHaveBeenCalled();

    // Fecha futura válida no debe sobrescribirse
    dateInput.value = "2026-12-28";
    timeInput.value = "08:00";
    expect(helpers.normalizeForecastDateTimeSilent({ now })).toBe(false);
    expect(dateInput.value).toBe("2026-12-28");
    expect(timeInput.value).toBe("08:00");
  });

  it("valida con toast únicamente en validateForecastDateTimeExplicit({ notify: true })", () => {
    const showToast = vi.fn();
    const showHint = vi.fn();
    const dateInput = { value: "2026-12-26", min: "" };
    const timeInput = { value: "09:00" };
    const helpers = loadPourDateHelpers(
      { inputForecastDate: dateInput, inputForecastTime: timeInput },
      { showToast, showHint }
    );

    const now = new Date(2026, 11, 27, 12, 0, 0);
    const resExpired = helpers.validateForecastDateTimeExplicit({ notify: true, now });
    expect(resExpired).toEqual({ valid: false, reason: "expired" });
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast.mock.calls[0][0]).toContain("no pueden ser inferiores a la hora actual");
    // No sobrescribe silenciosamente el campo recién ingresado por el usuario
    expect(dateInput.value).toBe("2026-12-26");

    showToast.mockClear();
    dateInput.value = "2026-12-27";
    timeInput.value = "11:56"; // 4 min atrás (dentro de tolerancia)
    expect(helpers.validateForecastDateTimeExplicit({ notify: true, now })).toEqual({
      valid: true,
      dateVal: "2026-12-27",
      timeVal: "11:56"
    });
    expect(showToast).not.toHaveBeenCalled();
  });
});
