import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { sesionActual } from "@/lib/auth-server";
import { esRol, esClave } from "@/lib/permisos";
import { olvidarPerfil } from "@/lib/permisos-datos";
import { regionesDisponibles } from "@/lib/regiones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cambia nombre, rol, estado (activo/baja) o contraseña de un usuario. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const yo = await sesionActual();
  if (yo?.rol !== "admin") return NextResponse.json({ error: "Solo el administrador puede editar usuarios." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  const admin = getSupabaseAdmin();
  const esYo = params.id === yo.uid;

  const cambios: Record<string, unknown> = {};
  if (typeof body.nombre === "string") {
    if (!body.nombre.trim()) return NextResponse.json({ error: "El nombre no puede quedar vacío." }, { status: 400 });
    cambios.nombre = body.nombre.trim();
  }
  if (body.rol !== undefined) {
    if (!esRol(body.rol)) return NextResponse.json({ error: "Rol inválido." }, { status: 400 });
    if (esYo && body.rol !== "admin") return NextResponse.json({ error: "No puedes quitarte tu propio rol de administrador." }, { status: 400 });
    cambios.rol = body.rol;
  }
  if (body.permisos !== undefined) {
    // Lista propia de permisos; null = volver a la plantilla del rol.
    if (body.permisos !== null && !Array.isArray(body.permisos)) return NextResponse.json({ error: "Permisos inválidos." }, { status: 400 });
    cambios.permisos = body.permisos === null ? null : (body.permisos as unknown[]).filter(esClave);
  } else if (body.rol !== undefined) {
    cambios.permisos = null; // al cambiar de rol se empieza con la plantilla del rol nuevo
  }
  if (body.alcance !== undefined) {
    const alcance = body.alcance ? String(body.alcance) : null;
    if (alcance && !(await regionesDisponibles()).some((r) => r.valor === alcance)) {
      return NextResponse.json({ error: "Esa región no existe." }, { status: 400 });
    }
    cambios.alcance = alcance;
  }
  if (body.activo !== undefined) {
    if (esYo && body.activo === false) return NextResponse.json({ error: "No puedes darte de baja a ti misma." }, { status: 400 });
    cambios.activo = !!body.activo;
  }

  if (Object.keys(cambios).length > 0) {
    const { error } = await admin.from("perfiles").update(cambios).eq("id", params.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    olvidarPerfil(params.id);
  }

  if (typeof body.password === "string" && body.password !== "") {
    if (body.password.length < 8) return NextResponse.json({ error: "La contraseña debe tener al menos 8 caracteres." }, { status: 400 });
    const { error } = await admin.auth.admin.updateUserById(params.id, { password: body.password });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

/** Elimina a un usuario (cuenta y perfil). El administrador no se puede eliminar. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const yo = await sesionActual();
  if (yo?.rol !== "admin") return NextResponse.json({ error: "Solo el administrador puede eliminar usuarios." }, { status: 403 });
  if (params.id === yo.uid) return NextResponse.json({ error: "No puedes eliminarte a ti misma." }, { status: 400 });
  const admin = getSupabaseAdmin();
  const { data: perfil, error: errLeer } = await admin.from("perfiles").select("rol").eq("id", params.id).maybeSingle();
  if (errLeer) return NextResponse.json({ error: errLeer.message }, { status: 500 });
  if (!perfil) return NextResponse.json({ error: "Ese usuario ya no existe." }, { status: 404 });
  if (perfil.rol === "admin") return NextResponse.json({ error: "No se puede eliminar a un administrador." }, { status: 400 });
  const { error: errPerfil } = await admin.from("perfiles").delete().eq("id", params.id);
  if (errPerfil) return NextResponse.json({ error: errPerfil.message }, { status: 500 });
  const { error: errCuenta } = await admin.auth.admin.deleteUser(params.id);
  olvidarPerfil(params.id);
  if (errCuenta) return NextResponse.json({ error: "Se quitó el acceso, pero no se pudo borrar la cuenta: " + errCuenta.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
