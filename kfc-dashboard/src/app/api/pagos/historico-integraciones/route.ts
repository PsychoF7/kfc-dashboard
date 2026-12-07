import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { withRetryResult } from "@/lib/supabase/retry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lista las integraciones guardadas. Si se manda week_start, filtra a esa semana.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const weekStart = searchParams.get("week_start");
  const supabase = getSupabaseAdmin();

  let query = supabase
    .from("pagos_historico_integraciones")
    .select("*")
    .order("semana_inicio", { ascending: false })
    .order("n_ordenes", { ascending: false });

  if (weekStart) query = query.eq("semana_inicio", weekStart);

  const { data, error } = await withRetryResult(() => query);

  if (error) {
    console.error("Error en GET /api/pagos/historico-integraciones:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { filas: data },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

// Guarda (reemplaza) las integraciones de una semana, una fila por canal.
export async function POST(req: Request) {
  const supabase = getSupabaseAdmin();

  try {
    const body = await req.json();
    const { week_start, week_end, filas } = body as {
      week_start: string;
      week_end: string;
      filas: Array<{
        canal: string;
        n_ordenes: number;
        venta: number;
        n_efectivo: number;
        n_tarjeta: number;
        monto_efectivo: number;
        monto_tarjeta: number;
      }>;
    };

    if (!week_start || !week_end || !Array.isArray(filas)) {
      return NextResponse.json(
        { error: "Faltan week_start, week_end o las filas de integraciones." },
        { status: 400 }
      );
    }

    // Se borra lo anterior de esa semana para que quede igual a lo que se ve en pantalla.
    const del = await withRetryResult(() =>
      supabase.from("pagos_historico_integraciones").delete().eq("semana_inicio", week_start)
    );
    if (del.error) throw del.error;

    if (filas.length > 0) {
      const rows = filas.map((f) => ({
        semana_inicio: week_start,
        semana_fin: week_end,
        canal: f.canal,
        n_ordenes: f.n_ordenes,
        venta: f.venta,
        n_efectivo: f.n_efectivo,
        n_tarjeta: f.n_tarjeta,
        monto_efectivo: f.monto_efectivo,
        monto_tarjeta: f.monto_tarjeta,
        updated_at: new Date().toISOString(),
      }));
      const ins = await withRetryResult(() =>
        supabase.from("pagos_historico_integraciones").insert(rows)
      );
      if (ins.error) throw ins.error;
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    console.error("Error en POST /api/pagos/historico-integraciones:", err);
    const message = err instanceof Error ? err.message : (err as { message?: string })?.message ?? "Error desconocido";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
