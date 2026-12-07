import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { withRetryResult } from "@/lib/supabase/retry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const weekStart = searchParams.get("week_start");
  const weekEnd = searchParams.get("week_end");

  if (!weekStart || !weekEnd) {
    return NextResponse.json(
      { error: "Faltan week_start y week_end." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await withRetryResult(() =>
    supabase.rpc("get_integraciones_semana", {
      p_week_start: weekStart,
      p_week_end: weekEnd,
    })
  );

  if (error) {
    console.error("Error en /api/pagos/integraciones:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { filas: data },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
