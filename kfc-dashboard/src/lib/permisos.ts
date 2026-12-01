// Quién puede ver y hacer qué. Funciona igual en el navegador, el servidor y el
// middleware (no usa nada que solo exista en un lado).
//
// Cada usuario tiene un ROL (plantilla) y, opcionalmente, una lista propia de
// permisos que el administrador arma en "Usuarios y permisos". Sin lista propia
// se usa la plantilla de su rol. El administrador siempre puede todo.

export type Rol = "admin" | "editor" | "consulta";

export const ROLES: Rol[] = ["admin", "editor", "consulta"];

export const ETIQUETA_ROL: Record<Rol, string> = {
  admin: "Administrador",
  editor: "Editor",
  consulta: "Consulta (KFC)",
};

export function esRol(v: unknown): v is Rol {
  return v === "admin" || v === "editor" || v === "consulta";
}

// ---------------------------------------------------------------------
// Catálogo: secciones y opciones. Para agregar una sección o una opción nueva,
// se agrega aquí (y su regla más abajo); la pantalla de permisos la muestra sola.
// ---------------------------------------------------------------------
export interface OpcionPermiso {
  clave: string;
  etiqueta: string;
}
export interface SeccionPermiso {
  id: string;
  etiqueta: string;
  href?: string; // pantalla que abre "ver"
  opciones: OpcionPermiso[]; // la primera es "ver" cuando hay pantalla
}

export const CATALOGO: SeccionPermiso[] = [
  {
    id: "dashboard",
    etiqueta: "Panel principal",
    href: "/dashboard",
    opciones: [
      { clave: "ver:dashboard", etiqueta: "Ver la sección" },
      { clave: "excel:dashboard", etiqueta: "Descargar reporte Excel" },
    ],
  },
  {
    id: "upload",
    etiqueta: "Cargar datos",
    href: "/upload",
    opciones: [
      { clave: "ver:upload", etiqueta: "Ver la sección" },
      { clave: "subir:ops", etiqueta: "Subir operaciones" },
      { clave: "subir:ventas", etiqueta: "Subir ventas" },
      { clave: "subir:tiempos", etiqueta: "Subir tiempos" },
      { clave: "subir:rappi", etiqueta: "Subir reporte de Rappi" },
      { clave: "subir:reembolsos", etiqueta: "Subir reembolsos" },
    ],
  },
  {
    id: "pagos",
    etiqueta: "Desglose de pagos",
    href: "/pagos",
    opciones: [
      { clave: "ver:pagos", etiqueta: "Ver la sección" },
      { clave: "editar:pagos", etiqueta: "Guardar histórico y notas" },
      { clave: "pagos:correo", etiqueta: "Enviar correos" },
    ],
  },
  {
    id: "facturacion",
    etiqueta: "Facturación mensual",
    href: "/facturacion",
    opciones: [
      { clave: "ver:facturacion", etiqueta: "Ver la sección" },
      { clave: "editar:facturacion", etiqueta: "Ajustes, cerrar mes y sincronizar altas" },
      { clave: "excel:facturacion", etiqueta: "Descargar Excel" },
      { clave: "facturacion:enviar", etiqueta: "Enviar facturas por correo" },
    ],
  },
  {
    id: "devoluciones",
    etiqueta: "Devoluciones y cancelaciones",
    href: "/devoluciones",
    opciones: [
      { clave: "ver:devoluciones", etiqueta: "Ver la sección (panorama)" },
      { clave: "devoluciones:reporte", etiqueta: "Reporte semanal" },
      { clave: "editar:devoluciones", etiqueta: "Notas, clima e incidencias" },
      { clave: "excel:devoluciones", etiqueta: "Descargar Excel" },
    ],
  },
  {
    id: "tiempos",
    etiqueta: "Análisis de tiempos",
    href: "/tiempos",
    opciones: [
      { clave: "ver:tiempos", etiqueta: "Ver la sección" },
      { clave: "editar:tiempos", etiqueta: "Editar zonas rojas" },
      { clave: "excel:tiempos", etiqueta: "Descargar Excel" },
    ],
  },
  { id: "flotilla", etiqueta: "Mi Flotilla", href: "/flotilla", opciones: [{ clave: "ver:flotilla", etiqueta: "Ver la sección" }] },
  { id: "franquicias", etiqueta: "Franquicias", href: "/franquicias", opciones: [{ clave: "ver:franquicias", etiqueta: "Ver la sección" }] },
  {
    id: "rappi",
    etiqueta: "Rappi",
    href: "/rappi",
    opciones: [
      { clave: "ver:rappi", etiqueta: "Ver la sección" },
      { clave: "editar:rappi", etiqueta: "Editar y guardar" },
      { clave: "excel:rappi", etiqueta: "Descargar Excel" },
    ],
  },
  {
    id: "altas-bajas",
    etiqueta: "Altas y bajas",
    href: "/altas-bajas",
    opciones: [
      { clave: "ver:altas-bajas", etiqueta: "Ver la sección" },
      { clave: "editar:altas-bajas", etiqueta: "Editar e importar" },
    ],
  },
  {
    id: "credenciales",
    etiqueta: "Credenciales",
    href: "/credenciales",
    opciones: [
      { clave: "ver:credenciales", etiqueta: "Ver la sección (con búsqueda)" },
      { clave: "credenciales:listado", etiqueta: "Ver el listado completo sin buscar" },
      { clave: "editar:credenciales", etiqueta: "Editar e importar" },
    ],
  },
  {
    id: "reembolsos",
    etiqueta: "Reembolsos",
    href: "/reembolsos",
    opciones: [
      { clave: "ver:reembolsos", etiqueta: "Ver la sección" },
      { clave: "excel:reembolsos", etiqueta: "Descargar Excel" },
    ],
  },
  {
    id: "bugs",
    etiqueta: "Bugs",
    href: "/bugs",
    opciones: [
      { clave: "ver:bugs", etiqueta: "Ver la sección" },
      { clave: "editar:bugs", etiqueta: "Crear, editar y comentar" },
    ],
  },
  {
    id: "avisos",
    etiqueta: "Avisos",
    href: "/avisos",
    opciones: [
      { clave: "ver:avisos", etiqueta: "Ver la sección" },
      { clave: "avisos:gestionar", etiqueta: "Crear, editar y quitar avisos" },
    ],
  },
  {
    id: "desarrollos",
    etiqueta: "Solicitudes de desarrollo",
    href: "/desarrollos",
    opciones: [
      { clave: "ver:desarrollos", etiqueta: "Ver la sección" },
      { clave: "editar:desarrollos", etiqueta: "Crear, editar y comentar" },
    ],
  },
  {
    id: "general",
    etiqueta: "General",
    opciones: [{ clave: "ver_proveedor", etiqueta: "Ver el proveedor de reparto" }],
  },
];

