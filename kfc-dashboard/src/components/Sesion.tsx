"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Rol } from "@/lib/permisos";

export interface DatosSesion {
  email: string;
  nombre: string;
  rol: Rol;
  alcance?: string | null;
  permisos: string[];
}

const Ctx = createContext<DatosSesion | null>(null);

export function SesionProvider({ sesion, children }: { sesion: DatosSesion | null; children: ReactNode }) {
  return <Ctx.Provider value={sesion}>{children}</Ctx.Provider>;
}

/** Datos de quien tiene la sesión abierta (null en la pantalla de entrada). */
export function useSesion(): DatosSesion | null {
  return useContext(Ctx);
}

/** ¿Esta persona tiene este permiso? Sin sesión, no. */
export function usePermiso(clave: string): boolean {
  return useContext(Ctx)?.permisos.includes(clave) ?? false;
}
