// La liquidación económica procede del Excel; aquí solo se ajusta la cuota visible.
const applyVoidAdjustment = (row) => {
  // Deshacer ajustes antiguos guardados en caché: Notas ya no determina la cuota.
  const {cuotaOriginal, cuotaAjustada, ...base} = row;
  const original = cuotaOriginal ?? row.cuota;
  base.cuota = original;
  const statuses = `${row.resultadoSelecciones || ""} ${row.apuesta || ""}`;
  const normalized = statuses.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const raw = String(row.cuotaNull ?? "").trim();
  if (!/↩|\b(?:anulad[oa]|nulo|void|push|cancelad[oa])\b/u.test(normalized) || !/^\d+(?:[.,]\d+)?$/.test(raw)) return base;
  const odd = Number(raw.replace(",", "."));
  if (!Number.isFinite(odd) || odd < 1) return base;
  return {...base, cuotaOriginal: original, cuota: raw, cuotaAjustada: true};
};

const adjustedOddMarkup = (row, format, escape) => row.cuotaAjustada
  ? `<span class="adjusted-odd"><del>${escape(String(format(row.cuotaOriginal)).replace(".", ","))}</del><span aria-hidden="true">→</span><span>${escape(String(format(row.cuota)).replace(".", ","))}</span></span>`
  : escape(format(row.cuota));

const toggle = document.querySelector("[data-nav-toggle]");
const nav = document.querySelector("[data-nav]");
const TELEGRAM_URL = "https://t.me/SigmaBetES";

document.querySelectorAll("[data-telegram-link]").forEach((link) => {
  link.setAttribute("href", TELEGRAM_URL);
});

// La caché pública dura solo mientras esta página permanece abierta.
const publicDatasetCache = new Map();
try {
  for (const key of Object.keys(window.localStorage)) {
    if (key.startsWith("sigmabet:registry:") || key.startsWith("sigmabet:home:")) {
      window.localStorage.removeItem(key);
    }
  }
} catch { /* El bloqueo del almacenamiento no impide consultar el registro. */ }

const fetchWithTimeout = async (url, options = {}, timeoutMs = 10000) => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
};

if (toggle && nav) {
  const setNavOpen = (isOpen) => {
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.setAttribute("aria-label", isOpen ? "Cerrar menú" : "Abrir menú");
    nav.classList.toggle("is-open", isOpen);
    document.body.classList.toggle("nav-is-open", isOpen);
  };

  toggle.addEventListener("click", () => {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    setNavOpen(!isOpen);
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setNavOpen(false));
  });
}

const signalFeed = document.querySelector("[data-signal-feed]");
const signalNavLink = document.querySelector('.site-nav a[href="senal-sigma.html"]');

