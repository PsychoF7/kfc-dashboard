import ExcelJS from "exceljs";

// Reporte resumen por tienda(s) y periodo. No incluye al proveedor de reparto en ninguna parte.
const C = { oscuro: "FF212135", morado: "FF891DFF", gris: "FFE9EAF2", blanco: "FFFFFFFF", texto: "FF212135", sutil: "FF6B6B7B", verde: "FFDFF5E6", rojo: "FFFBE0E0" };
const FONT = "Arial";
const thin = { style: "thin" as const, color: { argb: "FFCFCEDD" } };
const BORDE = { top: thin, left: thin, bottom: thin, right: thin };
const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

export interface Fila {
  k: string | number;
  ordenes: number;
  completadas: number;
  devueltas?: number;
  canceladas?: number;
  venta: number;
  t_asig?: number | null;
  t_lleg?: number | null;
  t_esp?: number | null;
  t_ent?: number | null;
  t_tot?: number | null;
}
export interface Reporte {
  periodo: { desde: string | null; hasta: string | null };
  total: Fila & { tiendas: number; devueltas: number; canceladas: number };
  cumplimiento: { con_dato: number; h45: number; h60: number; mas60: number };
  semanas: Fila[];
  dias: Fila[];
  horas: Fila[];
  pagos: Fila[];
  tickets: Fila[];
  tiendas: Fila[];
}

type Fmt = "txt" | "int" | "min" | "pct" | "mxn";
const N = (v: unknown) => (typeof v === "number" ? v : v == null ? 0 : Number(v));
const div = (a: number, b: number) => (b > 0 ? a / b : null);

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIAS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const RANGOS = ["", "Hasta $250", "$251 a $400", "$401 a $600", "Más de $600"];
const dm = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MES[m - 1]}`;
};
const fechaLarga = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MES[m - 1]} ${y}`;
};

