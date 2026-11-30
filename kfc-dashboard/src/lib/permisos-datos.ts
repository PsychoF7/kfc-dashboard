// Perfil "en vivo" de cada usuario (rol, si está activo, permisos y región). Solo usa fetch,
// para funcionar también en el middleware (edge). Se guarda en memoria unos segundos para no
// consultar la base en cada petición; así un cambio de permisos, una baja o una eliminación se
// nota en unos segundos, sin que la persona tenga que volver a iniciar sesión.
import { esRol, type Rol } from "@/lib/permisos";

export interface PerfilVivo {
  rol: Rol;
  activo: boolean;
  permisos: string[] | null; // null = usa la plantilla de su rol
  alcance: string | null;
}
export type ResultadoPerfil = { estado: "ok"; perfil: PerfilVivo } | { estado: "no_existe" } | { estado: "error" };

const VIGENCIA_MS = 10_000;
const memo = new Map<string, { en: number; valor: ResultadoPerfil }>();

/** Olvida lo guardado de un usuario (o de todos). Se llama justo después de cambiarlo. */
export function olvidarPerfil(uid?: string) {
  if (uid) memo.delete(uid);
  else memo.clear();
}

export async function perfilVivo(uid: string): Promise<ResultadoPerfil> {
  const hit = memo.get(uid);
  if (hit && Date.now() - hit.en < VIGENCIA_MS) return hit.valor;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !llave || !/^[0-9a-f-]{36}$/i.test(uid)) return { estado: "error" };
  let valor: ResultadoPerfil = { estado: "error" };
  try {
    const r = await fetch(`${url}/rest/v1/perfiles?id=eq.${uid}&select=rol,activo,permisos,alcance`, {
      headers: { apikey: llave, Authorization: `Bearer ${llave}` },
      cache: "no-store",
    });
    if (r.ok) {
      const filas = (await r.json()) as { rol?: unknown; activo?: unknown; permisos?: unknown; alcance?: unknown }[];
      const f = filas?.[0];
      if (!f) valor = { estado: "no_existe" };
      else if (esRol(f.rol)) {
        valor = {
          estado: "ok",
          perfil: {
            rol: f.rol,
            activo: f.activo === true,
            permisos: Array.isArray(f.permisos) ? f.permisos.map((x) => String(x)) : null,
            alcance: f.rol === "consulta" && f.alcance ? String(f.alcance) : null,
          },
        };
      }
    }
  } catch {
    // Si no se puede consultar, se usa lo que dice la sesión (nunca se abre más de lo normal).
  }
  if (valor.estado !== "error") memo.set(uid, { en: Date.now(), valor });
  return valor;
}
