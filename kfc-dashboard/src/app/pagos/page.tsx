"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { getWeekRange } from "@/lib/week";
import EmailComposer from "@/components/EmailComposer";

interface DiaComparativa {
  dia: string;
  en_ventas: number;
  en_operaciones: number;
  diferencia: number;
  integraciones?: number;
}

interface FilaIntegracion {
  canal: string;
  dia: string;
  n_ordenes: number;
  venta: number;
  n_efectivo: number;
  n_tarjeta: number;
  monto_efectivo: number;
  monto_tarjeta: number;
}

interface FilaDesglose {
  categoria: "general" | "delivery" | "flotilla" | "franquicia";
  monto_efectivo: number;
  n_efectivo: number;
  n_tarjeta: number;
  envios_efectivo: number;
  envios_tarjeta: number;
  total_envio: number;
  efectivo_depositar: number;
  deposito_envios_tarjeta: number;
}

interface TiendaTrend {
  restaurant: string;
  monto_actual: number;
  monto_anterior: number;
  diferencia: number;
  pct_cambio: number | null;
  dejo_de_operar: boolean;
}

interface HistoricoFila {
  id: string;
  semana_inicio: string;
  semana_fin: string;
  categoria: string;
  monto_efectivo: number;
  n_efectivo: number;
  n_tarjeta: number;
  envios_efectivo: number;
  envios_tarjeta: number;
  total_envio: number;
  efectivo_depositar: number;
  estado: string;
}

interface HistoricoIntegracion {
  semana_inicio: string;
  canal: string;
  n_ordenes: number;
  venta: number;
  n_efectivo: number;
  n_tarjeta: number;
  monto_efectivo: number;
  monto_tarjeta: number;
}

interface SemanaHistorico {
  semana_inicio: string;
  general: HistoricoFila | undefined;
  detalle: HistoricoFila[]; // Delivery, Mi Flotilla y Franquicias (lo que se despliega)
}

interface TiendaInactiva {
  restaurant: string;
  ultima_orden: string | null;
  dias_sin_operar: number | null;
}

const CATEGORIA_LABEL: Record<string, string> = {
  general: "General",
  delivery: "Delivery",
  flotilla: "Mi Flotilla",
  franquicia: "Franquicias",
};

const CATEGORIA_ORDEN: Record<string, number> = { general: 0, delivery: 1, flotilla: 2, franquicia: 3 };

const UMBRAL_DIFERENCIA = 5;
const TOP_N = 5;
const UMBRAL_DIAS_INACTIVA = 10;

const money = (n: number | null | undefined) =>
  n == null ? "—" : `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2 })}`;
const int = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("es-MX"));

const CANALES_INTEGRACION: Record<string, string> = {
  RAPPI: "Rappi",
  DIDI_FOOD: "Didi Food",
  UBER_EATS: "Uber Eats",
  UBEREATS: "Uber Eats",
};
const canalLabel = (c: string) =>
  CANALES_INTEGRACION[c] ??
  c
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

const diaLabel = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });

/** Celdas numéricas de una fila del histórico (se reusan en la fila de semana y en el detalle). */
function CeldasHistorico({ h, destacado }: { h: HistoricoFila; destacado?: boolean }) {
  const base = destacado ? "text-ink-900" : "text-ink-700";
  return (
    <>
      <td className={`py-2 pr-4 text-right ${base}`}>{money(h.monto_efectivo)}</td>
      <td className={`py-2 pr-4 text-right ${base}`}>{int(h.n_efectivo)}</td>
      <td className={`py-2 pr-4 text-right ${base}`}>{int(h.n_tarjeta)}</td>
      <td className={`py-2 pr-4 text-right ${base}`}>{money(h.envios_efectivo)}</td>
      <td className={`py-2 pr-4 text-right ${base}`}>{money(h.envios_tarjeta)}</td>
      <td className={`py-2 pr-4 text-right ${base}`}>{money(h.total_envio)}</td>
      <td className="py-2 pr-4 text-right font-semibold text-ink-900">
        {money(h.efectivo_depositar)}
      </td>
    </>
  );
}