function hoja(wb: ExcelJS.Workbook, nombre: string, anchos: number[]) {
  const ws = wb.addWorksheet(nombre, {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.getColumn(1).width = 3;
  anchos.forEach((w, i) => (ws.getColumn(i + 2).width = w));
  return ws;
}
function titulo(ws: ExcelJS.Worksheet, fila: number, texto: string, cols: number, color = C.oscuro, size = 13) {
  ws.mergeCells(fila, 2, fila, cols + 1);
  const c = ws.getCell(fila, 2);
  c.value = texto;
  c.font = { name: FONT, size, bold: true, color: { argb: C.blanco } };
  c.fill = fill(color);
  c.alignment = { vertical: "middle", indent: 1 };
  ws.getRow(fila).height = 24;
}
function encabezado(ws: ExcelJS.Worksheet, fila: number, textos: string[]) {
  textos.forEach((t, i) => {
    const c = ws.getCell(fila, i + 2);
    c.value = t;
    c.font = { name: FONT, size: 10, bold: true, color: { argb: C.blanco } };
    c.fill = fill(C.morado);
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = BORDE;
  });
  ws.getRow(fila).height = 32;
}
function fila(ws: ExcelJS.Worksheet, f: number, valores: [ExcelJS.CellValue, Fmt][], i: number, negrita = false) {
  valores.forEach(([v, fmt], k) => {
    const c = ws.getCell(f, k + 2);
    c.value = v ?? null;
    c.fill = fill(i % 2 === 0 ? C.gris : C.blanco);
    c.border = BORDE;
    c.font = { name: FONT, size: 10, bold: negrita, color: { argb: C.texto } };
    c.alignment = { vertical: "middle", horizontal: fmt === "txt" ? "left" : "center" };
    if (fmt === "int") c.numFmt = "#,##0";
    if (fmt === "min") c.numFmt = "0.0";
    if (fmt === "pct") c.numFmt = "0.0%";
    if (fmt === "mxn") c.numFmt = "$#,##0.00";
  });
}
function escala(ws: ExcelJS.Worksheet, ref: string, invertida = false) {
  const col = [{ argb: "FF63BE7B" }, { argb: "FFFFEB84" }, { argb: "FFF8696B" }];
  ws.addConditionalFormatting({
    ref,
    rules: [{ type: "colorScale", priority: 1, cfvo: [{ type: "min" }, { type: "percentile", value: 50 }, { type: "max" }], color: invertida ? [...col].reverse() : col }],
  });
}

const COLS_VENTA = ["Órdenes", "Completadas", "Devueltas", "Canceladas", "Tasa de éxito", "Venta completada", "Ticket promedio"];
const valsVenta = (r: Fila, etiqueta: string): [ExcelJS.CellValue, Fmt][] => [
  [etiqueta, "txt"],
  [N(r.ordenes), "int"],
  [N(r.completadas), "int"],
  [N(r.devueltas), "int"],
  [N(r.canceladas), "int"],
  [div(N(r.completadas), N(r.ordenes)), "pct"],
  [N(r.venta), "mxn"],
  [div(N(r.venta), N(r.completadas)), "mxn"],
];
const COLS_TIEMPO = ["Asignación promedio (min)", "Llegada a tienda promedio (min)", "Espera en tienda promedio (min)", "Entrega promedio (min)", "Tiempo total promedio (min)"];
const valsTiempo = (r: Fila): [ExcelJS.CellValue, Fmt][] => [
  [r.t_asig == null ? null : N(r.t_asig), "min"],
  [r.t_lleg == null ? null : N(r.t_lleg), "min"],
  [r.t_esp == null ? null : N(r.t_esp), "min"],
  [r.t_ent == null ? null : N(r.t_ent), "min"],
  [r.t_tot == null ? null : N(r.t_tot), "min"],
];

function tabla(ws: ExcelJS.Worksheet, inicio: number, tituloTxt: string, primera: string, filas: Fila[], etiqueta: (r: Fila) => string, conTiempos = false, conTotal?: Fila) {
  const cols = COLS_VENTA.length + 1 + (conTiempos ? COLS_TIEMPO.length : 0);
  titulo(ws, inicio, tituloTxt, cols, C.oscuro, 12);
  encabezado(ws, inicio + 1, [primera, ...COLS_VENTA, ...(conTiempos ? COLS_TIEMPO : [])]);
  let f = inicio + 2;
  filas.forEach((r, i) => {
    fila(ws, f, [...valsVenta(r, etiqueta(r)), ...(conTiempos ? valsTiempo(r) : [])], i);
    f++;
  });
  if (conTotal) {
    fila(ws, f, [...valsVenta(conTotal, "Total"), ...(conTiempos ? valsTiempo(conTotal) : [])], 0, true);
    f++;
  }
  return { primeraFila: inicio + 2, ultimaFila: inicio + 1 + filas.length, siguiente: f + 1 };
}

export async function construirReporteResumen(d: Reporte, nombreTiendas: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Panel Operativo KFC";
  const t = d.total;
  const desde = d.periodo.desde ?? "";
  const hasta = d.periodo.hasta ?? "";
  const periodo = desde ? `${fechaLarga(desde)} al ${fechaLarga(hasta)}` : "sin datos";
  const varias = N(t.tiendas) > 1;

  // ---------------- Resumen
  const r = hoja(wb, "Resumen", [34, 16, 16, 16, 16, 16, 16, 16]);
  r.mergeCells("B2:I3");
  const h = r.getCell("B2");
  h.value = `RESUMEN OPERATIVO — ${nombreTiendas.toUpperCase()}`;
  h.font = { name: FONT, size: 14, bold: true, color: { argb: C.blanco } };
  h.fill = fill(C.oscuro);
  h.alignment = { vertical: "middle", indent: 1 };
  r.mergeCells("B4:I4");
  r.getCell("B4").value = `Periodo: ${periodo}`;
  r.getCell("B4").font = { name: FONT, size: 10, color: { argb: C.sutil } };

  titulo(r, 6, "Indicadores del periodo", 8, C.morado, 12);
  encabezado(r, 7, ["Indicador", "Valor"]);
  const kp: [string, ExcelJS.CellValue, Fmt][] = [
    ["Órdenes totales", N(t.ordenes), "int"],
    ["Completadas", N(t.completadas), "int"],
    ["Devueltas", N(t.devueltas), "int"],
    ["Canceladas", N(t.canceladas), "int"],
    ["Tasa de éxito", div(N(t.completadas), N(t.ordenes)), "pct"],
    ["Venta completada (MXN)", N(t.venta), "mxn"],
    ["Ticket promedio (MXN)", div(N(t.venta), N(t.completadas)), "mxn"],
  ];
  if (varias) kp.unshift(["Tiendas con órdenes", N(t.tiendas), "int"]);
  const mejor = [...d.semanas].sort((a, b) => N(b.venta) - N(a.venta))[0];
  if (mejor && d.semanas.length > 1) kp.push(["Mejor semana", `${dm(String(mejor.k))} — ${mejor.venta.toLocaleString("es-MX", { style: "currency", currency: "MXN" })}`, "txt"]);
  kp.forEach(([n, v, f], i) => fila(r, 8 + i, [[n, "txt"], [v, f]], i));
  let pos = 8 + kp.length + 1;

  titulo(r, pos, "Tiempos promedio por orden", 8, C.morado, 12);
  encabezado(r, pos + 1, ["Etapa", "Minutos (promedio)"]);
  const tp: [string, number | null | undefined][] = [
    ["Asignación de repartidor", t.t_asig],
    ["Llegada a tienda", t.t_lleg],
    ["Espera en tienda", t.t_esp],
    ["Entrega al cliente", t.t_ent],
    ["Tiempo total", t.t_tot],
  ];
  tp.forEach(([n, v], i) => fila(r, pos + 2 + i, [[n, "txt"], [v == null ? null : N(v), "min"]], i, n === "Tiempo total"));
  pos += 2 + tp.length + 1;

  const cu = d.cumplimiento;
  titulo(r, pos, "Cumplimiento de tiempo total", 8, C.morado, 12);
  encabezado(r, pos + 1, ["Rango", "Órdenes", "Porcentaje"]);
  const cp: [string, number][] = [["Menos de 45 min", cu.h45], ["Entre 45 y 60 min", cu.h60], ["Más de 60 min", cu.mas60]];
  cp.forEach(([n, v], i) => fila(r, pos + 2 + i, [[n, "txt"], [N(v), "int"], [div(N(v), N(cu.con_dato)), "pct"]], i));
  pos += 2 + cp.length + 1;

  if (varias) {
    const todas = d.tiendas.filter((x) => N(x.ordenes) > 0);
    const n = Math.min(5, Math.floor(todas.length / 2) || 1);
    // Tiendas con muy pocas órdenes (recién abiertas, en pausa) no son comparables: se dejan fuera de los rankings.
    const piso = Math.max(10, Math.round(N(t.ordenes) / Math.max(todas.length, 1) / 4));
    const conVol = todas.filter((x) => N(x.ordenes) >= piso);
    const ti = conVol.length >= 2 * n ? conVol : todas;
    const nota = ti === conVol ? ` (mínimo ${piso} órdenes)` : "";
    const bloque = (tit: string, lista: Fila[], color: string) => {
      titulo(r, pos, tit, 8, color, 12);
      encabezado(r, pos + 1, ["Tienda", "Órdenes", "Completadas", "Tasa de éxito", "Venta completada", "Tiempo total promedio (min)"]);
      lista.forEach((x, i) =>
        fila(r, pos + 2 + i, [[String(x.k), "txt"], [N(x.ordenes), "int"], [N(x.completadas), "int"], [div(N(x.completadas), N(x.ordenes)), "pct"], [N(x.venta), "mxn"], [x.t_tot == null ? null : N(x.t_tot), "min"]], i),
      );
      pos += 2 + lista.length + 1;
    };
    const porVenta = [...ti].sort((a, b) => N(b.venta) - N(a.venta));
    bloque(`Mejores ${n} tiendas por venta${nota}`, porVenta.slice(0, n), "FF1E8E4E");
    bloque(`Menores ${n} tiendas por venta${nota}`, porVenta.slice(-n).reverse(), "FFC0392B");
    const tasa = (x: Fila) => N(x.completadas) / N(x.ordenes);
    const porExito = [...ti].sort((a, b) => tasa(b) - tasa(a) || N(b.ordenes) - N(a.ordenes));
    bloque(`Mejores ${n} tiendas por tasa de éxito${nota}`, porExito.slice(0, n), "FF1E8E4E");
    bloque(`Menores ${n} tiendas por tasa de éxito${nota}`, porExito.slice(-n).reverse(), "FFC0392B");
    const porTiempo = ti.filter((x) => x.t_tot != null).sort((a, b) => N(a.t_tot) - N(b.t_tot));
    if (porTiempo.length >= 2 * n) {
      bloque(`Tiendas más rápidas (tiempo total)${nota}`, porTiempo.slice(0, n), "FF1E8E4E");
      bloque(`Tiendas más lentas (tiempo total)${nota}`, porTiempo.slice(-n).reverse(), "FFC0392B");
    }
  }

  // ---------------- Ventas
  const v = hoja(wb, "Ventas", [22, 12, 13, 12, 12, 13, 18, 16]);
  titulo(v, 2, `VENTAS — ${periodo}`, 8, C.oscuro, 14);
  let p = tabla(v, 4, "Por semana", "Semana", d.semanas, (x) => {
    const ini = String(x.k) < desde ? desde : String(x.k);
    const d0 = new Date(String(x.k) + "T00:00:00Z");
    d0.setUTCDate(d0.getUTCDate() + 6);
    let fin = d0.toISOString().slice(0, 10);
    if (hasta && fin > hasta) fin = hasta;
    return `${dm(ini)} a ${dm(fin)}`;
  });
  if (p.ultimaFila >= p.primeraFila) escala(v, `H${p.primeraFila}:H${p.ultimaFila}`);
  p = tabla(v, p.siguiente, "Por día de la semana", "Día", d.dias, (x) => DIAS[Number(x.k)]);
  if (p.ultimaFila >= p.primeraFila) escala(v, `H${p.primeraFila}:H${p.ultimaFila}`);
  p = tabla(v, p.siguiente, "Por hora de creación", "Hora", d.horas, (x) => `${String(x.k).padStart(2, "0")}:00`);
  if (p.ultimaFila >= p.primeraFila) escala(v, `H${p.primeraFila}:H${p.ultimaFila}`);
  p = tabla(v, p.siguiente, "Por método de pago", "Método", d.pagos, (x) => String(x.k));
  tabla(v, p.siguiente, "Por rango de ticket", "Rango", d.tickets, (x) => RANGOS[Number(x.k)]);

  // ---------------- Devoluciones y cancelaciones
  const dv = hoja(wb, "Devoluciones y cancelaciones", [22, 12, 13, 12, 12, 14, 14]);
  titulo(dv, 2, `DEVOLUCIONES Y CANCELACIONES — ${periodo}`, 7, C.oscuro, 14);
  const colsDv = ["Órdenes", "Devueltas", "Canceladas", "Total problemas", "% sobre órdenes"];
  const bloqueDv = (inicio: number, tit: string, prim: string, filas: Fila[], et: (x: Fila) => string) => {
    titulo(dv, inicio, tit, 7, C.oscuro, 12);
    encabezado(dv, inicio + 1, [prim, ...colsDv, "Venta completada"]);
    filas.forEach((x, i) => {
      const prob = N(x.devueltas) + N(x.canceladas);
      fila(dv, inicio + 2 + i, [[et(x), "txt"], [N(x.ordenes), "int"], [N(x.devueltas), "int"], [N(x.canceladas), "int"], [prob, "int"], [div(prob, N(x.ordenes)), "pct"], [N(x.venta), "mxn"]], i);
    });
    const ult = inicio + 1 + filas.length;
    if (filas.length) escala(dv, `G${inicio + 2}:G${ult}`, true);
    return ult + 2;
  };
  let q = bloqueDv(4, "Por semana", "Semana", d.semanas, (x) => dm(String(x.k)));
  q = bloqueDv(q, "Por día de la semana", "Día", d.dias, (x) => DIAS[Number(x.k)]);
  q = bloqueDv(q, "Por hora de creación", "Hora", d.horas, (x) => `${String(x.k).padStart(2, "0")}:00`);
  q = bloqueDv(q, "Por método de pago", "Método", d.pagos, (x) => String(x.k));
  if (varias) {
    const peor = [...d.tiendas].filter((x) => N(x.ordenes) > 0).sort((a, b) => (N(b.devueltas) + N(b.canceladas)) / N(b.ordenes) - (N(a.devueltas) + N(a.canceladas)) / N(a.ordenes));
    bloqueDv(q, "Por tienda (de mayor a menor porcentaje)", "Tienda", peor, (x) => String(x.k));
    dv.getColumn(2).width = 40;
  }

  // ---------------- Tiempos
  const ts = hoja(wb, "Tiempos", [22, 11, 15, 15, 15, 15, 15]);
  titulo(ts, 2, `TIEMPOS PROMEDIO — ${periodo}`, 7, C.oscuro, 14);
  ts.mergeCells("B3:H3");
  const nt = ts.getCell("B3");
  nt.value = "Los promedios incluyen órdenes planeadas (pedidas con anticipación), que pueden elevar el tiempo de asignación, sobre todo en las primeras horas del día.";
  nt.font = { name: FONT, size: 9, italic: true, color: { argb: C.sutil } };
  nt.alignment = { vertical: "middle", wrapText: true };
  ts.getRow(3).height = 26;
  const bloqueT = (inicio: number, tit: string, prim: string, filas: Fila[], et: (x: Fila) => string) => {
    titulo(ts, inicio, tit, 7, C.oscuro, 12);
    encabezado(ts, inicio + 1, [prim, "Órdenes", ...COLS_TIEMPO]);
    filas.forEach((x, i) => fila(ts, inicio + 2 + i, [[et(x), "txt"], [N(x.ordenes), "int"], ...valsTiempo(x)], i));
    const ult = inicio + 1 + filas.length;
    if (filas.length) escala(ts, `H${inicio + 2}:H${ult}`, true);
    return ult + 2;
  };
  let w = bloqueT(5, "Por semana", "Semana", d.semanas, (x) => dm(String(x.k)));
  w = bloqueT(w, "Por día de la semana", "Día", d.dias, (x) => DIAS[Number(x.k)]);
  w = bloqueT(w, "Por hora de creación", "Hora", d.horas, (x) => `${String(x.k).padStart(2, "0")}:00`);
  titulo(ts, w, "Cumplimiento del tiempo total", 7, C.oscuro, 12);
  encabezado(ts, w + 1, ["Rango", "Órdenes", "Porcentaje"]);
  cp.forEach(([n, val], i) => fila(ts, w + 2 + i, [[n, "txt"], [N(val), "int"], [div(N(val), N(cu.con_dato)), "pct"]], i));
  w += 2 + cp.length + 1;
  if (varias) {
    titulo(ts, w, "Tiempo total promedio por tienda", 7, C.oscuro, 12);
    encabezado(ts, w + 1, ["Tienda", "Órdenes", "Tiempo total promedio (min)"]);
    [...d.tiendas].filter((x) => x.t_tot != null).sort((a, b) => N(a.t_tot) - N(b.t_tot)).forEach((x, i) =>
      fila(ts, w + 2 + i, [[String(x.k), "txt"], [N(x.ordenes), "int"], [N(x.t_tot), "min"]], i),
    );
    ts.getColumn(2).width = 40;
  }

  // ---------------- Tiendas (solo varias)
  if (varias) {
    const tt = hoja(wb, "Por tienda", [40, 12, 13, 12, 12, 13, 18, 16, 16]);
    titulo(tt, 2, `DETALLE POR TIENDA — ${periodo}`, 9, C.oscuro, 14);
    const lista = [...d.tiendas].sort((a, b) => N(b.venta) - N(a.venta));
    encabezado(tt, 4, ["Tienda", ...COLS_VENTA, "Tiempo total promedio (min)"]);
    lista.forEach((x, i) => fila(tt, 5 + i, [...valsVenta(x, String(x.k)), [x.t_tot == null ? null : N(x.t_tot), "min"]], i));
    fila(tt, 5 + lista.length, [...valsVenta(t, "Total"), [t.t_tot == null ? null : N(t.t_tot), "min"]], 0, true);
    tt.views = [{ showGridLines: false, state: "frozen", ySplit: 4 }];
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}
