import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { withRetryResult } from "@/lib/supabase/retry";
import { sesionActual } from "@/lib/auth-server";
import { acotar, alcanceDe } from "@/lib/alcance";
import { construirReporteResumen, type Reporte } from "@/lib/reporte-excel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const lista = (sp: URLSearchParams, k: string) => {
  const v = sp.getAll(k).filter(Boolean);
  return v.length ? v : null;
};
const fechaOk = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const limpio = (s: string) => s.replace(/[^\w\-]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");

/** Reporte resumen (Excel) de una o varias tiendas en un periodo. Respeta la región del usuario. */
export async function GET(req: Request) {
  try {
    const sp = new URL(req.url).searchParams;
    const alcance = await alcanceDe(await sesionActual());
    const restaurantes = acotar(lista(sp, "restaurant"), alcance?.nombres ?? null);
    const params = {
      p_date_from: fechaOk(sp.get("date_from")),
      p_date_to: fechaOk(sp.get("date_to")),
      p_ciudad: lista(sp, "ciudad"),
      p_zona: lista(sp, "zona"),
      p_restaurant: restaurantes,
    };
    const { data, error } = await withRetryResult(() => getSupabaseAdmin().rpc("get_reporte_resumen", params));
    if (error) throw new Error(error.message);
    const d = data as Reporte;
    if (!d?.total || !d.total.ordenes) {
      return NextResponse.json({ error: "No hay órdenes con esos filtros." }, { status: 404 });
    }
    const n = Number(d.total.tiendas);
    const unica = n === 1 ? d.tiendas[0]?.k : null;
    const nombre = unica ? String(unica) : `${n} tiendas`;
    const buffer = await construirReporteResumen(d, nombre);
    const archivo = `Resumen_${limpio(nombre)}_${d.periodo.desde}_a_${d.periodo.hasta}.xlsx`;
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${archivo}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Error en /api/reporte/excel:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error desconocido" }, { status: 500 });
  }
}
