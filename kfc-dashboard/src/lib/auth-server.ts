import { cookies } from "next/headers";
import { COOKIE, leerSesion, type Sesion } from "@/lib/sesion";
import { perfilVivo } from "@/lib/permisos-datos";
import { permisosEfectivos } from "@/lib/permisos";

/**
 * Sesión de quien hace la petición (solo en servidor: layout, rutas de la API).
 * El rol y la región se toman del perfil actual, no de lo que quedó en la cookie al entrar;
 * si la persona ya no existe o está dada de baja, no hay sesión.
 */
export async function sesionActual(): Promise<Sesion | null> {
  try {
    const s = await leerSesion(cookies().get(COOKIE)?.value);
    if (!s) return null;
    const r = await perfilVivo(s.uid);
    if (r.estado === "no_existe") return null;
    if (r.estado === "ok") {
      if (!r.perfil.activo) return null;
      return { ...s, rol: r.perfil.rol, alcance: r.perfil.alcance };
    }
    return s;
  } catch {
    return null;
  }
}

/** Permisos de esa sesión (el administrador tiene todos). */
export async function permisosDe(s: Sesion | null | undefined): Promise<string[]> {
  if (!s) return [];
  const r = await perfilVivo(s.uid);
  return permisosEfectivos(s.rol, r.estado === "ok" ? r.perfil.permisos : null);
}

/** ¿Quien hace la petición tiene este permiso? */
export async function puede(clave: string): Promise<boolean> {
  const s = await sesionActual();
  return !!s && (await permisosDe(s)).includes(clave);
}