export const TODAS_LAS_CLAVES: string[] = CATALOGO.flatMap((s) => s.opciones.map((o) => o.clave));
const CLAVES = new Set(TODAS_LAS_CLAVES);

export function esClave(v: unknown): v is string {
  return typeof v === "string" && CLAVES.has(v);
}

/** Plantillas: lo que recibe cada rol si el administrador no le arma una lista propia. */
export const PLANTILLAS: Record<Rol, string[]> = {
  admin: TODAS_LAS_CLAVES,
  // Editor: todo lo del administrador, menos gestionar avisos (y administrar usuarios, que no es un permiso).
  editor: TODAS_LAS_CLAVES.filter((c) => c !== "avisos:gestionar"),
  // Consulta (KFC): solo ver y buscar, sin proveedor; únicamente el reporte del Panel principal se descarga.
  consulta: [
    "ver:dashboard",
    "excel:dashboard",
    "ver:devoluciones",
    "ver:tiempos",
    "ver:flotilla",
    "ver:reembolsos",
    "ver:altas-bajas",
    "ver:credenciales",
    "ver:avisos",
  ],
};

/**
 * Permisos reales de un usuario: el administrador tiene todos; los demás, su lista
 * propia (si la tiene) o la plantilla de su rol. Se ignora cualquier clave que no exista.
 */
export function permisosEfectivos(rol: Rol, guardados: readonly string[] | null | undefined): string[] {
  if (rol === "admin") return TODAS_LAS_CLAVES;
  const base = Array.isArray(guardados) ? guardados : PLANTILLAS[rol];
  return base.filter(esClave);
}

// ---------------------------------------------------------------------
// Pantallas
// ---------------------------------------------------------------------
const PAGINAS: { ruta: string; clave: string }[] = CATALOGO.flatMap((s) =>
  s.href ? [{ ruta: s.href, clave: s.opciones[0].clave }] : []
);

function empieza(ruta: string, base: string) {
  return ruta === base || ruta.startsWith(base + "/");
}

/** ¿Puede abrir esta página? */
export function paginaPermitida(rol: Rol, permisos: readonly string[], ruta: string): boolean {
  if (rol === "admin") return true;
  if (empieza(ruta, "/usuarios")) return false;
  if (empieza(ruta, "/materiales")) return true; // próximamente: la ve quien tenga cuenta
  if (empieza(ruta, "/sin-acceso")) return true; // aviso para quien aún no tiene secciones
  const p = PAGINAS.find((x) => empieza(ruta, x.ruta));
  return p ? permisos.includes(p.clave) : false;
}

