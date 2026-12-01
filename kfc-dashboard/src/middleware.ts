import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, leerSesion } from "@/lib/sesion";
import { apiPermitida, paginaPermitida, permisosEfectivos, inicioPara, INICIO } from "@/lib/permisos";
import { perfilVivo } from "@/lib/permisos-datos";
import { estadoMantenimiento } from "@/lib/mantenimiento";

// Guardia de toda la app: sin sesión válida no se entra, y cada rol solo llega
// a lo que le toca (tanto a las pantallas como a los datos de la API).
// Con el modo mantenimiento activo, solo el administrador sigue entrando.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const esApi = pathname.startsWith("/api/");

  // Rutas públicas: la pantalla de entrada, el inicio/cierre de sesión y el estado de mantenimiento.
  if (
    pathname === "/login" ||
    pathname === "/api/auth/login" ||
    pathname === "/api/auth/salir" ||
    pathname === "/api/auth/estado"
  ) {
    return NextResponse.next();
  }

  let sesion = null;
  try {
    sesion = await leerSesion(req.cookies.get(COOKIE)?.value);
  } catch {
    sesion = null;
  }

  if (!sesion) {
    if (esApi) return NextResponse.json({ error: "Tu sesión terminó. Vuelve a iniciar sesión." }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/" && pathname !== INICIO) url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // Perfil en vivo: si la persona ya no existe o está dada de baja, se acabó su sesión;
  // si le cambiaron el rol o los permisos, aplica de inmediato.
  let rol = sesion.rol;
  let permisos = permisosEfectivos(rol, null);
  const vivo = await perfilVivo(sesion.uid);
  if (vivo.estado === "no_existe" || (vivo.estado === "ok" && !vivo.perfil.activo)) {
    if (esApi) return NextResponse.json({ error: "Tu sesión terminó. Vuelve a iniciar sesión." }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const res = NextResponse.redirect(url);
    res.cookies.delete(COOKIE);
    return res;
  }
  if (vivo.estado === "ok") {
    rol = vivo.perfil.rol;
    permisos = permisosEfectivos(rol, vivo.perfil.permisos);
  }

  // Mantenimiento: todo se detiene para quien no sea administrador.
  if (rol !== "admin") {
    const m = await estadoMantenimiento();
    if (m.activo) {
      if (esApi) {
        return NextResponse.json({ error: m.mensaje, mantenimiento: true }, { status: 503 });
      }
      if (pathname !== "/mantenimiento") return NextResponse.redirect(new URL("/mantenimiento", req.url));
      return NextResponse.next();
    }
  }

  if (esApi) {
    if (!apiPermitida(rol, permisos, pathname, req.method)) {
      return NextResponse.json({ error: "No tienes permiso para esta acción." }, { status: 403 });
    }
    return NextResponse.next();
  }

  const inicio = inicioPara(rol, permisos);
  if (pathname === "/") return NextResponse.redirect(new URL(inicio, req.url));
  if (!paginaPermitida(rol, permisos, pathname)) {
    return NextResponse.redirect(new URL(inicio, req.url));
  }
  return NextResponse.next();
}

export const config = {
  // Todo menos archivos internos de Next y estáticos.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|gif|webp|ico|css|js|map|woff2?)$).*)"],
};