export default function PagosPage() {
  const [anchorDate, setAnchorDate] = useState("");
  const [dias, setDias] = useState<DiaComparativa[] | null>(null);
  const [filas, setFilas] = useState<FilaDesglose[] | null>(null);
  const [tiendas, setTiendas] = useState<TiendaTrend[] | null>(null);
  const [inactivas, setInactivas] = useState<TiendaInactiva[] | null>(null);
  const [integracion, setIntegracion] = useState<FilaIntegracion[] | null>(null);
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(false);
  const [actualizandoHoja, setActualizandoHoja] = useState(false);
  const [confirmandoHoja, setConfirmandoHoja] = useState(false);
  const [hojaResultado, setHojaResultado] = useState<{ ok?: boolean; error?: string } | null>(
    null
  );

  const [historico, setHistorico] = useState<HistoricoFila[] | null>(null);
  const [histIntegraciones, setHistIntegraciones] = useState<HistoricoIntegracion[]>([]);
  const [integAbiertas, setIntegAbiertas] = useState<Set<string>>(new Set());
  const [filtroSemana, setFiltroSemana] = useState("");
  const [semanasAbiertas, setSemanasAbiertas] = useState<Set<string>>(new Set());
  const [composerOpen, setComposerOpen] = useState(false);

  const week = useMemo(() => (anchorDate ? getWeekRange(anchorDate) : null), [anchorDate]);

  useEffect(() => {
    if (!week) return;
    setLoading(true);
    setError(null);
    setGuardadoOk(false);

    Promise.all([
      fetch(`/api/pagos/comparativa?week_start=${week.start}&week_end=${week.end}`, {
        cache: "no-store",
      }).then((r) => r.json()),
      fetch(`/api/pagos/desglose?week_start=${week.start}&week_end=${week.end}`, {
        cache: "no-store",
      }).then((r) => r.json()),
      fetch(`/api/pagos/tendencia?week_start=${week.start}&week_end=${week.end}`, {
        cache: "no-store",
      }).then((r) => r.json()),
      fetch(`/api/pagos/inactividad?as_of=${week.end}`, { cache: "no-store" }).then((r) =>
        r.json()
      ),
      fetch(`/api/pagos/notas?week_start=${week.start}`, { cache: "no-store" }).then((r) =>
        r.json()
      ),
    ])
      .then(([comparativa, desglose, tendencia, inactividad, notasRes]) => {
        if (comparativa?.error) throw new Error(comparativa.error);
        if (desglose?.error) throw new Error(desglose.error);
        if (tendencia?.error) throw new Error(tendencia.error);
        if (inactividad?.error) throw new Error(inactividad.error);
        setDias(comparativa.dias);
        setFilas(desglose.filas);
        setTiendas(tendencia.tiendas);
        setInactivas(inactividad.tiendas);
        const notasMap: Record<string, string> = {};
        (notasRes.notas ?? []).forEach((n: { restaurant: string; nota: string | null }) => {
          notasMap[n.restaurant] = n.nota ?? "";
        });
        setNotas(notasMap);
      })
      .catch((e) => setError(e.message ?? "No se pudo calcular el desglose."))
      .finally(() => setLoading(false));
  }, [week]);

  useEffect(() => {
    if (!week) return;
    setIntegracion(null);
    fetch(`/api/pagos/integraciones?week_start=${week.start}&week_end=${week.end}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((res) => setIntegracion(Array.isArray(res.filas) ? res.filas : null))
      .catch(() => setIntegracion(null));
  }, [week]);

  useEffect(() => {
    const url = filtroSemana
      ? `/api/pagos/historico?week_start=${filtroSemana}`
      : "/api/pagos/historico";
    fetch(url, { cache: "no-store" })
      .then((r) => r.json())
      .then((res) => {
        const filas: HistoricoFila[] = res.filas ?? [];
        filas.sort((a, b) => {
          if (a.semana_inicio !== b.semana_inicio) {
            return b.semana_inicio.localeCompare(a.semana_inicio);
          }
          return (CATEGORIA_ORDEN[a.categoria] ?? 9) - (CATEGORIA_ORDEN[b.categoria] ?? 9);
        });
        setHistorico(filas);
      })
      .catch(() => setHistorico([]));
  }, [filtroSemana, guardadoOk]);

  useEffect(() => {
    const url = filtroSemana
      ? `/api/pagos/historico-integraciones?week_start=${filtroSemana}`
      : "/api/pagos/historico-integraciones";
    fetch(url, { cache: "no-store" })
      .then((r) => r.json())
      .then((res) => setHistIntegraciones(Array.isArray(res.filas) ? res.filas : []))
      .catch(() => setHistIntegraciones([]));
  }, [filtroSemana, guardadoOk]);

  // Si filtras una sola semana, se muestra ya desplegada.
  useEffect(() => {
    setSemanasAbiertas(filtroSemana ? new Set([filtroSemana]) : new Set());
    setIntegAbiertas(filtroSemana ? new Set([filtroSemana]) : new Set());
  }, [filtroSemana]);

  async function guardarHistorico() {
    if (!week || !filas) return;
    setGuardando(true);
    try {
      const res = await fetch("/api/pagos/historico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week_start: week.start, week_end: week.end, filas }),
      });
      const data = await res.json();
      if (data?.error) throw new Error(data.error);
      const resInt = await fetch("/api/pagos/historico-integraciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week_start: week.start, week_end: week.end, filas: integPorCanal }),
      });
      const dataInt = await resInt.json();
      if (dataInt?.error) {
        throw new Error(`Se guardó el desglose, pero no las integraciones: ${dataInt.error}`);
      }
      setGuardadoOk(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar en el histórico.");
    } finally {
      setGuardando(false);
    }
  }

  async function guardarNota(restaurant: string, nota: string) {
    if (!week) return;
    try {
      await fetch("/api/pagos/notas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week_start: week.start, restaurant, nota }),
      });
    } catch {
      // silencioso: si falla, el valor se queda visible y se puede reintentar al perder foco de nuevo
    }
  }

  async function actualizarHoja() {
    // La hoja "Relacion Semanal 2026" lleva los números de DELIVERY (sin Mi Flotilla ni Franquicias)
    const filaHoja = filas?.find((f) => f.categoria === "delivery");
    if (!week || !filaHoja) return;
    setActualizandoHoja(true);
    setHojaResultado(null);
    try {
      const res = await fetch("/api/pagos/actualizar-hoja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekNumber: week.weekNumber, general: filaHoja }),
      });
      const data = await res.json();
      if (data?.error) throw new Error(data.error);
      setHojaResultado({ ok: true });
    } catch (e) {
      setHojaResultado({
        error: e instanceof Error ? e.message : "No se pudo actualizar la hoja.",
      });
    } finally {
      setActualizandoHoja(false);
      setConfirmandoHoja(false);
    }
  }

  function toggleSemana(s: string) {
    setSemanasAbiertas((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  }

  const totalVentas = dias?.reduce((s, d) => s + d.en_ventas, 0) ?? 0;
  const totalOps = dias?.reduce((s, d) => s + d.en_operaciones, 0) ?? 0;
  const totalIntegraciones = dias?.reduce((s, d) => s + (d.integraciones ?? 0), 0) ?? 0;
  const integPorCanal = useMemo(() => {
    const m = new Map<string, Omit<FilaIntegracion, "dia">>();
    (integracion ?? []).forEach((f) => {
      const a = m.get(f.canal) ?? { canal: f.canal, n_ordenes: 0, venta: 0, n_efectivo: 0, n_tarjeta: 0, monto_efectivo: 0, monto_tarjeta: 0 };
      a.n_ordenes += Number(f.n_ordenes);
      a.venta += Number(f.venta);
      a.n_efectivo += Number(f.n_efectivo);
      a.n_tarjeta += Number(f.n_tarjeta);
      a.monto_efectivo += Number(f.monto_efectivo);
      a.monto_tarjeta += Number(f.monto_tarjeta);
      m.set(f.canal, a);
    });
    return Array.from(m.values()).sort((a, b) => b.n_ordenes - a.n_ordenes);
  }, [integracion]);
  const integTotal = integPorCanal.reduce(
    (t, c) => ({
      n_ordenes: t.n_ordenes + c.n_ordenes,
      venta: t.venta + c.venta,
      n_efectivo: t.n_efectivo + c.n_efectivo,
      n_tarjeta: t.n_tarjeta + c.n_tarjeta,
      monto_efectivo: t.monto_efectivo + c.monto_efectivo,
      monto_tarjeta: t.monto_tarjeta + c.monto_tarjeta,
    }),
    { n_ordenes: 0, venta: 0, n_efectivo: 0, n_tarjeta: 0, monto_efectivo: 0, monto_tarjeta: 0 }
  );
  const integPorDia = useMemo(() => {
    const m = new Map<string, { n: number; venta: number }>();
    (integracion ?? []).forEach((f) => {
      const a = m.get(f.dia) ?? { n: 0, venta: 0 };
      a.n += Number(f.n_ordenes);
      a.venta += Number(f.venta);
      m.set(f.dia, a);
    });
    return m;
  }, [integracion]);
  const diferenciaTotal = Math.abs(totalVentas - totalOps);
  const hayQueRevisar = diferenciaTotal > UMBRAL_DIFERENCIA;

  const totalActual = tiendas?.reduce((s, t) => s + t.monto_actual, 0) ?? 0;
  const totalAnterior = tiendas?.reduce((s, t) => s + t.monto_anterior, 0) ?? 0;
  const pctCambioTotal =
    totalAnterior > 0 ? ((totalActual - totalAnterior) / totalAnterior) * 100 : null;
  const tiendasDetenidas = tiendas?.filter((t) => t.dejo_de_operar) ?? [];
  const tiendasSinOperacion = (inactivas ?? [])
    .filter((t) => (t.dias_sin_operar ?? 0) >= UMBRAL_DIAS_INACTIVA)
    .sort((a, b) => (b.dias_sin_operar ?? 0) - (a.dias_sin_operar ?? 0));
  const tiendasSubieron = (tiendas ?? [])
    .filter((t) => !t.dejo_de_operar && t.diferencia > 0)
    .sort((a, b) => b.diferencia - a.diferencia)
    .slice(0, TOP_N);
  const tiendasBajaron = (tiendas ?? [])
    .filter((t) => !t.dejo_de_operar && t.diferencia < 0)
    .sort((a, b) => a.diferencia - b.diferencia)
    .slice(0, TOP_N);

  const filaDelivery = filas?.find((f) => f.categoria === "delivery");
  const defaultSubject = week ? `Pago Semana ${week.weekNumber} KFC` : "";
  const defaultBody = week
    ? `Buen día Mariela.\n\nMe podrías apoyar, por favor, con la generación del pago correspondiente a la Semana ${week.weekNumber} de KFC; el monto a considerar es de ${money(
        filaDelivery?.efectivo_depositar
      )}\n\nTe agradezco mucho el apoyo.\nSaludos.`
    : "";

  const semanasDisponibles = Array.from(
    new Set((historico ?? []).map((h) => h.semana_inicio))
  ).sort((a, b) => b.localeCompare(a));

  // Agrupa el histórico por semana: la fila General queda visible y
  // Delivery / Mi Flotilla / Franquicias se muestran solo al desplegar.
  const semanasHistorico: SemanaHistorico[] = useMemo(() => {
    const mapa = new Map<string, HistoricoFila[]>();
    (historico ?? []).forEach((h) => {
      const lista = mapa.get(h.semana_inicio) ?? [];
      lista.push(h);
      mapa.set(h.semana_inicio, lista);
    });
    return Array.from(mapa.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([semana_inicio, lista]) => ({
        semana_inicio,
        general: lista.find((h) => h.categoria === "general"),
        detalle: lista
          .filter((h) => h.categoria !== "general")
          .sort(
            (a, b) => (CATEGORIA_ORDEN[a.categoria] ?? 9) - (CATEGORIA_ORDEN[b.categoria] ?? 9)
          ),
      }));
  }, [historico]);

  const integHistPorSemana = useMemo(() => {
    const m = new Map<string, HistoricoIntegracion[]>();
    histIntegraciones.forEach((h) => {
      const l = m.get(h.semana_inicio) ?? [];
      l.push(h);
      m.set(h.semana_inicio, l);
    });
    return Array.from(m.entries()).sort(([a], [b]) => b.localeCompare(a));
  }, [histIntegraciones]);

  const todasAbiertas =
    semanasHistorico.length > 0 &&
    semanasHistorico.every((s) => semanasAbiertas.has(s.semana_inicio));

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="text-xl font-semibold text-ink-900">Desglose de pagos</h1>
      <p className="mt-1 text-sm text-ink-500">
        Comparativa Ventas vs Operaciones, el desglose semanal, y su histórico.
      </p>

      <div className="mt-6 rounded-xl border border-ink-100 bg-white p-4 shadow-card">
        <label className="text-xs font-medium text-ink-500">
          Elige cualquier día de la semana a revisar
        </label>
        <input
          type="date"
          value={anchorDate}
          onChange={(e) => setAnchorDate(e.target.value)}
          className="mt-1 block rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
        {week && <p className="mt-2 text-sm text-ink-700">{week.fullLabel}</p>}
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {week && !loading && dias && (
        <div className="mt-6 rounded-xl border border-ink-100 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-900">
              Comparativa de órdenes (Ventas vs Operaciones)
            </h2>
            <span className="text-xs text-ink-500">
              Solo completadas/devueltas, sin Mi Flotilla, Franquicias ni Integraciones, solo KFC
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            <p>
              <span className="text-ink-500">Ventas: </span>
              <span className="font-semibold text-ink-900">{int(totalVentas)}</span>
            </p>
            <p>
              <span className="text-ink-500">Operaciones: </span>
              <span className="font-semibold text-ink-900">{int(totalOps)}</span>
            </p>
            {totalIntegraciones > 0 && (
              <p>
                <span className="text-ink-500">Integraciones: </span>
                <span className="font-semibold text-ink-900">{int(totalIntegraciones)}</span>
              </p>
            )}
            <p>
              <span className="text-ink-500">Diferencia: </span>
              <span className={`font-semibold ${hayQueRevisar ? "text-danger" : "text-success"}`}>
                {int(diferenciaTotal)}
              </span>
            </p>
          </div>

          {diferenciaTotal > 0 && (
            <p className={`mt-1 text-xs ${hayQueRevisar ? "text-danger" : "text-ink-500"}`}>
              {hayQueRevisar
                ? "Esta diferencia es mayor a lo normal — vale la pena revisar en qué día está."
                : "Diferencia dentro de lo normal, no hace falta investigar."}
            </p>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-left text-xs text-ink-500">
                  <th className="py-2 pr-4">Día</th>
                  <th className="py-2 pr-4 text-right">Ventas</th>
                  <th className="py-2 pr-4 text-right">Operaciones</th>
                  <th className="py-2 pr-4 text-right">Diferencia</th>
                  {totalIntegraciones > 0 && <th className="py-2 pr-4 text-right">Integraciones</th>}
                </tr>
              </thead>
              <tbody>
                {dias.map((d) => (
                  <tr key={d.dia} className="border-b border-ink-100 last:border-0">
                    <td className="py-2 pr-4 capitalize text-ink-900">{diaLabel(d.dia)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{int(d.en_ventas)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{int(d.en_operaciones)}</td>
                    <td
                      className={`py-2 pr-4 text-right font-medium ${
                        d.diferencia > UMBRAL_DIFERENCIA ? "text-danger" : "text-ink-500"
                      }`}
                    >
                      {int(d.diferencia)}
                    </td>
                    {totalIntegraciones > 0 && (
                      <td className="py-2 pr-4 text-right text-ink-500">{int(d.integraciones ?? 0)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {week && !loading && filas && (
        <div className="mt-6 rounded-xl border border-ink-100 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-900">Desglose de la semana</h2>
            <div className="flex gap-2">
              <button
                onClick={guardarHistorico}
                disabled={guardando}
                className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
              >
                {guardando ? "Guardando…" : "Guardar en histórico"}
              </button>
              <button
                onClick={() => setComposerOpen(true)}
                className="rounded-lg border border-ink-200 px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-ink-50"
              >
                Enviar correo
              </button>
              <button
                onClick={() => setConfirmandoHoja(true)}
                disabled={actualizandoHoja}
                className="rounded-lg border border-ink-200 px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-ink-50 disabled:opacity-50"
              >
                Actualizar hoja de Google
              </button>
            </div>
          </div>
          {guardadoOk && (
            <p className="mt-2 text-xs font-medium text-success">
              ✓ Semana guardada en el histórico.
            </p>
          )}
          {hojaResultado?.ok && (
            <p className="mt-2 text-xs font-medium text-success">
              ✓ Hoja de Google actualizada (Semana {week?.weekNumber}).
            </p>
          )}
          {hojaResultado?.error && (
            <p className="mt-2 text-xs font-medium text-danger">{hojaResultado.error}</p>
          )}

          {confirmandoHoja && week && filaDelivery && (
            <div className="mt-4 rounded-lg border border-brand-500 bg-brand-50 p-4">
              <p className="text-sm font-semibold text-ink-900">
                Vas a escribir en la fila {week.weekNumber + 2} (Semana {week.weekNumber}) de la
                pestaña "Relacion Semanal 2026" los números de <span className="text-brand-700">Delivery</span>{" "}
                (sin Mi Flotilla ni Franquicias):
              </p>
              <table className="mt-3 w-full text-xs">
                <tbody>
                  <tr className="border-b border-brand-100">
                    <td className="py-1 pr-3 text-ink-500">Columna C — Monto Efectivo</td>
                    <td className="py-1 text-right font-medium text-ink-900">
                      {money(filaDelivery.monto_efectivo)}
                    </td>
                  </tr>
                  <tr className="border-b border-brand-100">
                    <td className="py-1 pr-3 text-ink-500">Columna D — # Efectivo</td>
                    <td className="py-1 text-right font-medium text-ink-900">
                      {int(filaDelivery.n_efectivo)}
                    </td>
                  </tr>
                  <tr className="border-b border-brand-100">
                    <td className="py-1 pr-3 text-ink-500">Columna E — # Tarjeta</td>
                    <td className="py-1 text-right font-medium text-ink-900">
                      {int(filaDelivery.n_tarjeta)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-3 text-ink-500">Columna F — Envíos Efectivo</td>
                    <td className="py-1 text-right font-medium text-ink-900">
                      {money(filaDelivery.envios_efectivo)}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-3 text-xs text-ink-500">
                Las demás columnas (Envíos Tarjeta, Total Envío, Efectivo Depositar, etc.) tienen
                fórmulas en tu hoja y se recalculan solas — no las tocamos. Tampoco se toca
                ninguna otra fila, ninguna otra pestaña, ni las columnas de fecha.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  onClick={() => setConfirmandoHoja(false)}
                  className="rounded-lg border border-ink-200 px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-white"
                >
                  Cancelar
                </button>
                <button
                  onClick={actualizarHoja}
                  disabled={actualizandoHoja}
                  className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                >
                  {actualizandoHoja ? "Actualizando…" : "Sí, actualizar la hoja"}
                </button>
              </div>
            </div>
          )}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-left text-xs text-ink-500">
                  <th className="py-2 pr-4">Desglose</th>
                  <th className="py-2 pr-4 text-right">Monto efectivo</th>
                  <th className="py-2 pr-4 text-right"># Efectivo</th>
                  <th className="py-2 pr-4 text-right"># Tarjeta</th>
                  <th className="py-2 pr-4 text-right">Envíos efectivo</th>
                  <th className="py-2 pr-4 text-right">Envíos tarjeta</th>
                  <th className="py-2 pr-4 text-right">Total envío</th>
                  <th className="py-2 pr-4 text-right">Efectivo a depositar</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.categoria} className="border-b border-ink-100 last:border-0">
                    <td className="py-2 pr-4 font-medium text-ink-900">
                      {CATEGORIA_LABEL[f.categoria]}
                    </td>
                    <td className="py-2 pr-4 text-right text-ink-700">{money(f.monto_efectivo)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{int(f.n_efectivo)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{int(f.n_tarjeta)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{money(f.envios_efectivo)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{money(f.envios_tarjeta)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{money(f.total_envio)}</td>
                    <td className="py-2 pr-4 text-right font-semibold text-ink-900">
                      {money(f.efectivo_depositar)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {week && !loading && integracion && integracion.length > 0 && (
        <div className="mt-6 rounded-xl border border-ink-100 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-900">Integraciones de la semana</h2>
            <span className="text-xs text-ink-500">Solo completadas/devueltas, solo KFC</span>
          </div>

          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            <p>
              <span className="text-ink-500">Órdenes: </span>
              <span className="font-semibold text-ink-900">{int(integTotal.n_ordenes)}</span>
            </p>
            <p>
              <span className="text-ink-500">Venta: </span>
              <span className="font-semibold text-ink-900">{money(integTotal.venta)}</span>
            </p>
            <p>
              <span className="text-ink-500">Ticket promedio: </span>
              <span className="font-semibold text-ink-900">
                {money(integTotal.n_ordenes > 0 ? integTotal.venta / integTotal.n_ordenes : 0)}
              </span>
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-left text-xs text-ink-500">
                  <th className="py-2 pr-4">Canal</th>
                  <th className="py-2 pr-4 text-right">Órdenes</th>
                  <th className="py-2 pr-4 text-right">Venta</th>
                  <th className="py-2 pr-4 text-right">Ticket promedio</th>
                  <th className="py-2 pr-4 text-right"># Efectivo</th>
                  <th className="py-2 pr-4 text-right"># Tarjeta</th>
                  <th className="py-2 pr-4 text-right">Monto efectivo</th>
                  <th className="py-2 pr-4 text-right">Monto tarjeta</th>
                </tr>
              </thead>
              <tbody>
                {integPorCanal.map((c) => (
                  <tr key={c.canal} className="border-b border-ink-100">
                    <td className="py-2 pr-4 text-ink-900">{canalLabel(c.canal)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{int(c.n_ordenes)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{money(c.venta)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">
                      {money(c.n_ordenes > 0 ? c.venta / c.n_ordenes : 0)}
                    </td>
                    <td className="py-2 pr-4 text-right text-ink-700">{int(c.n_efectivo)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{int(c.n_tarjeta)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{money(c.monto_efectivo)}</td>
                    <td className="py-2 pr-4 text-right text-ink-700">{money(c.monto_tarjeta)}</td>
                  </tr>
                ))}
                <tr>
                  <td className="py-2 pr-4 font-semibold text-ink-900">Total</td>
                  <td className="py-2 pr-4 text-right font-semibold text-ink-900">{int(integTotal.n_ordenes)}</td>
                  <td className="py-2 pr-4 text-right font-semibold text-ink-900">{money(integTotal.venta)}</td>
                  <td className="py-2 pr-4 text-right font-semibold text-ink-900">
                    {money(integTotal.n_ordenes > 0 ? integTotal.venta / integTotal.n_ordenes : 0)}
                  </td>
                  <td className="py-2 pr-4 text-right font-semibold text-ink-900">{int(integTotal.n_efectivo)}</td>
                  <td className="py-2 pr-4 text-right font-semibold text-ink-900">{int(integTotal.n_tarjeta)}</td>
                  <td className="py-2 pr-4 text-right font-semibold text-ink-900">{money(integTotal.monto_efectivo)}</td>
                  <td className="py-2 pr-4 text-right font-semibold text-ink-900">{money(integTotal.monto_tarjeta)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-left text-xs text-ink-500">
                  <th className="py-2 pr-4">Día</th>
                  <th className="py-2 pr-4 text-right">Órdenes propias</th>
                  <th className="py-2 pr-4 text-right">Integraciones</th>
                  <th className="py-2 pr-4 text-right">% integraciones</th>
                  <th className="py-2 pr-4 text-right">Venta integraciones</th>
                </tr>
              </thead>
              <tbody>
                {(dias ?? []).map((d) => {
                  const i = integPorDia.get(d.dia) ?? { n: 0, venta: 0 };
                  const base = d.en_ventas + i.n;
                  return (
                    <tr key={d.dia} className="border-b border-ink-100 last:border-0">
                      <td className="py-2 pr-4 capitalize text-ink-900">{diaLabel(d.dia)}</td>
                      <td className="py-2 pr-4 text-right text-ink-700">{int(d.en_ventas)}</td>
                      <td className="py-2 pr-4 text-right text-ink-700">{int(i.n)}</td>
                      <td className="py-2 pr-4 text-right text-ink-700">
                        {base > 0 ? `${((100 * i.n) / base).toFixed(1)}%` : "—"}
                      </td>
                      <td className="py-2 pr-4 text-right text-ink-700">{money(i.venta)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {week && !loading && tiendasSinOperacion.length > 0 && (
        <div className="mt-6 rounded-xl border border-danger bg-danger-bg p-5 shadow-card">
          <h2 className="text-sm font-semibold text-danger">
            ⚠ Tiendas sin operación reciente (10+ días)
          </h2>
          <p className="mt-1 text-xs text-ink-700">
            Estas tiendas no tienen ni una sola orden desde hace tiempo — se detectan aunque haya
            pasado más de una semana desde que dejaron de operar, así no se pierden entre
            revisiones.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-danger/30 text-left text-xs text-ink-600">
                  <th className="py-2 pr-4">Tienda</th>
                  <th className="py-2 pr-4">Última orden</th>
                  <th className="py-2 pr-4 text-right">Días sin operar</th>
                </tr>
              </thead>
              <tbody>
                {tiendasSinOperacion.map((t) => (
                  <tr key={t.restaurant} className="border-b border-danger/20 last:border-0">
                    <td className="py-2 pr-4 text-ink-900">{t.restaurant}</td>
                    <td className="py-2 pr-4 text-ink-700">{t.ultima_orden ?? "Nunca"}</td>
                    <td className="py-2 pr-4 text-right font-semibold text-danger">
                      {t.dias_sin_operar ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {week && !loading && tiendas && (
        <div className="mt-6 rounded-xl border border-ink-100 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-ink-900">Comparativo vs. semana anterior</h2>

          <div className="mt-3 flex flex-wrap items-baseline gap-3">
            <span className="text-2xl font-semibold text-ink-900">{money(totalActual)}</span>
            <span className="text-sm text-ink-500">vs {money(totalAnterior)} la semana pasada</span>
            {pctCambioTotal != null && (
              <span
                className={`text-sm font-semibold ${
                  pctCambioTotal >= 0 ? "text-success" : "text-danger"
                }`}
              >
                {pctCambioTotal >= 0 ? "▲" : "▼"} {Math.abs(pctCambioTotal).toFixed(1)}%
              </span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                Tiendas que más subieron
              </h3>
              {tiendasSubieron.length === 0 ? (
                <p className="mt-2 text-xs text-ink-500">Ninguna tienda subió esta semana.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {tiendasSubieron.map((t) => (
                    <li key={t.restaurant} className="flex justify-between text-xs">
                      <span className="truncate pr-2 text-ink-700">{t.restaurant}</span>
                      <span className="flex-shrink-0 font-medium text-success">
                        +{money(t.diferencia)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                Tiendas que más bajaron
              </h3>
              {tiendasBajaron.length === 0 ? (
                <p className="mt-2 text-xs text-ink-500">Ninguna tienda bajó esta semana.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {tiendasBajaron.map((t) => (
                    <li key={t.restaurant} className="flex justify-between text-xs">
                      <span className="truncate pr-2 text-ink-700">{t.restaurant}</span>
                      <span className="flex-shrink-0 font-medium text-danger">
                        {money(t.diferencia)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {tiendasDetenidas.length > 0 && (
            <div className="mt-6 rounded-lg border border-warning bg-warning-bg p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-warning">
                Tiendas que dejaron de operar esta semana
              </h3>
              <p className="mt-1 text-xs text-ink-700">
                Tuvieron ventas la semana pasada y esta semana no registran nada. Agrega una nota
                si ya sabes el motivo (para revisar con KFC).
              </p>
              <div className="mt-3 space-y-2">
                {tiendasDetenidas.map((t) => (
                  <div key={t.restaurant} className="flex flex-col gap-1 sm:flex-row sm:items-center">
                    <span className="text-sm text-ink-900 sm:w-72 sm:flex-shrink-0">
                      {t.restaurant}
                      <span className="ml-2 text-xs text-ink-500">
                        (tenía {money(t.monto_anterior)})
                      </span>
                    </span>
                    <input
                      type="text"
                      defaultValue={notas[t.restaurant] ?? ""}
                      onBlur={(e) => guardarNota(t.restaurant, e.target.value)}
                      placeholder="Nota / motivo (opcional)"
                      className="flex-1 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!week && (
        <p className="mt-6 text-sm text-ink-500">
          Elige un día de la semana que quieras revisar para ver la comparativa y el desglose.
        </p>
      )}

      <div className="mt-6 rounded-xl border border-ink-100 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink-900">Histórico de semanas guardadas</h2>
          <div className="flex items-center gap-2">
            {semanasHistorico.length > 1 && (
              <button
                onClick={() =>
                  setSemanasAbiertas(
                    todasAbiertas
                      ? new Set()
                      : new Set(semanasHistorico.map((s) => s.semana_inicio))
                  )
                }
                className="rounded-lg border border-ink-200 px-2 py-1 text-xs font-medium text-ink-700 hover:bg-ink-50"
              >
                {todasAbiertas ? "Contraer todo" : "Desplegar todo"}
              </button>
            )}
            {semanasDisponibles.length > 0 && (
              <select
                value={filtroSemana}
                onChange={(e) => setFiltroSemana(e.target.value)}
                className="rounded-lg border border-ink-200 bg-white px-2 py-1 text-xs focus:border-brand-500 focus:outline-none"
              >
                <option value="">Todas las semanas</option>
                {semanasDisponibles.map((s) => (
                  <option key={s} value={s}>
                    {getWeekRange(s).fullLabel}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {!historico || historico.length === 0 ? (
          <p className="mt-3 text-xs text-ink-500">
            Todavía no has guardado ninguna semana. Usa el botón "Guardar en histórico" de arriba.
          </p>
        ) : (
          <>
            <p className="mt-1 text-xs text-ink-500">
              Cada semana muestra el General. Haz clic en una semana para ver Delivery, Mi
              Flotilla y Franquicias.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left text-xs text-ink-500">
                    <th className="py-2 pr-4">Semana</th>
                    <th className="py-2 pr-4 text-right">Monto efectivo</th>
                    <th className="py-2 pr-4 text-right"># Efectivo</th>
                    <th className="py-2 pr-4 text-right"># Tarjeta</th>
                    <th className="py-2 pr-4 text-right">Envíos efectivo</th>
                    <th className="py-2 pr-4 text-right">Envíos tarjeta</th>
                    <th className="py-2 pr-4 text-right">Total envío</th>
                    <th className="py-2 pr-4 text-right">Efectivo a depositar</th>
                  </tr>
                </thead>
                <tbody>
                  {semanasHistorico.map((s) => {
                    const abierta = semanasAbiertas.has(s.semana_inicio);
                    const puedeDesplegar = s.detalle.length > 0;
                    return (
                      <Fragment key={s.semana_inicio}>
                        <tr
                          onClick={() => puedeDesplegar && toggleSemana(s.semana_inicio)}
                          className={`border-b border-ink-100 ${
                            puedeDesplegar ? "cursor-pointer hover:bg-ink-50" : ""
                          } ${abierta ? "bg-ink-50" : ""}`}
                        >
                          <td className="py-2.5 pr-4">
                            <button
                              type="button"
                              aria-expanded={abierta}
                              disabled={!puedeDesplegar}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSemana(s.semana_inicio);
                              }}
                              className="flex items-center gap-2 whitespace-nowrap text-left font-medium text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-default"
                            >
                              <span
                                aria-hidden
                                className={`inline-block text-xs text-ink-500 transition-transform duration-150 motion-reduce:transition-none ${
                                  abierta ? "rotate-90" : ""
                                } ${puedeDesplegar ? "" : "invisible"}`}
                              >
                                ▶
                              </span>
                              {getWeekRange(s.semana_inicio).fullLabel}
                            </button>
                          </td>
                          {s.general ? (
                            <CeldasHistorico h={s.general} destacado />
                          ) : (
                            <td colSpan={7} className="py-2 pr-4 text-right text-xs text-ink-500">
                              Sin fila General guardada
                            </td>
                          )}
                        </tr>
                        {abierta &&
                          s.detalle.map((h) => (
                            <tr key={h.id} className="border-b border-ink-100 bg-ink-50/50">
                              <td className="py-2 pl-7 pr-4 text-ink-700">
                                {CATEGORIA_LABEL[h.categoria] ?? h.categoria}
                              </td>
                              <CeldasHistorico h={h} />
                            </tr>
                          ))}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {integHistPorSemana.length > 0 && (
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-ink-900">Histórico de integraciones</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left text-xs text-ink-500">
                    <th className="py-2 pr-4">Semana</th>
                    <th className="py-2 pr-4 text-right">Órdenes</th>
                    <th className="py-2 pr-4 text-right">Venta</th>
                    <th className="py-2 pr-4 text-right"># Efectivo</th>
                    <th className="py-2 pr-4 text-right"># Tarjeta</th>
                    <th className="py-2 pr-4 text-right">Monto efectivo</th>
                    <th className="py-2 pr-4 text-right">Monto tarjeta</th>
                  </tr>
                </thead>
                <tbody>
                  {integHistPorSemana.map(([semana, lista]) => {
                    const t = lista.reduce(
                      (a, c) => ({
                        n_ordenes: a.n_ordenes + Number(c.n_ordenes),
                        venta: a.venta + Number(c.venta),
                        n_efectivo: a.n_efectivo + Number(c.n_efectivo),
                        n_tarjeta: a.n_tarjeta + Number(c.n_tarjeta),
                        monto_efectivo: a.monto_efectivo + Number(c.monto_efectivo),
                        monto_tarjeta: a.monto_tarjeta + Number(c.monto_tarjeta),
                      }),
                      { n_ordenes: 0, venta: 0, n_efectivo: 0, n_tarjeta: 0, monto_efectivo: 0, monto_tarjeta: 0 }
                    );
                    const abierta = integAbiertas.has(semana);
                    const alternar = () =>
                      setIntegAbiertas((prev) => {
                        const n = new Set(prev);
                        if (n.has(semana)) n.delete(semana);
                        else n.add(semana);
                        return n;
                      });
                    return (
                      <Fragment key={semana}>
                        <tr
                          onClick={alternar}
                          className={`cursor-pointer border-b border-ink-100 hover:bg-ink-50 ${
                            abierta ? "bg-ink-50" : ""
                          }`}
                        >
                          <td className="py-2.5 pr-4">
                            <button
                              type="button"
                              aria-expanded={abierta}
                              onClick={(e) => {
                                e.stopPropagation();
                                alternar();
                              }}
                              className="flex items-center gap-2 whitespace-nowrap text-left font-medium text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                            >
                              <span
                                aria-hidden
                                className={`inline-block text-xs text-ink-500 transition-transform duration-150 motion-reduce:transition-none ${
                                  abierta ? "rotate-90" : ""
                                }`}
                              >
                                ▶
                              </span>
                              {getWeekRange(semana).fullLabel}
                            </button>
                          </td>
                          <td className="py-2 pr-4 text-right font-semibold text-ink-900">{int(t.n_ordenes)}</td>
                          <td className="py-2 pr-4 text-right font-semibold text-ink-900">{money(t.venta)}</td>
                          <td className="py-2 pr-4 text-right font-semibold text-ink-900">{int(t.n_efectivo)}</td>
                          <td className="py-2 pr-4 text-right font-semibold text-ink-900">{int(t.n_tarjeta)}</td>
                          <td className="py-2 pr-4 text-right font-semibold text-ink-900">{money(t.monto_efectivo)}</td>
                          <td className="py-2 pr-4 text-right font-semibold text-ink-900">{money(t.monto_tarjeta)}</td>
                        </tr>
                        {abierta &&
                          lista.map((c) => (
                          <tr key={semana + c.canal} className="border-b border-ink-100 bg-ink-50/50">
                            <td className="py-2 pl-7 pr-4 text-ink-700">{canalLabel(c.canal)}</td>
                            <td className="py-2 pr-4 text-right text-ink-700">{int(c.n_ordenes)}</td>
                            <td className="py-2 pr-4 text-right text-ink-700">{money(c.venta)}</td>
                            <td className="py-2 pr-4 text-right text-ink-700">{int(c.n_efectivo)}</td>
                            <td className="py-2 pr-4 text-right text-ink-700">{int(c.n_tarjeta)}</td>
                            <td className="py-2 pr-4 text-right text-ink-700">{money(c.monto_efectivo)}</td>
                            <td className="py-2 pr-4 text-right text-ink-700">{money(c.monto_tarjeta)}</td>
                          </tr>
                        ))}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <EmailComposer
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        defaultTo="mariela.miranda@ambit.la"
        defaultSubject={defaultSubject}
        defaultBody={defaultBody}
      />
    </div>
  );
}