/** Primera pantalla a la que puede entrar (para mandarlo al iniciar sesión). */
export function inicioPara(rol: Rol, permisos: readonly string[]): string {
  if (paginaPermitida(rol, permisos, INICIO)) return INICIO;
  const p = PAGINAS.find((x) => permisos.includes(x.clave));
  return p ? p.ruta : "/sin-acceso";
}

// ---------------------------------------------------------------------
// Datos (API). Cada ruta pide un permiso para leer (GET) y otro para cambiar
// algo (POST, PATCH, PUT, DELETE). La regla más específica gana.
// ---------------------------------------------------------------------
type Req = string | string[] | "libre" | "admin"; // varias claves = basta con una

interface Regla {
  ruta: string;
  leer?: Req;
  escribir?: Req;
}

export const REGLAS_API: Regla[] = [
  { ruta: "/api/auth", leer: "libre", escribir: "libre" },
  { ruta: "/api/usuarios", leer: "admin", escribir: "admin" },
  { ruta: "/api/mantenimiento", leer: "admin", escribir: "admin" },
  { ruta: "/api/avisos", leer: "libre", escribir: "avisos:gestionar" },
  { ruta: "/api/filters", leer: "libre" },
  { ruta: "/api/kpis", leer: "ver:dashboard" },
  { ruta: "/api/reporte/excel", leer: "excel:dashboard" },
  { ruta: "/api/upload", escribir: "ver:upload" }, // el tipo de archivo se revisa dentro
  { ruta: "/api/reembolsos", leer: "ver:reembolsos" },
  { ruta: "/api/reembolsos/excel", leer: "excel:reembolsos" },
  { ruta: "/api/reembolsos/lote", escribir: "subir:reembolsos" },
  { ruta: "/api/devoluciones", leer: "ver:devoluciones", escribir: "editar:devoluciones" },
  { ruta: "/api/devoluciones/excel", leer: "excel:devoluciones" },
  { ruta: "/api/devoluciones/reporte", leer: "devoluciones:reporte", escribir: "devoluciones:reporte" },
  { ruta: "/api/tiempos", leer: "ver:tiempos", escribir: "editar:tiempos" },
  { ruta: "/api/tiempos/excel", leer: "excel:tiempos" },
  { ruta: "/api/flotilla", leer: "ver:flotilla" },
  { ruta: "/api/franquicias", leer: "ver:franquicias" },
  { ruta: "/api/rappi", leer: "ver:rappi", escribir: "editar:rappi" },
  { ruta: "/api/rappi/turbo/excel", leer: "excel:rappi" },
  { ruta: "/api/altas-bajas", leer: "ver:altas-bajas", escribir: "editar:altas-bajas" },
  { ruta: "/api/credenciales", leer: "ver:credenciales", escribir: "editar:credenciales" },
  { ruta: "/api/credenciales/codigos", leer: "admin", escribir: "admin" },
  { ruta: "/api/credenciales/master", leer: "admin", escribir: "admin" },
  { ruta: "/api/credenciales/master/revelar", leer: "ver:credenciales", escribir: "ver:credenciales" },
  { ruta: "/api/pagos", leer: "ver:pagos", escribir: "editar:pagos" },
  { ruta: "/api/pagos/enviar-correo", escribir: "pagos:correo" },
  { ruta: "/api/facturacion", leer: "ver:facturacion", escribir: "editar:facturacion" },
  { ruta: "/api/facturacion/excel", leer: "excel:facturacion" },
  { ruta: "/api/facturacion/franquicias/excel", leer: "excel:facturacion" },
  { ruta: "/api/facturacion/franquicias/enviar", escribir: "facturacion:enviar" },
  { ruta: "/api/reportes", leer: ["ver:bugs", "ver:desarrollos"], escribir: ["editar:bugs", "editar:desarrollos"] },
];

function reglaDe(ruta: string): Regla | null {
  let mejor: Regla | null = null;
  for (const r of REGLAS_API) {
    if (empieza(ruta, r.ruta) && (!mejor || r.ruta.length > mejor.ruta.length)) mejor = r;
  }
  return mejor;
}

function cumple(req: Req | undefined, rol: Rol, permisos: readonly string[]): boolean {
  if (req === undefined) return false; // sin regla para ese método: solo el administrador
  if (req === "libre") return true;
  if (req === "admin") return rol === "admin";
  const claves = Array.isArray(req) ? req : [req];
  return claves.some((c) => permisos.includes(c));
}

/** ¿Puede llamar a esta ruta de datos con este método? */
export function apiPermitida(rol: Rol, permisos: readonly string[], ruta: string, metodo: string): boolean {
  if (rol === "admin") return true;
  const regla = reglaDe(ruta);
  if (!regla) return false;
  const lectura = metodo === "GET" || metodo === "HEAD";
  return cumple(lectura ? regla.leer : regla.escribir, rol, permisos);
}

/** Página a la que mandar a cada rol al entrar. */
export const INICIO = "/dashboard";
