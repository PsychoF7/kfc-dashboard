import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { withRetryResult } from "@/lib/supabase/retry";
import { conCache } from "@/lib/cache";
import { sesionActual, puede } from "@/lib/auth-server";
import { acotar, alcanceDe } from "@/lib/alcance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function param(searchParams: URLSearchParams, key: string): string | null {
  const v = searchParams.get(key);
  return v && v !== "" ? v : null;
}

function arrayParam(searchParams: URLSearchParams, key: string): string[] | null {
  const values = searchParams.getAll(key).filter(Boolean);
  return values.length > 0 ? values : null;
}

/** Panorama de devoluciones y cancelaciones con la data de operaciones y
 * los mismos filtros del panel principal (sin fechas = toda la data). */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const orden_planeada = param(searchParams, "orden_planeada");
  const alcance = await alcanceDe(await sesionActual());

  const params = {
    p_date_from: param(searchParams, "date_from"),
    p_date_to: param(searchParams, "date_to"),
    p_ciudad: arrayParam(searchParams, "ciudad"),
    p_restaurant: acotar(arrayParam(searchParams, "restaurant"), alcance?.nombres ?? null),
    p_zona: arrayParam(searchParams, "zona"),
    p_estatus: arrayParam(searchParams, "estatus"),
    p_repartido_por: (await puede("ver_proveedor")) ? arrayParam(searchParams, "repartido_por") : null,
    p_orden_planeada: orden_planeada === null ? null : orden_planeada === "true",
    p_price_min: param(searchParams, "price_min"),
    p_price_max: param(searchParams, "price_max"),
    p_incluir_returning: searchParams.get("returning") !== "0",
    p_incluir_rechazadas: searchParams.get("rechazadas") !== "0",
  };

  const supabase = getSupabaseAdmin();
  try {
    const data = await conCache("dev-panorama", params, async () => {
      // Completa la ubicación de tiendas nuevas (una sola vez por carga de data)
      await supabase.rpc("completar_tienda_ubicacion").then(
        () => undefined,
        () => undefined
      );
      const { data, error } = await withRetryResult(() => supabase.rpc("get_dev_panorama_ops", params));
      if (error) throw new Error(error.message);
      return data ?? {};
    });
    // KFC (consulta) no recibe el desglose por repartidor, ni escondido en la respuesta.
    const sesion = await sesionActual();
    const salida =
      !(await puede("ver_proveedor")) && data && typeof data === "object"
        ? { ...(data as Record<string, unknown>), repartidores: [] }
        : data;
    return NextResponse.json(salida, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (err) {
    console.error("Error en /api/devoluciones/panorama:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error desconocido" }, { status: 500 });
  }
}