if (signalNavLink || signalFeed) {
  const legacyTrackingSheet =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vQF6IjnBd19bjJ8Ws5La0n8FBKmh-ad3Kfj89CQRCKi3JrbsTGcuIn6WJaqkQXL_A/pub?gid=544576635&single=true&output=csv";
  const signalSheetUrl = signalFeed?.dataset.sheetUrl?.trim() || signalNavLink?.dataset.signalSheetUrl?.trim() || "";
  const signalDedicatedFlag = signalFeed?.dataset.dedicatedSheet === "true" || signalNavLink?.dataset.dedicatedSheet === "true";
  const signalDedicatedSheet = signalDedicatedFlag && signalSheetUrl !== legacyTrackingSheet;
  const signalSheetReady = Boolean(signalSheetUrl) && (!signalDedicatedFlag || signalDedicatedSheet);
  const signalRefreshMs = Number(signalFeed?.dataset.refreshMs || 60000);
  const signalTargets = {
    badges: signalFeed ? [...signalFeed.querySelectorAll("[data-signal-badge]")] : [],
    titles: signalFeed ? [...signalFeed.querySelectorAll("[data-signal-title]")] : [],
    copies: signalFeed ? [...signalFeed.querySelectorAll("[data-signal-copy]")] : [],
    count: signalFeed?.querySelector("[data-signal-count]"),
    rows: signalFeed?.querySelector("[data-signal-rows]"),
    radarTitle: signalFeed?.querySelector("[data-signal-radar-title]"),
    radarMeta: signalFeed?.querySelector("[data-signal-radar-meta]"),
    radarOdd: signalFeed?.querySelector("[data-signal-radar-odd]"),
    radarCountdown: signalFeed?.querySelector("[data-signal-radar-countdown]"),
    match: signalFeed?.querySelector("[data-signal-match]"),
    accessLinks: signalFeed ? [...signalFeed.querySelectorAll("[data-signal-access]")] : [],
    accessTitle: signalFeed?.querySelector("[data-signal-access-title]"),
    accessCopy: signalFeed?.querySelector("[data-signal-access-copy]"),
    accessDate: signalFeed?.querySelector("[data-signal-access-date]"),
    accessOdd: signalFeed?.querySelector("[data-signal-access-odd]"),
    accessStake: signalFeed?.querySelector("[data-signal-access-stake]"),
    accessPrice: signalFeed?.querySelector("[data-signal-access-price]"),
    countdown: signalFeed?.querySelector("[data-signal-countdown]"),
    countdownCard: signalFeed?.querySelector("[data-signal-countdown-card]"),
    countdownCopy: signalFeed?.querySelector("[data-signal-countdown-copy]"),
    countdownLabel: signalFeed?.querySelector("[data-signal-countdown-label]"),
    performanceTotal: signalFeed?.querySelector("[data-signal-performance-total]"),
    performanceWins: signalFeed?.querySelector("[data-signal-performance-wins]"),
    performanceHit: signalFeed?.querySelector("[data-signal-performance-hit]"),
    performanceProfit: signalFeed?.querySelector("[data-signal-performance-profit]"),
  };
  let signalCountdownDeadline = null;

  const signalNormalize = (value) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const signalText = (value, fallback = "--") => {
    const text = String(value ?? "").trim();
    return text || fallback;
  };

  const signalEscape = (value) =>
    signalText(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");

  const signalNumber = (value) => {
    const parsed = Number.parseFloat(
      String(value ?? "")
        .replace("%", "")
        .replace("u", "").replace("−", "-")
        .replace(",", ".")
        .replace(/[^\d.-]/g, "")
    );
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const signalUnits = (value) => {
    const number = signalNumber(value);
    return `${number > 0 ? "+" : ""}${number.toFixed(2)} u`;
  };

  const signalCsv = (csv) => {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let index = 0; index < csv.length; index += 1) {
      const char = csv[index];
      const next = csv[index + 1];
      if (char === '"' && quoted && next === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = !quoted;
      } else if (char === "," && !quoted) {
        row.push(field);
        field = "";
      } else if ((char === "\n" || char === "\r") && !quoted) {
        if (char === "\r" && next === "\n") index += 1;
        row.push(field);
        if (row.some((cell) => String(cell).trim())) rows.push(row);
        row = [];
        field = "";
      } else {
        field += char;
      }
    }

    row.push(field);
    if (row.some((cell) => String(cell).trim())) rows.push(row);
    return rows;
  };

  const signalAliases = {
    fecha: ["fecha", "dia", "día"],
    competition: ["competicion", "competición", "liga", "torneo"],
    partido: ["partido", "evento", "encuentro", "match"],
    apuesta: ["apuesta", "pick", "seleccion", "selección", "mercado"],
    cuota: ["cuota", "odd"],
    valorSigma: ["ev estimado"],
    resultado: ["resultado", "estado", "resultado pick"],
    stake: ["stake"],
    profit: ["u / profit", "u/profit", "profit", "unidades", "uds", "beneficio", "lucro"],
    tipo: ["tipo", "tipo de apuesta", "tipo de pick"],
    price: ["precio", "importe", "coste", "precio acceso", "precio señal", "precio senal"],
    accessUrl: ["enlace acceso", "link acceso", "url acceso", "enlace de acceso", "pasarela", "pago", "link pago", "enlace pago"],
    accessUntil: [
      "disponible hasta",
      "disponible durante",
      "fin acceso",
      "fecha fin",
      "fecha limite",
      "fecha límite",
      "caduca",
      "cierre acceso",
      "hasta",
      "hora limite",
      "hora límite",
      "hora cierre",
    ],
  };

  const signalColumn = (headers, aliases) => headers.findIndex((header) => aliases.includes(signalNormalize(header)));
  const signalCell = (row, headers, key) => {
    const index = signalColumn(headers, signalAliases[key]);
    return index >= 0 ? row[index] : "";
  };

  const signalRowsFromCsv = (csvText) => {
    const csvRows = signalCsv(csvText);
    const headerIndex = csvRows.findIndex((row) => {
      const normalized = row.map(signalNormalize);
      const hasDate = normalized.some((cell) => signalAliases.fecha.includes(cell));
      const hasResult = normalized.some((cell) => signalAliases.resultado.includes(cell));
      const hasPickish = normalized.some((cell) =>
        [...signalAliases.apuesta, ...signalAliases.partido].includes(cell)
      );
      return hasDate && hasResult && hasPickish;
    });
    if (headerIndex < 0) return [];
    const headers = csvRows[headerIndex];

    return csvRows
      .slice(headerIndex + 1)
      .map((row) => {
        const apuesta = signalCell(row, headers, "apuesta");
        const rawType = signalCell(row, headers, "tipo");
        const explicitSignal =
          signalNormalize(rawType).includes("senal sigma") ||
          signalNormalize(rawType).includes("dorado") ||
          signalNormalize(apuesta).includes("senal sigma") ||
          signalNormalize(apuesta).includes("dorado");
        const inferredType = explicitSignal
            ? "Señal Sigma"
            : rawType;

        return {
          fecha: signalCell(row, headers, "fecha"),
          competition: signalCell(row, headers, "competition"),
          partido: signalCell(row, headers, "partido"),
          apuesta,
          cuota: signalCell(row, headers, "cuota"),
          valorSigma: signalCell(row, headers, "valorSigma"),
          resultado: signalCell(row, headers, "resultado"),
          stake: signalCell(row, headers, "stake"),
          profit: signalCell(row, headers, "profit"),
          tipo: inferredType,
          price: signalCell(row, headers, "price"),
          accessUrl: signalCell(row, headers, "accessUrl"),
          accessUntil: signalCell(row, headers, "accessUntil"),
          isExplicitSignal: explicitSignal,
        };
      })
      .filter((row) => row.fecha || row.competition || row.partido || row.apuesta || row.resultado)
      .filter((row) => signalDedicatedSheet || row.isExplicitSignal || signalNormalize(row.tipo).includes("senal sigma"));
  };

  const signalIsActive = (row) =>
    ["pendiente", "pending", "activa", "activo", "abierta", "abierto", "en vivo", "live"].includes(
      signalNormalize(row.resultado)
    );
  const signalIsClosed = (row) =>
    ["ganado", "ganada", "verde", "win", "perdido", "perdida", "rojo", "loss", "nulo", "nula", "void"].includes(
      signalNormalize(row.resultado)
    );

  const signalResultLabel = (row) => {
    if (signalIsActive(row)) return "Activa";
    const clean = signalNormalize(row.resultado);
    if (["ganado", "ganada", "verde", "win"].includes(clean)) return "Ganada";
    if (["perdido", "perdida", "rojo", "loss"].includes(clean)) return "Perdida";
    if (["nulo", "nula", "void"].includes(clean)) return "Nula";
    return signalText(row.resultado, "Cerrada");
  };

  const signalResultClass = (row) => {
    if (signalIsActive(row)) return "pill-gold";
    const clean = signalNormalize(row.resultado);
    if (["ganado", "ganada", "verde", "win"].includes(clean)) return "pill-win";
    if (["perdido", "perdida", "rojo", "loss"].includes(clean)) return "pill-loss";
    if (["nulo", "nula", "void"].includes(clean)) return "pill-null";
    return "pill-pending";
  };

  const signalItemClass = (row) => {
    if (signalIsActive(row)) return "is-active";
    const clean = signalNormalize(row.resultado);
    if (["ganado", "ganada", "verde", "win"].includes(clean)) return "is-win";
    if (["perdido", "perdida", "rojo", "loss"].includes(clean)) return "is-loss";
    return "";
  };

  const signalIsWin = (row) => ["ganado", "ganada", "verde", "win"].includes(signalNormalize(row.resultado));

  const signalPickParts = (value) =>
    signalText(value, "")
      .split(/\s+\+\s+|\r?\n+/)
      .map((part) => part.trim())
      .filter(Boolean);

  const signalAccessHref = (value) => {
    const text = signalText(value, "");
    if (/^https?:\/\//i.test(text)) return text;
    if (/^www\./i.test(text)) return `https://${text}`;
    return "";
  };

  const signalParseDate = (value, baseDate = "") => {
    const text = signalText(value, "").replace(/\s+/g, " ");
    if (!text) return null;

    if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
      const parsed = new Date(text);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    const dateMatch = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (dateMatch) {
      const [, day, month, year, hour = "23", minute = "59", second = "59"] = dateMatch;
      const fullYear = Number(year.length === 2 ? `20${year}` : year);
      const parsed = new Date(fullYear, Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    const timeMatch = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    const baseMatch = signalText(baseDate, "").match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
    if (timeMatch && baseMatch) {
      const [, day, month, year] = baseMatch;
      const [, hour, minute, second = "0"] = timeMatch;
      const fullYear = Number(year.length === 2 ? `20${year}` : year);
      const parsed = new Date(fullYear, Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    return null;
  };

  const signalCountdownText = (milliseconds) => {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const two = (value) => String(value).padStart(2, "0");
    return days > 0 ? `${days}d ${two(hours)}:${two(minutes)}:${two(seconds)}` : `${two(hours)}:${two(minutes)}:${two(seconds)}`;
  };

  const signalUpdateCountdown = () => {
    if (!signalTargets.countdown) return false;
    const hasDeadline = signalCountdownDeadline instanceof Date && !Number.isNaN(signalCountdownDeadline.getTime());
    signalTargets.countdownCard?.classList.toggle("has-deadline", hasDeadline);

    if (!hasDeadline) {
      signalTargets.countdown.textContent = "--:--:--";
      if (signalTargets.radarCountdown) signalTargets.radarCountdown.textContent = "--:--:--";
      if (signalTargets.countdownLabel) signalTargets.countdownLabel.textContent = "Tiempo de acceso";
      if (signalTargets.countdownCopy) signalTargets.countdownCopy.textContent = "La ventana de compra se mostrará cuando haya una señal activa.";
      return false;
    }

    const remaining = signalCountdownDeadline.getTime() - Date.now();
    const expired = remaining <= 0;
    signalTargets.countdown.textContent = signalCountdownText(remaining);
    if (signalTargets.radarCountdown) signalTargets.radarCountdown.textContent = signalCountdownText(remaining);
    if (signalTargets.countdownLabel) signalTargets.countdownLabel.textContent = expired ? "Compra cerrada" : "Disponible durante";
    if (signalTargets.countdownCopy) {
      signalTargets.countdownCopy.textContent = expired
        ? "La ventana de compra ha finalizado."
        : "Compra disponible durante el tiempo indicado.";
    }
    signalTargets.countdownCard?.classList.toggle("is-expired", expired);
    return expired;
  };

  const renderSignalState = (signalRows) => {
    const activeRows = signalRows.filter(signalIsActive);
    const activeSignal = activeRows[0];
    const hasActiveSignal = activeRows.length > 0;
    const accessUrl = hasActiveSignal ? signalAccessHref(activeSignal.accessUrl) : "";
    const hasAccessUrl = Boolean(accessUrl);
    signalCountdownDeadline = hasActiveSignal ? signalParseDate(activeSignal.accessUntil, activeSignal.fecha) : null;
    const accessExpired = signalUpdateCountdown();
    const accessAvailable = hasActiveSignal && hasAccessUrl && !accessExpired;
    document.body.classList.toggle("has-active-signal", hasActiveSignal);
    signalNavLink?.classList.toggle("signal-nav-active", hasActiveSignal);

    signalTargets.badges.forEach((target) => {
      target.textContent = hasActiveSignal ? "Estado: Señal Sigma activa" : "Estado: Sin Señal Sigma activa";
    });
    signalTargets.titles.forEach((target) => {
      target.textContent = hasActiveSignal ? "Señal detectada" : "Sin señal detectada";
    });
    if (signalTargets.match) {
      signalTargets.match.textContent = hasActiveSignal ? signalText(activeSignal.partido, "Encuentro detectado") : "Sin encuentro activo";
    }
    signalTargets.copies.forEach((target) => {
      target.textContent = hasActiveSignal
        ? "Señal Sigma es una apuesta puntual que supera nuestro filtro habitual de análisis y confianza. No es apuesta segura y quedará registrada al cierre."
        : "Una Señal Sigma solo aparece cuando el análisis supera nuestro filtro habitual. Si no hay valor suficiente, no se abre ninguna señal.";
    });
    if (signalTargets.count) {
      const closedRows = signalRows.filter(signalIsClosed);
      signalTargets.count.textContent = `${closedRows.length} ${closedRows.length === 1 ? "señal" : "señales"}`;
    }
    const closedRows = signalRows.filter(signalIsClosed);
    const wins = closedRows.filter(signalIsWin).length;
    const profit = closedRows.reduce((sum, row) => sum + signalNumber(row.profit), 0);
    if (signalTargets.performanceTotal) signalTargets.performanceTotal.textContent = String(closedRows.length);
    if (signalTargets.performanceWins) signalTargets.performanceWins.textContent = String(wins);
    if (signalTargets.performanceHit) {
      signalTargets.performanceHit.textContent = closedRows.length ? `${((wins / closedRows.length) * 100).toFixed(1)}%` : "0%";
    }
    if (signalTargets.performanceProfit) {
      signalTargets.performanceProfit.textContent = signalUnits(profit);
      signalTargets.performanceProfit.className = profit > 0 ? "is-positive" : profit < 0 ? "is-negative" : "";
    }
    if (signalTargets.radarTitle) {
      signalTargets.radarTitle.textContent = hasActiveSignal ? signalText(activeSignal.partido, "Señal detectada") : "Lectura detectada";
    }
    if (signalTargets.radarMeta) {
      signalTargets.radarMeta.textContent = hasActiveSignal
        ? `${signalText(activeSignal.fecha, "--")} · ${signalText(activeSignal.competition, "Señal Sigma")}`
        : "Señal activa";
    }
    if (signalTargets.radarOdd) {
      const cuota = signalText(activeSignal?.cuota, "");
      const stake = signalText(activeSignal?.stake, "");
      signalTargets.radarOdd.textContent = hasActiveSignal
        ? `${cuota ? `Cuota ${cuota}` : "Pendiente"}${stake ? ` · Stake ${stake}` : ""}`
        : "Pendiente";
    }
    if (signalTargets.accessTitle) {
      signalTargets.accessTitle.textContent = accessAvailable ? "Compra abierta" : hasActiveSignal ? "Compra no disponible" : "Sin Señal Sigma activa";
    }
    if (signalTargets.accessCopy) {
      signalTargets.accessCopy.textContent = hasActiveSignal
        ? "Compra puntual de una lectura de mayor confianza. Tras el pago, se entrega acceso al canal privado de esta señal concreta."
        : "No abrimos una señal si no encontramos valor suficiente.";
    }
    if (signalTargets.accessDate) signalTargets.accessDate.textContent = hasActiveSignal ? signalText(activeSignal.fecha) : "--";
    if (signalTargets.accessOdd) signalTargets.accessOdd.textContent = hasActiveSignal ? signalText(activeSignal.cuota) : "--";
    if (signalTargets.accessStake) signalTargets.accessStake.textContent = hasActiveSignal ? signalText(activeSignal.stake) : "--";
    if (signalTargets.accessPrice) signalTargets.accessPrice.textContent = hasActiveSignal ? signalText(activeSignal.price, "No publicado") : "--";
    signalTargets.accessLinks.forEach((target) => {
      const href = accessAvailable ? accessUrl : TELEGRAM_URL;
      target.classList.toggle("is-disabled", hasActiveSignal && !accessAvailable);
      target.setAttribute("aria-disabled", String(hasActiveSignal && !accessAvailable));
      target.setAttribute("href", href);
      target.setAttribute("target", "_blank");
      target.setAttribute("rel", "noreferrer");
      target.textContent = accessAvailable
        ? "Comprar acceso"
        : hasActiveSignal
          ? "Compra no disponible"
          : "Recibir avisos en Telegram";
    });
  };

  const renderSignalRows = (signalRows) => {
    if (!signalTargets.rows) return;
    const closedRows = signalRows.filter(signalIsClosed);
    if (!closedRows.length) {
      signalTargets.rows.innerHTML = '<div class="signal-empty">Aún no hay señales registradas.</div>';
      return;
    }

    signalTargets.rows.innerHTML = [...closedRows]
      .reverse()
      .map((row) => {
        const profit = signalNumber(row.profit);
        const profitClass = profit > 0 ? "is-positive" : profit < 0 ? "is-negative" : "";
        const parts = signalPickParts(row.apuesta);

        return `
          <details class="signal-registry-item ${signalItemClass(row)}">
            <summary>
              <div class="signal-card-main">
                <span class="signal-card-date">${signalEscape(row.fecha)}</span>
                <strong>${signalEscape(row.partido || "Señal Sigma")}</strong>
                <div class="signal-card-meta">
                  <span>${signalEscape(row.competition || "SigmaBet")}</span>
                  <span>Cuota <b>${signalEscape(row.cuota)}</b></span>
                  <span>Stake <b>${signalEscape(row.stake || "--")}</b></span>
                </div>
              </div>
              <div class="signal-card-result">
                <span class="pill ${signalResultClass(row)}">${signalEscape(signalResultLabel(row))}</span>
                <strong class="signal-card-profit ${profitClass}">${signalUnits(row.profit)}</strong>
                <span class="pending-toggle"></span>
              </div>
            </summary>
            <div class="signal-registry-expanded">
              <div class="pick-timeline">${(parts.length ? parts : [row.apuesta || "Señal registrada"])
                .map((part) => `<div class="pick-step">${signalEscape(part)}</div>`)
                .join("")}</div>
            </div>
          </details>
        `;
      })
      .join("");
  };

  const loadSignalState = async () => {
    if (!signalSheetReady) {
      renderSignalState([]);
      if (signalTargets.rows) {
        signalTargets.rows.innerHTML =
          '<div class="signal-empty">El estado de la Señal Sigma no está disponible ahora mismo.</div>';
      }
      return;
    }

    try {
      const separator = signalSheetUrl.includes("?") ? "&" : "?";
      const response = await fetchWithTimeout(`${signalSheetUrl}${separator}_=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`La fuente de datos respondió ${response.status}`);
      const signalRows = signalRowsFromCsv(await response.text());
      renderSignalState(signalRows);
      renderSignalRows(signalRows);
    } catch (error) {
      renderSignalState([]);
      if (signalTargets.rows) {
        signalTargets.rows.innerHTML = '<div class="signal-empty">No he podido conectar con el tracker.</div>';
      }
    }
  };

  loadSignalState();
  if (signalRefreshMs > 0) window.setInterval(loadSignalState, signalRefreshMs);
  window.setInterval(signalUpdateCountdown, 1000);
}

const registry = document.querySelector("[data-registry]");

if (registry) (async () => {
  const { betCard } = await import("./bet-view.mjs");
  const { registrySummary, resultBreakdown, registryPeriod } = await import("./registry-stats.mjs");
  const { labels, newest, publicationId, registryIds, selections, dateLabel, status: state } = await import("./publication.mjs");
  const initial = new URLSearchParams(location.search);
  const rangeNav = registry.querySelector(".sb-ranges");
  const ranges = rangeNav.querySelectorAll("[data-range]");
  let preset = "all";
  const rowsTarget = registry.querySelector("[data-registry-rows]");
  const chartTarget = registry.querySelector("[data-registry-chart]");
  const countTarget = registry.querySelector("[data-registry-count]");
  const statusTarget = registry.querySelector("[data-registry-status]");
  const registryOverview = registry.querySelector(".registry-overview");
  const filters = {time:"custom", from:"", to:""};
  const summaryTargets = {
    total: registry.querySelector('[data-summary="total"]'),
    hit: registry.querySelector('[data-summary="hit"]'),
    balance: registry.querySelector('[data-summary="balance"]'),
    yield: registry.querySelector('[data-summary="yield"]'),
    avgOdd: registry.querySelector('[data-summary="avgOdd"]'),
  };
  let registrySource = "fresh";
  const apiUrl = registry.dataset.apiUrl?.trim();
  const sheetUrl = registry.dataset.sheetUrl?.trim();
  const refreshMs = Number(registry.dataset.refreshMs || 60000);
  const registryCacheKey = `sigmabet:registry:${apiUrl || sheetUrl || "default"}`;
  let registryRows = [];
  let betIds = new Map();
  let registryBalance;
  let registryUpdatedAt = "";
  let registryHasRenderedData = false;
  let registryHasTerminalError = false;
  const loadingMarkup = '<span class="stat-skeleton" aria-label="Cargando"></span>';

  const normalize = (value) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const displayText = (value, fallback = "--") => {
    const text = String(value ?? "").trim();
    return text || fallback;
  };

  const escapeHtml = (value) =>
    displayText(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");

  const numberFrom = (value) => {
    if (typeof value === "number") return value;
    const text = String(value ?? "")
      .replace("%", "")
      .replace("u", "").replace("−", "-")
      .replace(",", ".")
      .replace(/[^\d.-]/g, "");
    const parsed = Number.parseFloat(text);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const hasNumber = (value) => Number.isFinite(numberFrom(value)) && String(value ?? "").trim() !== "";

  const unitsFormatter = new Intl.NumberFormat("es-ES", {minimumFractionDigits:2, maximumFractionDigits:2});
  const formatUnits = (value) => {
    const number = numberFrom(value);
    const sign = number > 0 ? "+" : "";
    return `${sign}${unitsFormatter.format(number)} u`;
  };

  const formatPercent = (value) => formatPercentValue(value * 100);

  const formatOdd = (value) => displayText(value).replace(",", ".");

  const formatPercentValue = (value) => value.toFixed(2).replace(".", ",") + " %";

  const formatRegistryUpdatedAt = () =>
    new Intl.DateTimeFormat("es-ES", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(registryUpdatedAt ? new Date(registryUpdatedAt) : new Date());

  const setRegistryOverviewVisible = (isVisible) => {
    if (registryOverview) registryOverview.hidden = !isVisible;
  };

  const setSummaryLoading = () => {
    setRegistryOverviewVisible(true);
    Object.values(summaryTargets).forEach(target => {
      if (!target) return;
      target.className = "";
      target.innerHTML = loadingMarkup;
    });
  };

  const setSummaryUnavailable = () => {
    setRegistryOverviewVisible(true);
    Object.values(summaryTargets).forEach(target => {
      if (!target) return;
      target.className = "";
      target.textContent = "—";
    });
  };

  const setRegistryTerminalState = (message) => {
    registryHasTerminalError = true;
    setRegistryOverviewVisible(false);
    updateStatus(message, true);
    if (countTarget) countTarget.textContent = "";
    if (rowsTarget) rowsTarget.replaceChildren();
  };

  const parseDate = (value) => {
    const text = displayText(value, "");
    const slashMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (slashMatch) {
      const [, day, month, year] = slashMatch;
      return new Date(Number(year), Number(month) - 1, Number(day));
    }

    const dashMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (dashMatch) {
      const [, year, month, day] = dashMatch;
      return new Date(Number(year), Number(month) - 1, Number(day));
    }

    const parsed = new Date(text);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const parseCsv = (csv) => {
    const rows = [];
    let row = [];
    let field = "";
    let insideQuotes = false;

    for (let index = 0; index < csv.length; index += 1) {
      const char = csv[index];
      const next = csv[index + 1];

      if (char === '"' && insideQuotes && next === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        insideQuotes = !insideQuotes;
      } else if (char === "," && !insideQuotes) {
        row.push(field);
        field = "";
      } else if ((char === "\n" || char === "\r") && !insideQuotes) {
        if (char === "\r" && next === "\n") index += 1;
        row.push(field);
        if (row.some((cell) => String(cell).trim() !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += char;
      }
    }

    row.push(field);
    if (row.some((cell) => String(cell).trim() !== "")) rows.push(row);
    return rows;
  };

  const headerAliases = {
    fecha: ["fecha"],
    competition: ["competicion", "competición"],
    partido: ["partido", "evento"],
    apuesta: ["apuesta", "pick"],
    casa: ["casa", "bookie", "casa de apuestas"],
    cuota: ["cuota", "odd"],
    cuotaNull: ["cuota null"],
    valorSigma: ["ev estimado"],
    resultado: ["resultado"],
    stake: ["stake"],
    profit: ["u / profit", "u/profit", "profit", "unidades"],
    acumulado: ["acumulado", "balance", "balance acumulado"],
    datos: ["datos/estadisticas", "datos/estadísticas", "datos", "estadisticas", "estadísticas"],
    resumen: ["resumen", "comentario"],
    notas: ["notas", "nota"],
    resultadoSelecciones: [
      "resultado selecciones",
      "resultado seleccion",
      "resultado selección",
      "resultados selecciones",
      "resultados seleccion",
      "resultados selección",
      "selecciones resultado",
      "estado selecciones",
      "estado seleccion",
      "estado selección",
    ],
    tipo: ["tipo", "tipo de apuesta", "tipo de pick"],
  };

  const findColumn = (headers, aliases) =>
    headers.findIndex((header) => aliases.includes(normalize(header)));

  const getCell = (row, headers, key) => {
    const index = findColumn(headers, headerAliases[key]);
    return index >= 0 ? row[index] : "";
  };

  const isValidRegistryRow = (row, seen) => {
    const result = normalize(row.resultado);
    const validResults = ["ganado", "ganada", "verde", "win", "perdido", "perdida", "rojo", "loss", "nulo", "void", "push", "pendiente", ""];
    const duplicateKey = [row.fecha, row.partido, row.apuesta, row.cuota, row.stake].map(normalize).join("|");
    const valid =
      parseDate(row.fecha) &&
      displayText(row.partido, "") &&
      displayText(row.apuesta, "") &&
      hasNumber(row.cuota) &&
      hasNumber(row.stake) &&
      validResults.includes(result) &&
      (result === "pendiente" || result === "" || hasNumber(row.profit)) &&
      !seen.has(duplicateKey);

    if (valid) seen.add(duplicateKey);
    else console.warn("Fila de registro ignorada por validación", row);
    return valid;
  };

  const parseRegistryRows = (csvText) => {
    const csvRows = parseCsv(csvText);
    const headerIndex = csvRows.findIndex((row) =>
      row.some((cell) => normalize(cell) === "fecha") &&
      row.some((cell) => ["competicion", "competición"].includes(normalize(cell))) &&
      row.some((cell) => ["apuesta", "pick"].includes(normalize(cell)))
    );

    if (headerIndex < 0) {
      throw new Error("No encuentro la fila de cabeceras del Tracking.");
    }

    const headers = csvRows[headerIndex];
    return csvRows
      .slice(headerIndex + 1)
      .map((row) => {
        const apuesta = getCell(row, headers, "apuesta");
        const rawType = getCell(row, headers, "tipo");

        return {
          fecha: getCell(row, headers, "fecha"),
          competition: getCell(row, headers, "competition"),
          partido: getCell(row, headers, "partido"),
          apuesta,
          casa: getCell(row, headers, "casa"),
          cuota: getCell(row, headers, "cuota"),
          cuotaNull: getCell(row, headers, "cuotaNull"),
          valorSigma: getCell(row, headers, "valorSigma"),
          resultado: getCell(row, headers, "resultado"),
          stake: getCell(row, headers, "stake"),
          profit: getCell(row, headers, "profit"),
          acumulado: getCell(row, headers, "acumulado"),
          datos: getCell(row, headers, "datos"),
          resumen: getCell(row, headers, "resumen"),
          notas: getCell(row, headers, "notas"),
          resultadoSelecciones: getCell(row, headers, "resultadoSelecciones"),
          tipo: rawType || (normalize(apuesta).includes("dorado") || normalize(apuesta).includes("senal sigma") ? "Señal Sigma" : "Gratis"),
        };
      })
      .filter((row) => row.fecha || row.competition || row.partido || row.apuesta || row.resultado)
      .filter((row, _, all) => {
        if (!all._seen) Object.defineProperty(all, "_seen", { value: new Set() });
        return isValidRegistryRow(row, all._seen);
      });
  };

  const resultLabel = result => labels[state(result)];
  const isSettled = row => state(row.resultado) !== "pending";

  const filterToggle = registry.querySelector(".sb-filter-toggle");
  const periodPanel = registry.querySelector("#period-panel");
  const periodSummary = registry.querySelector("[data-period-summary]");
  const months = {selected:new Set(), labels:new Map()};
  const days = periodPanel.querySelector(".sb-days");
  const calendarTitle = periodPanel.querySelector("#calendar-month");
  const selection = periodPanel.querySelector("#calendar-selection");
  const dayLabel = new Intl.DateTimeFormat("es-ES", {dateStyle:"full"});
  const monthLabel = new Intl.DateTimeFormat("es-ES", {month:"long",year:"numeric"});
  const isoDay = date => [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
  const localDay = key => new Date(key + "T12:00:00");
  const validDay = key => /^\d{4}-\d{2}-\d{2}$/.test(key) && isoDay(localDay(key)) === key ? key : "";
  const boundaries = periodPanel.querySelectorAll("[data-boundary]");
  let calendarDate, startDay, endDay, pickingEnd;
  // Solo durante esta visita, aunque se consulte un periodo rápido entre medias.
  let lastRange = null;
  function applyRange() {
    if (!startDay || !endDay || startDay > endDay) return;
    lastRange = {from:startDay, to:endDay};
    if (preset === "custom" && filters.time === "custom" &&
        filters.from === startDay && filters.to === endDay) return;
    preset = "custom";
    filters.time = "custom";
    filters.from = startDay;
    filters.to = endDay;
    months.selected.clear();
    applyFilters();
  }
  for (const control of boundaries) {
    const isEnd = control.dataset.boundary === "end";
    function activate() {
      pickingEnd = isEnd;
      const chosen = isEnd ? endDay : startDay;
      if (chosen) calendarDate = localDay(chosen);
      drawCalendar();
    }
    control.addEventListener("focus", activate);
    control.addEventListener("click", () => {
      if (pickingEnd !== isEnd) activate();
    });
    control.addEventListener("input", () => {
      const raw = control.value;
      if (/^\d{8}$/.test(raw)) {
        control.value = raw.slice(0,2) + "/" + raw.slice(2,4) + "/" + raw.slice(4);
      }
      const key = validDay(control.value.split("/").reverse().join("-"));
      if (isEnd) endDay = key;
      else startDay = key;
      pickingEnd = key && !(isEnd ? startDay : endDay) ? !isEnd : isEnd;
      if (key) {
        calendarDate = localDay(key);
        drawCalendar();
      } else paintSelection();
      applyRange();
    });
  }
  function paintSelection() {
    for (const button of days.children) {
      const key = button.dataset.day;
      const edge = key === startDay || key === endDay;
      const between = Boolean(startDay && key > startDay && key < endDay);
      button.classList.toggle("endpoint", edge);
      button.classList.toggle("in-range", between);
      button.setAttribute("aria-pressed", String(edge || between));
    }
    let invalid = false;
    for (const control of boundaries) {
      const isEnd = control.dataset.boundary === "end";
      const value = isEnd ? endDay : startDay;
      const error = !value && control.value.length > 0 &&
        (control.value.length === 10 || control !== document.activeElement);
      control.parentElement.classList.toggle("is-active", isEnd === pickingEnd);
      control.setAttribute("aria-invalid", String(error));
      invalid ||= error;
    }
    const reversed = Boolean(startDay && endDay && startDay > endDay);
    selection.classList.toggle("is-invalid", invalid || reversed);
    selection.textContent = invalid ? "Escribe una fecha válida (dd/mm/aaaa)."
      : reversed ? "El fin no puede ser anterior al inicio."
      : startDay && endDay ? "Periodo seleccionado"
      : pickingEnd ? "Selecciona la fecha de fin" : "Selecciona la fecha de inicio";
  }
  function drawCalendar(focusDay = false) {
    const year = calendarDate.getFullYear(), month = calendarDate.getMonth();
    const first = new Date(year, month, 1, 12);
    const offset = (first.getDay()+6)%7;
    const label = monthLabel.format(first).replace(" de ", " ");
    calendarTitle.textContent = label[0].toUpperCase()+label.slice(1);
    const today = isoDay(new Date());
    const current = isoDay(calendarDate);
    const cells = Array.from({length:42}, (_,i) => {
      const date = new Date(year,month,1-offset+i,12);
      const key = isoDay(date);
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.day = key;
      button.textContent = date.getDate();
      button.tabIndex = key === current ? 0 : -1;
      button.classList.toggle("outside",date.getMonth() !== month);
      button.setAttribute("aria-label",dayLabel.format(date));
      if (key === today) button.setAttribute("aria-current","date");
      return button;
    });
    days.replaceChildren(...cells);
    paintSelection();
    if (focusDay) days.querySelector('[tabindex="0"]').focus({preventScroll:true});
  }
  function moveMonth(delta, focusDay) {
    const day = calendarDate.getDate();
    calendarDate.setDate(1);
    calendarDate.setMonth(calendarDate.getMonth()+delta);
    const last = new Date(calendarDate.getFullYear(),calendarDate.getMonth()+1,0).getDate();
    calendarDate.setDate(Math.min(day,last));
    drawCalendar(focusDay);
  }
  for (const button of periodPanel.querySelectorAll("[data-shift]")) {
    button.addEventListener("click", () => moveMonth(Number(button.dataset.shift),false));
  }
  days.addEventListener("keydown", event => {
    const offsets = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7};
    if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      moveMonth(event.key === "PageUp" ? -1 : 1,true);
    } else if (Object.hasOwn(offsets,event.key)) {
      event.preventDefault();
      calendarDate.setDate(calendarDate.getDate()+offsets[event.key]);
      drawCalendar(true);
    }
  });
  days.addEventListener("click", event => {
    const button = event.target.closest("[data-day]");
    if (!button) return;
    const key = button.dataset.day;
    if (pickingEnd) endDay = key;
    else startDay = key;
    boundaries[pickingEnd ? 1 : 0].value = shortDate(key);
    pickingEnd = !pickingEnd;
    calendarDate = localDay(key);
    if (button.classList.contains("outside")) drawCalendar(true);
    else {
      days.querySelector('[tabindex="0"]').tabIndex = -1;
      button.tabIndex = 0;
      paintSelection();
    }
    applyRange();
  });
  function setPanelOpen(open) {
    filterToggle.setAttribute("aria-expanded", String(open));
    periodPanel.hidden = !open;
    if (!open) return;
    startDay = lastRange?.from || "";
    endDay = lastRange?.to || "";
    boundaries[0].value = shortDate(startDay);
    boundaries[1].value = shortDate(endDay);
    pickingEnd = false;
    calendarDate = startDay ? localDay(startDay) : new Date();
    applyRange();
    periodPanel.scrollTop = 0;
    drawCalendar(true);
    periodPanel.scrollIntoView({block:"nearest", behavior:"instant"});
  }
  function dismissPeriod() {
    setPanelOpen(false);
    filterToggle.focus({preventScroll:true});
  }
  filterToggle.addEventListener("click", () => setPanelOpen(periodPanel.hidden));
  periodPanel.querySelector("[data-close-period]").addEventListener("click", dismissPeriod);
  periodPanel.querySelector("[data-new-range]").addEventListener("click", () => {
    startDay = endDay = "";
    periodPanel.reset();
    boundaries[0].focus({preventScroll:true});
  });
  periodPanel.addEventListener("submit", event => event.preventDefault());
  periodPanel.addEventListener("keydown", event => {
    if (event.key !== "Enter" || !event.target.matches("[data-boundary]")) return;
    event.preventDefault();
    if (startDay && endDay && startDay <= endDay) dismissPeriod();
    else boundaries[startDay ? 1 : 0].focus();
  });
  window.addEventListener("pageshow", event => {
    if (!event.persisted && performance.getEntriesByType("navigation")[0]?.type !== "back_forward") return;
    lastRange = null;
    setPanelOpen(false);
    if (initial.has("desde") || initial.has("hasta") || (preset === "custom" && filters.time === "custom")) {
      setPreset("all");
      applyFilters();
    }
  });
  document.addEventListener("keydown", event => {
    if (!periodPanel.hidden && event.key === "Escape") dismissPeriod();
  });
  function closeOutside(event) {
    if (!periodPanel.hidden && !periodPanel.contains(event.target) && !filterToggle.contains(event.target)) setPanelOpen(false);
  }
  document.addEventListener("pointerdown", closeOutside);
  document.addEventListener("focusin", closeOutside);
  const shortDate = value => value.split("-").reverse().join("/");
  const monthTitle = key => months.labels.get(key).replace(" de ", " ");
  function updatePeriodSummary(tags) {
    if (!months.labels.size) {
      periodSummary.textContent = "";
      return;
    }
    const selected = tags.filter(([kind]) => kind === "month").map(([,key]) => key).sort();
    const dates = tags.find(([kind]) => kind === "dates");
    let period;
    if (selected.length) {
      const consecutive = selected.every((key,index) => {
        if (!index) return true;
        const [year, month] = selected[index-1].split("-").map(Number);
        return key === (month === 12 ? (year+1) + "-01" : year + "-" + String(month+1).padStart(2,"0"));
      });
      period = consecutive && selected.length > 1
        ? monthTitle(selected[0]) + " – " + monthTitle(selected.at(-1))
        : selected.map(monthTitle).join(", ");
    } else if (dates) {
      period = dates[2];
    } else {
      const keys = [...months.labels.keys()].sort();
      period = monthTitle(keys[0]);
      if (keys.length > 1) period += " – " + monthTitle(keys.at(-1));
    }
    const parts = tags.length ? [period] : ["Histórico completo", period];
    if (periodSummary.textContent === parts.join(" · ")) return;
    const lead = document.createElement("strong");
    lead.textContent = parts[0];
    periodSummary.replaceChildren(lead, ...parts.slice(1).map(text => " · " + text));
  }

  function updatePeriodControls() {
    const isCustom = filters.time === "custom";
    const byMonth = filters.time === "month";
    const tags = [];
    const keys = [...months.selected];
    if (byMonth) for (const key of keys) tags.push(["month",key,months.labels.get(key)]);
    const from = shortDate(filters.from);
    const to = shortDate(filters.to);
    if (isCustom && (from || to)) tags.unshift(["dates","", from && to ? from + " – " + to : from ? "Desde " + from : "Hasta " + to]);
    updatePeriodSummary(tags);
    if (!tags.length) preset = "all";
    for (const button of ranges) button.setAttribute("aria-pressed", String(button.dataset.range === preset));
    filterToggle.classList.toggle("is-selected", preset === "custom");
    const activeIndex = [...ranges].findIndex(button => button.dataset.range === preset);
    if (activeIndex >= 0) rangeNav.style.setProperty("--active-index", activeIndex);
  }

  const rowMatchesTime = (row) => {
    if (preset === "all") return true;
    const value = filters.time;

    const date = parseDate(row.fecha);
    if (!date) return false;

    if (value === "month") {
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      return !months.selected.size || months.selected.has(key);
    }

    if (value === "custom") {
      const from = filters.from ? new Date(`${filters.from}T00:00:00`) : null;
      const to = filters.to ? new Date(`${filters.to}T23:59:59`) : null;
      return (!from || date >= from) && (!to || date <= to);
    }

    return true;
  };

  const tone = n => n >= .005 ? "is-positive" : n <= -.005 ? "is-negative" : "";
  const signed = n => formatUnits(Math.abs(n) < .005 ? 0 : n);
  const shares = registry.querySelector("[data-shares]");

  const renderSummary = (rows) => {
    const data = rows.filter(isSettled).map(row => ({
      state:state(row.resultado), stake:numberFrom(row.stake) || 1,
      odd:numberFrom(row.cuota), profit:numberFrom(row.profit)
    }));
    const s = registrySummary(data, rows.length === registryRows.length ? registryBalance : null);
    if (!s.total) setSummaryUnavailable();
    else {
      setRegistryOverviewVisible(true);
      summaryTargets.hit.textContent = s.hit === null ? "—" : formatPercent(s.hit);
      summaryTargets.balance.textContent = signed(s.balance);
      summaryTargets.yield.textContent = s.yield === null ? "—" : formatPercent(s.yield);
      summaryTargets.avgOdd.textContent = unitsFormatter.format(s.avgOdd);
      summaryTargets.balance.className = tone(s.balance);
      summaryTargets.yield.className = tone(s.balance);
    }
    summaryTargets.total.textContent = s.total;
    shares.textContent = s.total ? resultBreakdown(s).map(({label,count,share}) => {
      const name = count === 1 ? label.slice(0,-1) : label;
      return `${count} ${name.toLowerCase()} (${formatPercent(share)})`;
    }).join("\n") : "";
  };

  let helpButton, pinned = false, hideTimer;
  function closeHelp() {
    clearTimeout(hideTimer);
    if (!helpButton) return;
    helpButton.nextElementSibling.hidden = true;
    helpButton.setAttribute("aria-expanded","false");
    helpButton = null;
    pinned = false;
  }
  function showHelp(button, pin = false) {
    clearTimeout(hideTimer);
    if (button === helpButton) { pinned ||= pin; return; }
    closeHelp();
    helpButton = button;
    pinned = pin;
    const bubble = button.nextElementSibling;
    button.setAttribute("aria-expanded","true");
    bubble.hidden = false;
    const rect = button.getBoundingClientRect();
    const left = Math.min(innerWidth-bubble.offsetWidth-12, Math.max(12,rect.left+rect.width/2-bubble.offsetWidth/2));
    bubble.style.left = left + "px";
    bubble.style.top = (rect.bottom + bubble.offsetHeight + 20 < innerHeight ? rect.bottom + 5 : Math.max(8,rect.top-bubble.offsetHeight-5)) + "px";
  }
  for (const button of registry.querySelectorAll(".sb-stat-info")) {
    button.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") showHelp(button); });
    button.addEventListener("focus", () => { if (button.matches(":focus-visible")) showHelp(button); });
    button.addEventListener("click", () => pinned && button === helpButton ? closeHelp() : showHelp(button,true));
    button.parentElement.addEventListener("pointerleave", () => {
      if (!pinned && button === helpButton) hideTimer = setTimeout(closeHelp,180);
    });
    button.nextElementSibling.addEventListener("pointerenter", () => clearTimeout(hideTimer));
    button.addEventListener("blur", () => { if (button === helpButton) closeHelp(); });
  }
  document.addEventListener("pointerdown", e => { if (helpButton && !helpButton.parentElement.contains(e.target)) closeHelp(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeHelp(); });
  window.addEventListener("scroll",closeHelp,{passive:true});
  window.addEventListener("resize",closeHelp);

  const mobileChart = window.matchMedia("(max-width: 760px)");
  mobileChart.addEventListener("change", () => {
    if (registryHasRenderedData) renderRegistryChart(registryRows.filter(rowMatchesTime));
  });
  let chartEvents;
  const renderRegistryChart = (rows) => {
    chartEvents?.abort();
    if (!chartTarget) return;

    const settled = rows.filter(isSettled).sort((a, b) => (parseDate(a.fecha) || 0) - (parseDate(b.fecha) || 0));
    if (!settled.length) {
      chartTarget.innerHTML = '<div class="chart-empty-state">No hay apuestas cerradas en este período.</div>';
      return;
    }

    let balance = 0;
    const points = settled.map((row) => {
      balance += numberFrom(row.profit);
      return balance;
    });
    if (rows.length === registryRows.length && Number.isFinite(registryBalance)) points[points.length - 1] = registryBalance;
    const values = points.length ? [0, ...points] : [0, 0];
    const dataMin = Math.min(...values, 0);
    const dataMax = Math.max(...values, 0);
    const roughStep = Math.max(1, (dataMax - dataMin) / 4);
    const magnitude = 10 ** Math.floor(Math.log10(roughStep));
    const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((value) => value >= roughStep);
    const compact = mobileChart.matches;
    const lower = Math.floor(dataMin / step) * step;
    const upper = Math.max(lower + step, Math.ceil(dataMax / step) * step);
    // En móvil repartimos el margen de la escala sin desplazar las marcas de unidades.
    const range = upper - lower;
    const min = compact ? (dataMax + dataMin - range) / 2 : lower;
    const max = min + range;
    const scaleTicks = Array.from({ length: Math.round(range / step) + 1 }, (_, index) => upper - index * step)
      .filter(value => value >= min && value <= max);
    const width = compact ? 360 : 640;
    const height = compact ? 192 : 240;
    const padX = compact ? 10 : 28;
    const padY = compact ? 16 : 30;
    const innerW = width - padX - (compact ? 44 : padX);
    const innerH = height - padY * 2;
    // Una distancia uniforme por apuesta; el zoom cambia la ventana visible.
    const coords = values.map((value, index) => ({
      value,
      x: padX + innerW * index / Math.max(1, values.length - 1),
      y: padY + innerH - ((value - min) / range) * innerH,
    }));
    const canInspect = settled.length <= 150;
    // El eje avanza por apuesta: cada mes ocupa el tramo de sus operaciones.
    const monthBands = [];
    if (!compact) settled.forEach((row, index) => {
      const date = parseDate(row.fecha);
      const key = date ? `${date.getFullYear()}-${date.getMonth()}` : "unknown";
      const previous = monthBands[monthBands.length - 1];
      if (previous?.key === key) {
        previous.end = coords[index + 1].x;
        previous.profit += numberFrom(row.profit);
      } else {
        monthBands.push({ key, date, start: coords[index].x, end: coords[index + 1].x, profit: numberFrom(row.profit) });
      }
    });
    const monthMarkup = monthBands.map((band, index) =>
      `<rect class="chart-month-band${index % 2 ? ' chart-month-band-alt' : ''}" x="${band.start}" y="${padY}" width="${band.end - band.start}" height="${innerH}" />${index ? `<line class="chart-month-divider" x1="${band.start}" x2="${band.start}" y1="${padY}" y2="${height - padY}" />` : ""}`
    ).join("");
    const monthAxisMarkup = monthBands.map((band) => {
      if (!band.date) return "";
      const fullLabel = band.date.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
      const label = band.date.toLocaleDateString("es-ES", { month: "short", year: "numeric" }).replace(".", "");
      const tone = band.profit > 0 ? "is-positive" : band.profit < 0 ? "is-negative" : "";
      const monthKey = `${band.date.getFullYear()}-${String(band.date.getMonth() + 1).padStart(2, "0")}`;
      const selected = filters.time === "month" && months.selected.has(monthKey);
      return `<button type="button" class="chart-month-label" data-chart-month="${monthKey}" aria-pressed="${selected}" aria-label="${escapeHtml(`Ver ${fullLabel}, resultado mensual ${formatUnits(band.profit)}`)}" style="left:${band.start / width * 100}%;width:${(band.end - band.start) / width * 100}%" title="${escapeHtml(`Ver ${fullLabel}`)}"><span>${escapeHtml(label)}</span><strong class="${tone}">(${escapeHtml(formatUnits(band.profit))})</strong></button>`;
    }).join("");
    const zeroY = padY + innerH - ((0 - min) / range) * innerH;
    const segments = [];
    const areas = [];
    const point = ({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    const areaPath = (from, to) =>
      `M${point(from)} L${point(to)} L${to.x.toFixed(1)} ${zeroY.toFixed(1)} L${from.x.toFixed(1)} ${zeroY.toFixed(1)} Z`;

    for (let index = 1; index < coords.length; index += 1) {
      const prev = coords[index - 1];
      const next = coords[index];
      const prevPositive = prev.value >= 0;
      const nextPositive = next.value >= 0;

      if (prevPositive === nextPositive || prev.value === next.value) {
        const type = prevPositive ? "positive" : "negative";
        segments.push({ type, d: `M${point(prev)} L${point(next)}` });
        areas.push({ type, d: areaPath(prev, next) });
      } else {
        const ratio = (0 - prev.value) / (next.value - prev.value);
        const cross = { value: 0, x: prev.x + (next.x - prev.x) * ratio, y: zeroY };
        const prevType = prevPositive ? "positive" : "negative";
        const nextType = nextPositive ? "positive" : "negative";
        segments.push({ type: prevType, d: `M${point(prev)} L${point(cross)}` });
        segments.push({ type: nextType, d: `M${point(cross)} L${point(next)}` });
        areas.push({ type: prevType, d: areaPath(prev, cross) });
        areas.push({ type: nextType, d: areaPath(cross, next) });
      }
    }

    // Un trazado compuesto por color evita aplicar un filtro SVG por apuesta.
    const paths = (items, kind) => ["positive", "negative"].map(type => {
      const d = items.filter(item => item.type === type).map(item => item.d).join(" ");
      return d ? `<path class="chart-${kind} chart-${kind}-${type}" d="${d}"/>` : "";
    }).join("");
    const betDetailMarkup = (row, index, tone, betNumber) => {
      const parts = selections(row);
      const lines = parts.length ? parts : [{text: row.apuesta}];
      const icons = {win:"M3 8l3 3 7-7", loss:"M4 4l8 8m0-8-8 8", void:"M3 8h10"};
      const icon = state => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${icons[state] || icons.void}"/></svg>`;
      const date = dateLabel(row.fecha);
      return `<div class="tip-meta">
          <div><strong>${icon(tone)}${escapeHtml(resultLabel(row.resultado))}</strong>
          <span>${escapeHtml(date)} · ${betNumber}</span></div>
          <b>${escapeHtml(formatUnits(row.profit))}</b>
        </div>
        <div class="tip-match">${escapeHtml(displayText(row.partido, "Apuesta"))}</div>
        <div class="tip-league">${escapeHtml(row.competition || row.competicion || row.liga || "")}</div>
        <ul>${lines.map(part => `<li data-state="${escapeHtml(part.state || "")}">${icon(part.state)}<span>${part.state === "void" ? `<s>${escapeHtml(part.text)}</s> · Anulada` : escapeHtml(part.text)}</span></li>`).join("")}</ul>
        <dl>
          <div><dt>${row.cuotaAjustada ? "Cuota final" : "Cuota"}</dt><dd>${adjustedOddMarkup(row, value => formatOdd(value).replace(".", ","), escapeHtml)}</dd></div>
          <div><dt>Stake</dt><dd>${escapeHtml(displayText(row.stake, "1u").replace(/\s*u$/i," u"))}</dd></div>
          <div><dt>Valor Sigma</dt><dd>${escapeHtml(String(row.valorSigma || "—").replace(".", ","))}</dd></div>
        </dl>
        <div class="tip-balance"><span>Acumulado</span>${escapeHtml(formatUnits(values[index]))} <i>→</i> <b>${escapeHtml(formatUnits(values[index+1]))}</b></div>`;
    };
    chartTarget.innerHTML = `
      <div class="registry-chart-layout">
        <div class="registry-chart-plot" data-chart-plot ${compact ? "" : `style="min-width:${Math.max(320, monthBands.length * 112)}px"`}>
          <svg viewBox="0 0 ${width} ${height}" role="${canInspect ? "group" : "img"}" aria-label="Evolución de unidades">
            ${scaleTicks.map((value) => {
              const y = padY + innerH * (max - value) / range;
              return `<path class="chart-grid-line" d="M${padX} ${y} H${padX + innerW}"></path><text class="chart-scale-label" x="${padX + innerW + 5}" y="${y}" dominant-baseline="middle">${escapeHtml(value.toLocaleString("es-ES", { maximumFractionDigits: 0 }))} u</text>`;
            }).join("")}
            <g class="chart-months">${monthMarkup}</g>
            <path class="chart-zero-line" d="M${padX} ${zeroY.toFixed(1)} H${padX + innerW}"></path>
            ${paths(areas, "area")}
            ${paths(segments, "line")}
            ${canInspect ? `<g class="month-guide" visibility="hidden" aria-hidden="true">
              <line y1="${padY}" y2="${height-padY}" vector-effect="non-scaling-stroke"/>
              <path class="segment-edge" vector-effect="non-scaling-stroke"/>
              <path class="segment-highlight" vector-effect="non-scaling-stroke"/>
              <circle class="segment-end" r="4" vector-effect="non-scaling-stroke"/>
            </g>
            <rect class="month-hit" x="${padX}" y="${padY}" width="${innerW}" height="${innerH}" fill="transparent"
              tabindex="0" role="slider" aria-label="Apuestas del periodo" aria-valuemin="1" aria-valuemax="${settled.length}" aria-valuenow="1"/>` : ""}
          </svg>
          ${compact ? "" : `<div class="chart-month-axis" aria-label="Meses del registro">${monthAxisMarkup}</div>
          <p class="chart-month-caption">Resultado mensual · unidades (u)</p>`}
        </div>
        ${canInspect ? '<aside class="month-tip" data-chart-bet-detail hidden aria-hidden="true"></aside>' : ""}
      </div>
    `;
    if (!canInspect) return;
    const hit = chartTarget.querySelector(".month-hit");
    const guide = chartTarget.querySelector(".month-guide");
    const tip = chartTarget.querySelector("[data-chart-bet-detail]");
    const end = guide.querySelector(".segment-end");
    const strokes = guide.querySelectorAll("path");
    let active = -1;
    let leftThreshold, rightThreshold;
    let selected = 0;
    let pending, frame, pointerX, dismissed = false;
    const details = new Map();
    const cancelPending = () => {
      clearTimeout(pending);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    const hide = () => {
      cancelPending();
      active = -1;
      tip.hidden = true;
      delete tip.dataset.side;
      guide.setAttribute("visibility", "hidden");
    };
    const show = (index, bounds = hit.getBoundingClientRect()) => {
      if (active === index || hit.tabIndex < 0 || !bounds.width) return;
      const row = settled[index];
      const betNumber = betIds.get(row);
      const {x,y} = coords[index + 1];
      active = selected = index;
      const profit = numberFrom(row.profit);
      const tone = profit > 0 ? "win" : profit < 0 ? "loss" : "void";
      guide.setAttribute("transform", `translate(${x} 0)`);
      guide.setAttribute("visibility", "visible");
      const previous = coords[index];
      const dx = previous.x - x;
      end.setAttribute("cy", y);
      strokes.forEach(path => path.setAttribute("d", `M${dx} ${previous.y} L0 ${y}`));
      guide.dataset.tone = tip.dataset.tone = tone;
      hit.setAttribute("aria-valuenow", index + 1);
      hit.setAttribute("aria-valuetext", `Apuesta con ID ${betNumber}, ${row.fecha}, ${row.partido}, ${row.apuesta}, ${resultLabel(row.resultado)}, ${formatUnits(row.profit)}, acumulado ${formatUnits(points[index])}`);
      if (!details.has(index)) {
        const card = document.createElement("div");
        card.innerHTML = betDetailMarkup(row, index, tone, betNumber);
        details.set(index, card);
      }
      tip.replaceChildren(details.get(index));
      tip.hidden = false;
      // Cambiar de lado solo cuando el tramo se acerque a la ficha.
      if (x >= rightThreshold) tip.dataset.side = "left";
      else if (previous.x <= leftThreshold) tip.dataset.side = "right";
      else if (!tip.dataset.side) tip.dataset.side = x < (leftThreshold + rightThreshold)/2 ? "right" : "left";
      tip.scrollTop = 0;
    };
    const followPointer = () => {
      frame = 0;
      const box = hit.getBoundingClientRect();
      if (!box.width) return;
      const position = (pointerX-box.left) / box.width * settled.length;
      show(Math.max(0, Math.min(settled.length-1, Math.ceil(position)-1)), box);
    };
    hit.addEventListener("pointermove", event => {
      if (event.pointerType === "touch" || dismissed) return;
      clearTimeout(pending);
      pointerX = event.clientX;
      if (!frame) frame = requestAnimationFrame(followPointer);
    });
    // Dar tiempo para cruzar desde el trazo hasta la ficha, sin cambiar la selección.
    const leave = event => {
      dismissed = false;
      cancelPending();
      if (event.relatedTarget === hit || tip.contains(event.relatedTarget)) return;
      pending = setTimeout(hide, 220);
    };
    hit.addEventListener("pointerleave", leave);
    tip.addEventListener("pointerenter", cancelPending);
    tip.addEventListener("pointerleave", leave);
    hit.addEventListener("pointercancel", hide);
    hit.addEventListener("focus", () => show(selected));
    hit.addEventListener("blur", () => { if (!tip.matches(":hover")) hide(); });
    hit.addEventListener("keydown", event => {

      const next = {ArrowLeft:selected-1, ArrowDown:selected-1, ArrowRight:selected+1, ArrowUp:selected+1, Home:0, End:settled.length-1}[event.key];
      if (!Number.isInteger(next)) return;
      event.preventDefault();
      cancelPending();
      show(Math.max(0, Math.min(settled.length-1, next)));
    });
    chartEvents = new AbortController();
    const {signal} = chartEvents;
    signal.addEventListener("abort", cancelPending);
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && active >= 0) {
        dismissed = hit.matches(":hover");
        hide();
      }
    }, {signal});
    window.addEventListener("scroll", event => {
      if (event.target !== tip && document.activeElement !== hit) hide();
    }, {capture:true, passive:true, signal});
    // Medir solo el área de los trazos, sin contar márgenes ni etiquetas.
    const svg = hit.ownerSVGElement;
    const minStepPx = 8;
    const updateDensity = () => {
      hide();
      const plot = hit.getBoundingClientRect();
      const layout = tip.parentElement.getBoundingClientRect();
      const enabled = plot.width >= settled.length * minStepPx;
      if (enabled) {
        const toChartX = fraction => padX + (layout.left + fraction * layout.width - plot.left) * innerW / plot.width;
        leftThreshold = toChartX(.44);
        rightThreshold = toChartX(.56);
      }
      hit.setAttribute("visibility", enabled ? "visible" : "hidden");
      hit.setAttribute("tabindex", enabled ? "0" : "-1");
      svg.setAttribute("role", enabled ? "group" : "img");
    };
    updateDensity();
    const observer = new ResizeObserver(updateDensity);
    observer.observe(svg);
    signal.addEventListener("abort", () => observer.disconnect());
    window.addEventListener("resize", updateDensity, {signal});
    window.addEventListener("blur", hide, {signal});
  };

  const updateMonthOptions = () => {
    const dates = new Map();
    for (const row of registryRows) {
      const date = parseDate(row.fecha);
      if (!date) continue;
      const key = date.getFullYear() + "-" + String(date.getMonth()+1).padStart(2,"0");
      if (dates.has(key)) continue;
      const label = date.toLocaleDateString("es-ES", {month:"long",year:"numeric"});
      dates.set(key,label[0].toUpperCase()+label.slice(1));
    }
    months.labels = dates;
    for (const key of months.selected) if (!dates.has(key)) months.selected.delete(key);
  };

  const historyMore = registry.querySelector("[data-history-more]");
  const params = () => {
    const p = new URLSearchParams();
    if (filters.time === "month") for (const key of months.selected) p.append("mes", key);
    if (registryPeriod(preset)) p.set("periodo",preset);
    else if (preset === "custom" && filters.time === "custom") {
      p.set("desde", filters.from);
      p.set("hasta", filters.to);
    }
    if (historyLimit > 20) p.set("limite", historyLimit);
    return p;
  };
  let historyLimit = Math.min(1000, Math.max(20, Number.parseInt(initial.get("limite"), 10) || 20));
  function setPreset(key) {
    const range = registryPeriod(key);
    preset = range ? key : "all";
    filters.time = "custom";
    months.selected.clear();
    filters.from = range?.from || "";
    filters.to = range?.to || "";
  }
  let periodEdited = false;
  const restoreFilters = () => {
    if (periodEdited) return;
    if (registryPeriod(initial.get("periodo"))) {
      setPreset(initial.get("periodo"));
      return;
    }
    preset = "custom";
    for (const key of initial.getAll("mes")) if (months.labels.has(key)) months.selected.add(key);
    if (months.selected.size) {
      filters.time = "month";
    } else if (initial.has("desde") || initial.has("hasta")) {
      filters.time = "custom";
      filters.from = validDay(initial.get("desde"));
      filters.to = validDay(initial.get("hasta"));
      if (filters.from && filters.to && filters.from <= filters.to) {
        lastRange = {from:filters.from, to:filters.to};
      }
    }
  };
  const cards = new WeakMap();
  const pendingTarget = registry.querySelector("[data-pending-rows]");
  let closedPeriod = [], pendingPeriod = [];
  function cardFor(row, context) {
    let entry = cards.get(row);
    if (!entry) {
      const node = document.createElement("div");
      node.id = "bet-" + publicationId(row);
      node.innerHTML = betCard(row, {link:true, registryCard:isSettled(row)});
      const link = node.querySelector("a.sb-action");
      entry = {node, link, path:link?.getAttribute("href")};
      cards.set(row, entry);
    }
    if (entry.link && entry.context !== context) {
      entry.link.setAttribute("href", entry.path + context);
      entry.context = context;
    }
    return entry.node;
  }
  function renderHistory(append = false) {
    const context = "?registro=" + encodeURIComponent(params().toString());
    const visible = closedPeriod.slice(0, historyLimit);
    const nodes = visible.map(row => cardFor(row, context));
    const pending = pendingPeriod.map(row => cardFor(row, context));
    if (!append) pendingTarget.replaceChildren(...pending);
    if (append) rowsTarget.append(...nodes.slice(rowsTarget.childElementCount));
    else if (!nodes.length) rowsTarget.innerHTML = '<div class="registry-ledger-empty">No hay apuestas cerradas en este período.</div>';
    else rowsTarget.replaceChildren(...nodes);
    const total = closedPeriod.length;
    countTarget.textContent = visible.length < total
      ? `Mostrando ${visible.length} de ${total} apuestas`
      : total === 1 ? "1 apuesta" : `${total} apuestas`;
    historyMore.hidden = closedPeriod.length <= historyLimit;
  }
  historyMore.addEventListener("click", () => { historyLimit += 20; renderHistory(true); });

  const renderRegistryView = ({ source = registrySource } = {}) => {
    registrySource = source;
    const filteredRows = registryRows.filter(rowMatchesTime);
    const settledRows = filteredRows.filter(isSettled);
    renderSummary(filteredRows);
    renderRegistryChart(filteredRows);
    closedPeriod = settledRows.reverse().sort(newest);
    pendingPeriod = filteredRows.filter(row => !isSettled(row)).reverse().sort(newest);
    registry.querySelector("[data-pending-section]").hidden = !pendingPeriod.length;
    registry.querySelector("[data-pending-count]").textContent = String(pendingPeriod.length);
    renderHistory();
    renderRegistryStatus(source);
  };

  const renderRegistryStatus = source => {
    registrySource = source;

    const date = formatRegistryUpdatedAt();
    if (source === "stale") {
      updateStatus(`Última sincronización · ${date}. Puede haber resultados pendientes de actualizar.`, true);
    } else {
      updateStatus(`Actualizado · ${date}`);
    }
  };

  const updateStatus = (message, warning = false) => {
    if (!statusTarget) return;
    statusTarget.classList.toggle("data-warning", warning);
    if (statusTarget.textContent !== message) statusTarget.textContent = message;
  };

  const loadRegistryDataset = async () => {
    if (apiUrl) {
      try {
        const separator = apiUrl.includes("?") ? "&" : "?";
        const response = await fetchWithTimeout(`${apiUrl}${separator}_=${Date.now()}`, { cache: "no-store" });
        const contentType = response.headers.get("content-type") || "";
        if (!response.ok || !contentType.includes("application/json")) {
          throw new Error(`La API respondió ${response.status}`);
        }
        const payload = await response.json();
        if (!Array.isArray(payload.rows)) throw new Error("La API no devolvió filas válidas.");
        return {
          rows: payload.rows,
          balance: payload.summary?.balance,
          updatedAt: payload.updatedAt || new Date().toISOString(),
          source: payload.source === "stale" ? "stale" : "fresh",
        };
      } catch (error) {
        if (!sheetUrl) throw error;
      }
    }

    if (!sheetUrl) throw new Error("No hay fuente de datos disponible.");

    const separator = sheetUrl.includes("?") ? "&" : "?";
    const response = await fetchWithTimeout(`${sheetUrl}${separator}_=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`La fuente de datos respondió ${response.status}`);
    return {
      rows: parseRegistryRows(await response.text()),
      updatedAt: new Date().toISOString(),
      source: "fresh",
    };
  };

  const readingRegistry = () => !periodPanel.hidden || registry.querySelector(".sb-card:focus-within, .registry-chart:focus-within, .month-tip:not([hidden])");
  let lastSnapshot;
  const loadRegistry = async () => {
    if (!apiUrl && !sheetUrl) {
      setRegistryTerminalState("El registro no está disponible temporalmente. Inténtalo de nuevo más tarde.");
      return;
    }

    try {
      if (!registryHasRenderedData) updateStatus("Actualizando el registro…");
      if (!registryHasRenderedData) setSummaryLoading();
      const dataset = await loadRegistryDataset();
      if (registryHasRenderedData && readingRegistry()) return;
      const rolling = registryPeriod(preset);
      if (rolling && rolling.to !== filters.to) {
        setPreset(preset);
        lastSnapshot = null;
      }
      const snapshot = JSON.stringify(dataset.rows);
      if (snapshot === lastSnapshot && !registryHasTerminalError && registryBalance === dataset.balance) {
        registryUpdatedAt = dataset.updatedAt;
        renderRegistryStatus(dataset.source);
        return;
      }
      registryRows = dataset.rows.map(applyVoidAdjustment);
      betIds = registryIds(registryRows);
      updateMonthOptions();
      const firstLoad = !registryHasRenderedData;
      if (firstLoad) restoreFilters();
      registryBalance = dataset.balance;
      registryUpdatedAt = dataset.updatedAt;
      publicDatasetCache.set(registryCacheKey, { rows: registryRows, balance: registryBalance, updatedAt: registryUpdatedAt });
      updatePeriodControls();
      registryHasRenderedData = true;
      registryHasTerminalError = false;
      renderRegistryView({ source: dataset.source });
      lastSnapshot = snapshot;
      if (firstLoad && location.hash.startsWith("#bet-")) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView({block: "center"});
      }
    } catch (error) {
      if (registryHasRenderedData && !registryHasTerminalError && lastSnapshot) {
        renderRegistryStatus("stale");
        return;
      }
      const cached = publicDatasetCache.get(registryCacheKey);
      if (cached?.rows?.length) {
        registryRows = cached.rows.map(applyVoidAdjustment);
        betIds = registryIds(registryRows);
        updateMonthOptions();
        if (!registryHasRenderedData) restoreFilters();
        updatePeriodControls();
        registryBalance = cached.balance;
        registryUpdatedAt = cached.updatedAt;
        registryHasRenderedData = true;
        registryHasTerminalError = false;
        renderRegistryView({ source: "stale" });
      } else {
        setRegistryTerminalState("El registro no está disponible temporalmente. Inténtalo de nuevo más tarde.");
      }
    }
  };

  const selectChartMonth = (monthKey) => {
    if (registryHasTerminalError || !/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) return;
    if (!months.labels.has(monthKey)) return;
    months.selected.clear();
    months.selected.add(monthKey);
    preset = "custom";
    filters.from = filters.to = "";
    filters.time = "month";
    applyFilters();
    chartTarget.querySelector(`[data-chart-month="${monthKey}"]`)?.focus({ preventScroll: true });
  };

  // Delegación: los botones se regeneran al actualizar o filtrar la gráfica.
  chartTarget?.addEventListener("click", (event) => {
    const monthButton = event.target.closest("[data-chart-month]");
    if (monthButton) selectChartMonth(monthButton.dataset.chartMonth);
  });

  for (const button of ranges) button.addEventListener("click", () => {
    setPanelOpen(false);
    setPreset(button.dataset.range);
    applyFilters();
  });

  function applyFilters() {
    if (registryHasTerminalError) return;
    periodEdited = true;
    historyLimit = 20;
    updatePeriodControls();
    if (registryHasRenderedData) renderRegistryView();
    if (location.protocol !== "file:") {
      const url = new URL(location.href);
      for (const key of ["mes","desde","hasta","periodo","estado","competicion","q","limite"]) url.searchParams.delete(key);
      for (const [key,value] of params()) url.searchParams.append(key,value);
      if (url.hash.startsWith("#bet-")) url.hash = "";
      history.replaceState(history.state, "", url);
    }
  }
  updatePeriodControls();
  rangeNav.inert = false;
  loadRegistry();
  if (refreshMs > 0) {
    window.setInterval(() => { if (!document.hidden && !readingRegistry()) loadRegistry(); }, refreshMs);
  }
})();

const shareCanvasHelpers = (() => {
  const green = "#00FF7F";
  const red = "#FF5A5F";
  const text = "#F5F5F5";
  const muted = "#8F8F8F";
  const bg = "#050706";
  const mono = '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace';
  const sans = "Manrope, Inter, system-ui, sans-serif";

  const drawGrid = (ctx, size = 1080) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(0,255,127,0.055)";
    ctx.lineWidth = 1;
    for (let x = 64; x < size; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 64; y < size; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  };

  const drawBrand = (ctx, size = 1080) => {
    const drawLogoMark = (x, y, fontSize) => {
      ctx.save();
      ctx.fillStyle = green;
      ctx.font = `800 ${fontSize}px ${sans}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("σ", x, y);
      ctx.restore();
    };

    drawLogoMark(128, 109, 47);
    ctx.fillStyle = text;
    ctx.font = `800 30px ${sans}`;
    ctx.fillText("SigmaBet", 156, 122);
  };

  const roundedRect = (ctx, x, y, width, height, radius) => {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  };

  const drawSummaryCard = async (payload, canvas) => {
    await document.fonts?.ready;
    const target = canvas || document.createElement("canvas");
    target.width = 1080;
    target.height = 1080;
    const ctx = target.getContext("2d");
    const positive = Number(payload.profit || 0) >= 0;
    const accent = positive ? green : red;

    drawGrid(ctx);
    drawBrand(ctx);

    ctx.fillStyle = muted;
    ctx.font = `750 16px ${mono}`;
    ctx.textAlign = "right";
    ctx.fillText(String(payload.period || "PERIODO").toUpperCase(), 964, 132);
    ctx.fillStyle = "rgba(245,245,245,0.42)";
    ctx.font = `750 13px ${mono}`;
    ctx.fillText("PERIODO", 964, 104);
    ctx.textAlign = "left";

    ctx.fillStyle = green;
    ctx.font = `800 22px ${mono}`;
    ctx.fillText("> BALANCE SEMANAL", 116, 292);

    ctx.fillStyle = accent;
    ctx.font = `900 88px ${sans}`;
    ctx.fillText(`${positive ? "+" : ""}${Number(payload.profit || 0).toFixed(2)}u`, 116, 404);

    ctx.strokeStyle = "rgba(245,245,245,0.11)";
    ctx.beginPath();
    ctx.moveTo(116, 506);
    ctx.lineTo(964, 506);
    ctx.stroke();

    const stat = (label, value, x, y, color = text) => {
      ctx.strokeStyle = "rgba(245,245,245,0.09)";
      ctx.fillStyle = "rgba(245,245,245,0.025)";
      ctx.beginPath();
      roundedRect(ctx, x, y, 392, 128, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = muted;
      ctx.font = `800 15px ${mono}`;
      ctx.fillText(label, x + 24, y + 36);
      ctx.fillStyle = color;
      ctx.font = `900 50px ${sans}`;
      ctx.fillText(value, x + 24, y + 94);
    };

    stat("PICKS TOTALES", String(payload.total || 0), 116, 594);
    stat("ACIERTOS", String(payload.wins || 0), 572, 594, green);
    stat("HIT RATE", `${Number(payload.hitRate || 0).toFixed(1)}%`, 116, 758);
    stat("YIELD", `${Number(payload.yieldValue || 0) > 0 ? "+" : ""}${Number(payload.yieldValue || 0).toFixed(1)}%`, 572, 758, accent);
    ctx.fillStyle = muted;
    ctx.font = `650 22px ${mono}`;
    ctx.fillText("#Balance", 116, 1006);
    ctx.fillText("@SigmaBetES", 746, 1006);
    return target;
  };

  const canvasToBlob = (canvas) =>
    new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png", 0.95);
    });

  const shareCanvas = async (canvas, filename) => {
    const blob = await canvasToBlob(canvas);
    if (!blob) return false;
    const file = new File([blob], filename, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] }) && navigator.share) {
      await navigator.share({ files: [file] });
      return true;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    return true;
  };

  return { drawSummaryCard, shareCanvas };
})();

const shareRangeTool = document.querySelector("[data-share-range]");

if (shareRangeTool) {
  const sheetUrl = shareRangeTool.dataset.sheetUrl?.trim();
  const fromTarget = shareRangeTool.querySelector("[data-share-from]");
  const toTarget = shareRangeTool.querySelector("[data-share-to]");
  const buildTarget = shareRangeTool.querySelector("[data-share-build]");
  let canvasTarget = shareRangeTool.querySelector("[data-share-canvas]");
  const shareTarget = shareRangeTool.querySelector("[data-share-summary]");
  let rows = [];
  let summaryCanvas = null;
  let summaryRevision = 0;

  const normalizeRange = (value) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const numberRange = (value) => {
    const parsed = Number.parseFloat(
      String(value ?? "")
        .replace("%", "")
        .replace("u", "").replace("−", "-")
        .replace(",", ".")
        .replace(/[^\d.-]/g, "")
    );
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const parseRangeDate = (value) => {
    const text = String(value || "").trim();
    const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (slash) return new Date(Number(slash[3]), Number(slash[2]) - 1, Number(slash[1]));
    const parsed = new Date(text);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const parseRangeCsv = (csv) => {
    const parsedRows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let index = 0; index < csv.length; index += 1) {
      const char = csv[index];
      const next = csv[index + 1];
      if (char === '"' && quoted && next === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = !quoted;
      } else if (char === "," && !quoted) {
        row.push(field);
        field = "";
      } else if ((char === "\n" || char === "\r") && !quoted) {
        if (char === "\r" && next === "\n") index += 1;
        row.push(field);
        if (row.some((cell) => String(cell).trim())) parsedRows.push(row);
        row = [];
        field = "";
      } else {
        field += char;
      }
    }

    row.push(field);
    if (row.some((cell) => String(cell).trim())) parsedRows.push(row);
    return parsedRows;
  };

  const columnRange = (headers, names) => headers.findIndex((header) => names.includes(normalizeRange(header)));

  const loadShareRows = async () => {
    if (!sheetUrl) return;
    const separator = sheetUrl.includes("?") ? "&" : "?";
    const response = await fetchWithTimeout(`${sheetUrl}${separator}_=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`La fuente de datos respondió ${response.status}`);
    const csvRows = parseRangeCsv(await response.text());
    const headerIndex = csvRows.findIndex((row) =>
      row.some((cell) => normalizeRange(cell) === "fecha") &&
      row.some((cell) => ["resultado"].includes(normalizeRange(cell)))
    );
    if (headerIndex < 0) throw new Error("No encuentro cabeceras del Tracking.");

    const headers = csvRows[headerIndex];
    const indexes = {
      fecha: columnRange(headers, ["fecha"]),
      resultado: columnRange(headers, ["resultado"]),
      profit: columnRange(headers, ["u / profit", "u/profit", "profit", "unidades"]),
      stake: columnRange(headers, ["stake"]),
    };

    rows = csvRows
      .slice(headerIndex + 1)
      .map((row) => ({
        fecha: row[indexes.fecha] || "",
        resultado: row[indexes.resultado] || "",
        profit: row[indexes.profit] || "",
        stake: row[indexes.stake] || "",
      }))
      .filter((row) => row.fecha || row.resultado);
  };

  const buildShareRangeImage = async () => {
    const revision = ++summaryRevision;
    summaryCanvas = null;
    shareTarget.disabled = true;
    if (!rows.length) await loadShareRows();

    const from = fromTarget?.value ? new Date(`${fromTarget.value}T00:00:00`) : null;
    const to = toTarget?.value ? new Date(`${toTarget.value}T23:59:59`) : null;
    const filtered = rows.filter((row) => {
      const date = parseRangeDate(row.fecha);
      const clean = normalizeRange(row.resultado);
      const settled = !["", "pendiente", "pending"].includes(clean);
      return settled && date && (!from || date >= from) && (!to || date <= to);
    });
    const wins = filtered.filter((row) => ["ganado", "ganada", "verde", "win"].includes(normalizeRange(row.resultado))).length;
    const profit = filtered.reduce((sum, row) => sum + numberRange(row.profit), 0);
    const stake = filtered.reduce((sum, row) => sum + (numberRange(row.stake) || 1), 0);
    const yieldValue = stake ? (profit / stake) * 100 : 0;
    const hitRate = filtered.length ? (wins / filtered.length) * 100 : 0;
    const fromText = from ? from.toLocaleDateString("es-ES") : "inicio";
    const toText = to ? to.toLocaleDateString("es-ES") : "hoy";
    const summaryPayload = {
      period: `${fromText} - ${toText}`,
      total: filtered.length,
      wins,
      profit,
      hitRate,
      yieldValue,
    };
    const raw = await shareCanvasHelpers.drawSummaryCard(summaryPayload);
    const { composeNotice, publicationId } = await import("/admin/aviso-dgoj/art.mjs");
    const id = await publicationId("resumen-por-fechas", summaryPayload);
    const next = await composeNotice(raw, id, { keepFormat: true });
    if (revision !== summaryRevision) return;
    if (canvasTarget) {
      next.className = canvasTarget.className;
      next.setAttribute("aria-label", canvasTarget.getAttribute("aria-label"));
      canvasTarget.replaceWith(next);
      next.setAttribute("data-share-canvas", "");
      canvasTarget = next;
    }
    summaryCanvas = next;
    shareTarget.disabled = false;
  };

  buildTarget?.addEventListener("click", () => {
    buildShareRangeImage().catch(() => {
      if (shareTarget) shareTarget.disabled = true;
    });
  });

  shareTarget?.addEventListener("click", async () => {
    if (!summaryCanvas || shareTarget.disabled) return;
    const target = summaryCanvas;
    shareTarget.disabled = true;
    shareTarget.classList.add("is-working");
    try {
      const { finalizeNotice } = await import("/admin/aviso-dgoj/art.mjs");
      await finalizeNotice(target);
      await shareCanvasHelpers.shareCanvas(target, "sigmabet-balance.png");
    } catch {
      shareTarget.classList.add("has-error");
    } finally {
      if (target === summaryCanvas) shareTarget.disabled = false;
      shareTarget.classList.remove("is-working");
    }
  });
}
