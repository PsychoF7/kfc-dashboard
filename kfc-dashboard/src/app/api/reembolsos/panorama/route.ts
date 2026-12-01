import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { withRetryResult } from "@/lib/supabase/retry";
import { conCache } from "@/lib/cache";
import { filtrosDe } from "@/lib/reembolsos-filtros";
import { sesionActual, puede } from "@/lib/auth-server";
import { alcanceDe } from "@/lib/alcance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const alcance = await alcanceDe(await sesionActual());
  const verProveedor = await puede("ver_proveedor");
  const params = filtrosDe(req, alcance?.codigos ?? null, verProveedor);
  const supabase = getSupabaseAdmin();
  try {
    const data = await conCache("reembolsos-panorama", params, async () => {
      const { data, error } = await withRetryResult(() => supabase.rpc("get_reembolsos_panorama", params));
      if (error) throw new Error(error.message);
      return data ?? {};
    });
    const salida = !verProveedor && data && typeof data === "object" ? { ...(data as Record<string, unknown>), por_proveedor: [] } : data;
    return NextResponse.json(salida, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (err) {
    console.error("Error en /api/reembolsos/panorama:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error desconocido" }, { status: 500 });
  }
}
