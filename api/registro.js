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

const DEFAULT_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQF6IjnBd19bjJ8Ws5La0n8FBKmh-ad3Kfj89CQRCKi3JrbsTGcuIn6WJaqkQXL_A/pub?gid=544576635&single=true&output=csv";

let lastSuccessfulRegistry;

const normalize = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const text = (value, fallback = "") => {
  const clean = String(value ?? "").trim();
  return clean || fallback;
};

const numberFrom = (value) => {
  if (typeof value === "number") return value;
  const parsed = Number.parseFloat(
    String(value ?? "")
      .replace("%", "")
      .replace("u", "")
      .replace("−", "-")
      .replace(",", ".")
      .replace(/[^\d.-]/g, "")
  );
  return Number.isFinite(parsed) ? parsed : 0;
};

const hasNumber = (value) => /^[+−-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)\s*u?$/i.test(text(value));

const parseDate = (value) => {
  const raw = text(value);
  const slashMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slashMatch) {
    const [, day, month, year] = slashMatch;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }

  const dashMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (dashMatch) {
    const [, year, month, day] = dashMatch;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const parseCsv = (csv) => {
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

const aliases = {
  fecha: ["fecha"],
  idPublicacion: ["id publicacion", "id de publicacion"],
  publicadoEn: ["publicado en", "fecha y hora de publicacion"],
  mercado: ["mercado"],
  probabilidadEstimada: ["probabilidad estimada", "probabilidad del modelo", "prob. sigma"],
  competition: ["competicion", "competición"],
  partido: ["partido", "evento"],
  apuesta: ["apuesta", "pick"],
  casa: ["casa", "bookie", "casa de apuestas"],
  cuota: ["cuota", "odd"],
  cuotaNull: ["cuota null"],
  valorSigma: ["ev estimado", "valor sigma"],
  resultado: ["resultado"],
  stake: ["stake"],
  profit: ["u / profit", "u/profit", "profit", "unidades"],
  acumulado: ["acumulado", "balance", "balance acumulado"],
  datos: ["datos/estadisticas", "datos/estadísticas", "datos", "estadisticas", "estadísticas"],
  resumen: ["resumen", "comentario"],
  argumento: ["argumento", "argumentacion", "analisis", "analisis detallado"],
  riesgo: ["riesgo", "riesgo principal"],
  fuente: ["fuente", "fuentes"],
  corte: ["corte", "fecha de corte"],
  hora: ["hora", "horario"],
  zona: ["zona", "zona horaria"],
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

const findColumn = (headers, key) => headers.findIndex((header) => aliases[key].includes(normalize(header)));

const getCell = (row, headers, key) => {
  const index = findColumn(headers, key);
  return index >= 0 ? row[index] : "";
};

const isValidRow = (row, seen) => {
  const result = normalize(row.resultado);
  const validResults = [
    "ganado",
    "ganada",
    "verde",
    "win",
    "perdido",
    "perdida",
    "rojo",
    "loss",
    "nulo",
    "nula",
    "anulado",
    "anulada",
    "cancelado",
    "cancelada",
    "void",
    "push",
    "pendiente",
    "",
  ];
  const duplicateKey = row.idPublicacion
    ? JSON.stringify(["id", row.idPublicacion.toLowerCase()])
    : JSON.stringify([row.fecha, row.partido, row.apuesta, row.cuota, row.stake].map(normalize));
  const valid =
    parseDate(row.fecha) &&
    text(row.partido) &&
    text(row.apuesta) &&
    hasNumber(row.cuota) &&
    hasNumber(row.stake) &&
    validResults.includes(result) &&
    (result === "pendiente" || result === "" || hasNumber(row.profit));

  if (valid && seen.has(duplicateKey)) {
    if (row.idPublicacion) seen.get(duplicateKey).idConflict = true;
    return false;
  }
  if (valid) seen.set(duplicateKey, row);
  return Boolean(valid);
};

const parseRows = (csv) => {
  const rows = parseCsv(csv);
  const headerIndex = rows.findIndex(
    (row) =>
      row.some((cell) => normalize(cell) === "fecha") &&
      row.some((cell) => ["competicion", "competición"].includes(normalize(cell))) &&
      row.some((cell) => ["apuesta", "pick"].includes(normalize(cell)))
  );

  if (headerIndex < 0) throw new Error("No se encontró la cabecera del registro.");

  const headers = rows[headerIndex];
  const seen = new Map();

  return rows
    .slice(headerIndex + 1)
    .map((row) => {
      const apuesta = getCell(row, headers, "apuesta");
      const tipo = getCell(row, headers, "tipo");

      const metadata = {};
      for (const key of ["idPublicacion", "publicadoEn", "mercado", "probabilidadEstimada",
        "argumento", "riesgo", "fuente", "corte", "hora", "zona"]) {
        const value = text(getCell(row, headers, key));
        if (value) metadata[key] = value;
      }

      // Tracking histórico guarda el texto del análisis en Datos/Estadísticas.
      let datos = getCell(row, headers, "datos");
      const legacy = text(datos).match(/^(?:📊\s*)?Argumentos?\s*:?\s*\n([\s\S]+)$/iu);
      if (legacy && !metadata.argumento) {
        metadata.argumento = legacy[1].replace(/^[ \t]*[▪◾]️?[ \t]*/gmu, "").trim();
        datos = "";
      }
      return {
        ...metadata,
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
        datos,
        resumen: getCell(row, headers, "resumen"),
        resultadoSelecciones: getCell(row, headers, "resultadoSelecciones"),
        tipo: tipo || (normalize(apuesta).includes("dorado") || normalize(apuesta).includes("senal sigma") ? "Señal Sigma" : "Gratis"),
      };
    })
    .filter((row) => row.fecha || row.competition || row.partido || row.apuesta || row.resultado)
    .filter((row) => isValidRow(row, seen))
    .map(applyVoidAdjustment);
};

const isSettled = (row) => !["", "pendiente"].includes(normalize(row.resultado));

const isWin = (row) => ["ganado", "ganada", "verde", "win"].includes(normalize(row.resultado));

const calculateSummary = (rows) => {
  const settled = rows.filter(isSettled);
  // Tracking redondea cada beneficio por separado. Solo aceptar diferencias de redondeo.
  const sum = settled.reduce((total, row) => total + numberFrom(row.profit), 0);
  const last = settled.at(-1)?.acumulado;
  const balance = /\d/.test(last || "") && Math.abs(numberFrom(last) - sum) <= 0.010001
    ? numberFrom(last) : sum;
  const stake = settled.reduce((sum, row) => sum + (numberFrom(row.stake) || 1), 0);
  const wins = settled.filter(isWin).length;
  const losses = settled.filter(row => ["perdido","perdida","rojo","loss"].includes(normalize(row.resultado))).length;
  const avgOdd = settled.length ? settled.reduce((sum, row) => sum + numberFrom(row.cuota), 0) / settled.length : 0;
  const round = (value) => Number(value.toFixed(4));

  return {
    totalRows: rows.length,
    settled: settled.length,
    wins,
    balance: round(balance),
    yield: round(stake ? balance / stake : 0),
    hitRate: wins + losses ? round(wins / (wins + losses)) : null,
    avgOdd: round(avgOdd),
    avgStake: round(settled.length ? stake / settled.length : 0),
  };
};

const buildPayload = (rows, source) => ({
  source,
  updatedAt: new Date().toISOString(),
  rows,
  summary: calculateSummary(rows),
});

const json = (payload, status, cacheControl) => Response.json(payload, {
  status,
  headers: { "cache-control": cacheControl },
});

async function getResponse(sheetUrl = DEFAULT_SHEET_URL) {
  try {
    const source = new URL(sheetUrl);
    // El enlace general de este libro abre el resumen, no las filas de Tracking.
    const tracking = new URL(DEFAULT_SHEET_URL);
    if (source.origin === tracking.origin && source.pathname === tracking.pathname && !source.searchParams.has("gid")) {
      source.search = tracking.search;
    }
    source.searchParams.set("_", Date.now());
    const response = await fetch(source.href, {
      cache: "no-store",
      headers: { "user-agent": "SigmaBet registry cache" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`La fuente respondió ${response.status}`);

    const rows = parseRows(await response.text());
    const payload = buildPayload(rows, "fresh");
    if (source.hostname === "127.0.0.1" && response.headers.has("x-tracking-snapshot")) {
      payload.updatedAt = response.headers.get("x-tracking-snapshot");
      payload.source = "stale";
    }
    lastSuccessfulRegistry = { sheetUrl, payload };
    return json(payload, 200, "public, s-maxage=60, stale-while-revalidate=300, stale-if-error=86400");
  } catch {
    if (lastSuccessfulRegistry?.sheetUrl === sheetUrl) {
      return json(
        { ...lastSuccessfulRegistry.payload, source: "stale", staleReason: "No se pudo actualizar la fuente." },
        200, "public, s-maxage=30, stale-while-revalidate=300"
      );
    }
    return json({
      source: "error",
      error: "El registro no está disponible temporalmente. Inténtalo de nuevo más tarde.",
    }, 503, "no-store");
  }
}

module.exports = async function handler(_req, res) {
  const response = await getResponse(process.env.SIGMABET_REGISTRY_CSV_URL || undefined);
  res.statusCode = response.status;
  response.headers.forEach((value, name) => res.setHeader(name, value));
  res.end(await response.text());
};
module.exports.getResponse = getResponse;

module.exports.fromCSV = csv => buildPayload(parseRows(csv), "fresh");

module.exports.trackingUrl = DEFAULT_SHEET_URL;
