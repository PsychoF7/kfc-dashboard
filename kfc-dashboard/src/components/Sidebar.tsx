"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import { useSesion } from "@/components/Sesion";
import { useAvisos, fechaCorta } from "@/components/Avisos";
import { ETIQUETA_ROL, paginaPermitida } from "@/lib/permisos";

// Íconos simples (trazo), para que el menú se entienda aun contraído.
function Icono({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const AVAILABLE = [
  { href: "/dashboard", label: "Panel principal", icono: <Icono><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></Icono> },
  { href: "/upload", label: "Cargar datos", icono: <Icono><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></Icono> },
  { href: "/pagos", label: "Desglose de pagos", icono: <Icono><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19" /></Icono> },
  { href: "/facturacion", label: "Facturación mensual", icono: <Icono><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5" /><path d="M9 13h7M9 17h7" /></Icono> },
  { href: "/devoluciones", label: "Devoluciones y cancelaciones", icono: <Icono><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></Icono> },
  { href: "/tiempos", label: "Análisis de tiempos", icono: <Icono><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Icono> },
  { href: "/flotilla", label: "Mi Flotilla", icono: <Icono><circle cx="6" cy="17" r="3" /><circle cx="18" cy="17" r="3" /><path d="M6 17h5l3-8h3" /><path d="M10 6h3" /></Icono> },
  { href: "/franquicias", label: "Franquicias", icono: <Icono><path d="M3 10 4.5 4h15L21 10" /><path d="M4 10v10h16V10" /><path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" /><path d="M10 20v-5h4v5" /></Icono> },
  { href: "/rappi", label: "Rappi", icono: <Icono><path d="M3 9h18l-1.5 10a2 2 0 0 1-2 1.7H6.5a2 2 0 0 1-2-1.7z" /><path d="M8 9V6a4 4 0 0 1 8 0v3" /></Icono> },
  { href: "/altas-bajas", label: "Altas y bajas", icono: <Icono><path d="M3 20V8l9-5 9 5v12" /><path d="M9 20v-6h6v6" /><path d="M12 8v3M10.5 9.5h3" /></Icono> },
  { href: "/credenciales", label: "Credenciales", icono: <Icono><circle cx="8" cy="15" r="4" /><path d="M10.8 12.2 20 3M16 7l3 3M14 9l2 2" /></Icono> },
  { href: "/reembolsos", label: "Reembolsos", icono: <Icono><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /><path d="M12 8v8M9.5 14.2c.5.9 1.4 1.3 2.5 1.3 1.4 0 2.5-.7 2.5-1.8 0-2.3-5-1.2-5-3.5 0-1 1-1.7 2.5-1.7 1 0 1.9.4 2.4 1.2" /></Icono> },
  { href: "/bugs", label: "Bugs", icono: <Icono><path d="M9 9V7a3 3 0 0 1 6 0v2" /><rect x="7" y="9" width="10" height="11" rx="5" /><path d="M12 13v4M3 13h4M17 13h4M4.5 6.5 7.5 9M19.5 6.5 16.5 9M4.5 19.5 7.5 17M19.5 19.5 16.5 17" /></Icono> },
  { href: "/avisos", label: "Avisos", icono: <Icono><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" /><path d="M10 20a2 2 0 0 0 4 0" /></Icono> },
  { href: "/usuarios", label: "Usuarios y permisos", icono: <Icono><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></Icono> },
  { href: "/desarrollos", label: "Solicitudes de desarrollo", icono: <Icono><path d="m8 8-5 4 5 4" /><path d="m16 8 5 4-5 4" /><path d="m14 5-4 14" /></Icono> },
];

// Estas secciones son las fases siguientes del proyecto — se muestran
// para que el roadmap sea transparente, pero aún no están construidas.
const ROADMAP = [
  { label: "Materiales", href: "/materiales" },
];

const LLAVE = "kfc-menu-contraido";
const LLAVE_TEMA = "kfc-tema";

export default function Sidebar() {
  const pathname = usePathname();
  const sesion = useSesion();
  const { pendientes, datosHasta, abrirPanel } = useAvisos();
  const rol = sesion?.rol ?? "consulta";
  const permisos = sesion?.permisos ?? [];
  const visibles = AVAILABLE.filter((i) => paginaPermitida(rol, permisos, i.href));
  const proximos = ROADMAP.filter((i) => paginaPermitida(rol, permisos, i.href));
  const [saliendo, setSaliendo] = useState(false);
  const [contraido, setContraido] = useState(false);
  const [oscuro, setOscuro] = useState(false);

  // Recordar la elección entre visitas (si el navegador no lo permite, no pasa nada)
  useEffect(() => {
    try {
      setContraido(localStorage.getItem(LLAVE) === "1");
    } catch {
      /* sin almacenamiento */
    }
    // El tema ya se aplicó antes de pintar (ver layout.tsx); aquí solo se lee
    setOscuro(document.documentElement.classList.contains("dark"));
  }, []);

  function alternarTema() {
    const nuevo = !oscuro;
    document.documentElement.classList.toggle("dark", nuevo);
    try {
      localStorage.setItem(LLAVE_TEMA, nuevo ? "oscuro" : "claro");
    } catch {
      /* sin almacenamiento */
    }
    setOscuro(nuevo);
  }

  async function salir() {
    setSaliendo(true);
    try {
      await fetch("/api/auth/salir", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  }

  function alternar() {
    setContraido((c) => {
      const nuevo = !c;
      try {
        localStorage.setItem(LLAVE, nuevo ? "1" : "0");
      } catch {
        /* sin almacenamiento */
      }
      return nuevo;
    });
  }

  return (
    <aside
      className={clsx(
        "flex h-screen flex-shrink-0 flex-col border-r border-ink-100 bg-white transition-[width] duration-200",
        contraido ? "w-[76px]" : "w-64"
      )}
    >
      <div className={clsx("flex items-center border-b border-ink-100 py-5", contraido ? "justify-center px-2" : "gap-3 px-5")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Panel Operativo" width={40} height={40} className="h-10 w-10 flex-shrink-0 rounded-xl" />
        {!contraido && (
          <div className="min-w-0">
            <p className="font-display truncate text-sm font-semibold text-ink-900">Panel Operativo</p>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        {!contraido && (
          <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-ink-300">Disponible</p>
        )}
        <ul className="space-y-1">
          {visibles.map((item) => {
            const active = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={contraido ? item.label : undefined}
                  aria-label={item.label}
                  className={clsx(
                    "flex items-center rounded-xl py-2.5 text-sm font-medium transition-colors",
                    contraido ? "justify-center px-0" : "gap-3 px-3",
                    active ? "bg-brand-50 text-brand-700" : "text-ink-700 hover:bg-ink-50 hover:text-ink-900"
                  )}
                >
                  {item.icono}
                  {!contraido && <span className="leading-tight">{item.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>

        {!contraido && proximos.length > 0 && (
          <>
            <p className="mt-6 px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-ink-300">Próximamente</p>
            <ul className="space-y-1">
              {proximos.map(({ label }) => (
                <li key={label}>
                  <span className="flex cursor-not-allowed items-center justify-between rounded-xl px-3 py-2 text-sm text-ink-300">
                    {label}
                    <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-medium text-ink-500">pronto</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </nav>

      <div className="space-y-1 border-t border-ink-100 p-3">
        {sesion && (
          <button
            type="button"
            onClick={abrirPanel}
            title={datosHasta ? `Avisos · Datos al ${fechaCorta(datosHasta)}` : "Avisos"}
            aria-label="Ver avisos"
            className={clsx(
              "relative flex w-full items-center rounded-xl py-2.5 text-sm font-medium text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-900",
              contraido ? "justify-center" : "gap-3 px-3"
            )}
          >
            <Icono>
              <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
              <path d="M10 20a2 2 0 0 0 4 0" />
            </Icono>
            {!contraido && <span>Avisos</span>}
            {pendientes > 0 && (
              <span className={clsx("flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-semibold text-white", contraido ? "absolute right-1 top-1" : "ml-auto")}>
                {pendientes}
              </span>
            )}
          </button>
        )}
        {sesion && datosHasta && !contraido && (
          <p className="px-3 pb-1 text-xs text-ink-500">Datos al {fechaCorta(datosHasta)}</p>
        )}
        <button
          type="button"
          onClick={alternarTema}
          title={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
          aria-label={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
          className={clsx(
            "flex w-full items-center rounded-xl py-2.5 text-sm font-medium text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-900",
            contraido ? "justify-center" : "gap-3 px-3"
          )}
        >
          {oscuro ? (
            <Icono>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </Icono>
          ) : (
            <Icono>
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
            </Icono>
          )}
          {!contraido && <span>{oscuro ? "Modo claro" : "Modo oscuro"}</span>}
        </button>
        {sesion && (
          <div className={clsx("rounded-xl bg-ink-50 py-2.5", contraido ? "px-0 text-center" : "px-3")}>
            {contraido ? (
              <p className="text-xs font-semibold text-ink-700" title={`${sesion.nombre} · ${ETIQUETA_ROL[sesion.rol]}`}>
                {sesion.nombre.slice(0, 1).toUpperCase()}
              </p>
            ) : (
              <>
                <p className="truncate text-sm font-medium text-ink-900">{sesion.nombre}</p>
                <p className="truncate text-xs text-ink-500">{ETIQUETA_ROL[sesion.rol]}</p>
              </>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={salir}
          disabled={saliendo}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className={clsx(
            "flex w-full items-center rounded-xl py-2.5 text-sm font-medium text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-900 disabled:opacity-50",
            contraido ? "justify-center" : "gap-3 px-3"
          )}
        >
          <Icono>
            <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" />
            <path d="m16 8 4 4-4 4" />
            <path d="M20 12H9" />
          </Icono>
          {!contraido && <span>{saliendo ? "Saliendo…" : "Cerrar sesión"}</span>}
        </button>
        <button
          type="button"
          onClick={alternar}
          title={contraido ? "Expandir menú" : "Contraer menú"}
          aria-label={contraido ? "Expandir menú" : "Contraer menú"}
          className={clsx(
            "flex w-full items-center rounded-xl py-2.5 text-sm font-medium text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-900",
            contraido ? "justify-center" : "gap-3 px-3"
          )}
        >
          <svg viewBox="0 0 24 24" className={clsx("h-5 w-5 flex-shrink-0 transition-transform", contraido && "rotate-180")} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m11 17-5-5 5-5" />
            <path d="m18 17-5-5 5-5" />
          </svg>
          {!contraido && <span>Contraer menú</span>}
        </button>
      </div>
    </aside>
  );
}
