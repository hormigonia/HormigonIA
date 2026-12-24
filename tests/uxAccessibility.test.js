import { beforeEach, describe, expect, it } from "vitest";
import {
  enhanceControlAccessibility,
  installWheelGuard,
  resetUxAccessibilityForTests,
  upgradeTooltips
} from "../src/lib/uxAccessibility.js";

function makeEl(tagName, attrs = {}) {
  const attrMap = new Map();
  const classSet = new Set();
  const children = [];
  const el = {
    tagName: tagName.toUpperCase(),
    id: attrs.id || "",
    name: attrs.name || "",
    type: attrs.type || "",
    value: attrs.value || "",
    className: attrs.className || "",
    textContent: attrs.textContent || "",
    dataset: { ...(attrs.dataset || {}) },
    parentElement: null,
    previousElementSibling: null,
    cells: [],
    cellIndex: 0,
    getAttribute(k) {
      if (k === "type" && el.type) return el.type;
      return attrMap.has(k) ? attrMap.get(k) : null;
    },
    setAttribute(k, v) {
      attrMap.set(k, String(v));
      if (k === "id") el.id = String(v);
      if (k === "type") el.type = String(v);
      if (k === "name") el.name = String(v);
    },
    removeAttribute(k) {
      attrMap.delete(k);
    },
    hasAttribute(k) {
      return attrMap.has(k);
    },
    appendChild(child) {
      child.parentElement = el;
      children.push(child);
      return child;
    },
    closest(sel) {
      let curr = el;
      while (curr) {
        const parts = sel.split(",").map((s) => s.trim().toLowerCase());
        if (parts.includes(curr.tagName.toLowerCase())) return curr;
        curr = curr.parentElement;
      }
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      const visit = (node) => {
        for (const ch of node._children || []) {
          if (sel === "[title]" && ch.hasAttribute("title")) out.push(ch);
          if (sel === "input, select, textarea" && ["INPUT", "SELECT", "TEXTAREA"].includes(ch.tagName)) out.push(ch);
          if (sel === "thead tr" && ch.tagName === "TR" && node.tagName === "THEAD") out.push(ch);
          visit(ch);
        }
      };
      visit(el);
      return out;
    },
    querySelector() {
      return null;
    },
    classList: {
      add: (c) => classSet.add(c),
      remove: (c) => classSet.delete(c),
      contains: (c) => classSet.has(c)
    },
    _children: children
  };
  for (const [k, v] of Object.entries(attrs)) {
    if (!["id", "name", "type", "value", "className", "textContent", "dataset"].includes(k)) {
      attrMap.set(k, String(v));
    }
  }
  if (attrs.type) attrMap.set("type", String(attrs.type));
  return el;
}

describe("uxAccessibility", () => {
  beforeEach(() => {
    resetUxAccessibilityForTests();
  });

  it("blocks wheel mutation on focused input[type=number]", () => {
    const listeners = new Map();
    const inp = makeEl("input", { type: "number", value: "25" });
    const fakeDoc = {
      activeElement: inp,
      addEventListener: (name, fn) => listeners.set(name, fn)
    };
    installWheelGuard(fakeDoc);
    expect(listeners.has("wheel")).toBe(true);

    let prevented = false;
    listeners.get("wheel")({
      target: inp,
      preventDefault: () => {
        prevented = true;
      }
    });
    expect(prevented).toBe(true);
    expect(inp.value).toBe("25");
  });

  it("assigns autocomplete=off to technical inputs and preserves semantic email/password", () => {
    const root = makeEl("div");
    const email = makeEl("input", { type: "email", id: "inputAuthEmail" });
    const pass = makeEl("input", { type: "password", id: "inputAuthPassword" });
    const tech = makeEl("input", { type: "text", id: "inputMassG", inputmode: "decimal" });
    root.appendChild(email);
    root.appendChild(pass);
    root.appendChild(tech);

    enhanceControlAccessibility(root);
    expect(email.getAttribute("autocomplete")).toBe("email");
    expect(pass.getAttribute("autocomplete")).toBe("current-password");
    expect(tech.getAttribute("autocomplete")).toBe("off");
    expect(tech.getAttribute("spellcheck")).toBe("false");
  });

  it("adds descriptive aria-label to orphaned table and standalone controls without altering id/name/data-*", () => {
    const root = makeEl("div");
    const table = makeEl("table");
    const thead = makeEl("thead");
    const hr = makeEl("tr");
    const th0 = makeEl("th", { textContent: "Tamiz" });
    const th1 = makeEl("th", { textContent: "Arena (%)" });
    hr.cells = [th0, th1];
    hr.appendChild(th0);
    hr.appendChild(th1);
    thead.appendChild(hr);

    const tbody = makeEl("tbody");
    const tr = makeEl("tr");
    const td0 = makeEl("td", { textContent: "4,75 mm" });
    td0.cellIndex = 0;
    const td1 = makeEl("td");
    td1.cellIndex = 1;
    const inp = makeEl("input", {
      type: "text",
      id: "sieve_475_arena",
      name: "sieve_475_arena",
      dataset: { sieve: "4.75" }
    });
    td1.appendChild(inp);
    tr.cells = [td0, td1];
    tr.appendChild(td0);
    tr.appendChild(td1);
    tbody.appendChild(tr);

    table.appendChild(thead);
    table.appendChild(tbody);

    const sel = makeEl("select", { id: "optHistoryFilterSelect" });
    root.appendChild(table);
    root.appendChild(sel);

    const fixed = enhanceControlAccessibility(root);
    expect(fixed).toBe(2);
    expect(inp.id).toBe("sieve_475_arena");
    expect(inp.name).toBe("sieve_475_arena");
    expect(inp.dataset.sieve).toBe("4.75");
    expect(inp.getAttribute("aria-label")).toContain("4,75 mm");
    expect(inp.getAttribute("aria-label")).toContain("Arena");
    expect(sel.getAttribute("aria-label")).toBe("Filtrar historial de optimización y carbono");
  });

  it("upgrades [title] to data-tooltip and makes informative labels focusable", () => {
    const root = makeEl("div");
    const lbl = makeEl("label", { title: "Relación agua/cemento máxima permitida" });
    const btn = makeEl("button", { title: "Ayuda rápida" });
    const iframe = makeEl("iframe", { title: "Mapa embebido" });
    root.appendChild(lbl);
    root.appendChild(btn);
    root.appendChild(iframe);

    const count = upgradeTooltips(root);
    expect(count).toBe(2);
    expect(lbl.getAttribute("title")).toBeNull();
    expect(lbl.dataset.tooltip).toBe("Relación agua/cemento máxima permitida");
    expect(lbl.getAttribute("tabindex")).toBe("0");
    expect(btn.dataset.tooltip).toBe("Ayuda rápida");
    expect(btn.getAttribute("tabindex")).toBeNull();
    expect(iframe.getAttribute("title")).toBe("Mapa embebido");
  });
});
