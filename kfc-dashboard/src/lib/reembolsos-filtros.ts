import { acotar } from "@/lib/alcance";

// Lee los filtros de la dirección (?desde=&hasta=&proveedor=&motivo=&estatus=&tienda=) y los
// convierte a los parámetros de las funciones de Supabase.
const lista = (sp: URLSearchParams, k: string) => {
  const v = sp.getAll(k).filter(Boolean);
  return v.length ? v : null;
};

export function filtrosDe(req: Request, codigosPermitidos: string[] | null = null, verProveedor = true) {
  const sp = new URL(req.url).searchParams;
  return {
    p_desde: sp.get("desde") || null,
    p_hasta: sp.get("hasta") || null,
    p_proveedor: verProveedor ? lista(sp, "proveedor") : null,
    p_motivo: lista(sp, "motivo"),
    p_estatus: lista(sp, "estatus"),
    p_tiendas: acotar(lista(sp, "tienda"), codigosPermitidos),
  };
}

export function buscarDe(req: Request): string | null {
  return (new URL(req.url).searchParams.get("buscar") ?? "").trim().slice(0, 80) || null;
}
