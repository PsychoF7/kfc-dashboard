"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import clsx from "clsx";
import { useSesion } from "@/components/Sesion";
import { CATALOGO, ETIQUETA_ROL, PLANTILLAS, ROLES, permisosEfectivos, type Rol } from "@/lib/permisos";

interface Usuario {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  alcance: string | null;
  permisos: string[] | null;
  created_at: string;
  ultimo_acceso: string | null;
}

interface Region {
  valor: string;
  etiqueta: string;
}

const campo =
  "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";

function fecha(iso: string | null) {
  if (!iso) return "Nunca";
  return new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Casillas de permisos de un usuario, por sección. */
function EditorPermisos({
  usuario,
  onGuardar,
  onPlantilla,
  onCerrar,
}: {
  usuario: Usuario;
  onGuardar: (claves: string[]) => Promise<boolean>;
  onPlantilla: () => Promise<boolean>;
  onCerrar: () => void;
}) {
  const [sel, setSel] = useState<Set<string>>(() => new Set(permisosEfectivos(usuario.rol, usuario.permisos)));
  const [guardando, setGuardando] = useState(false);

  function alternar(seccionId: string, clave: string) {
    const sec = CATALOGO.find((x) => x.id === seccionId)!;
    const ver = sec.href ? sec.opciones[0].clave : null;
    const n = new Set(sel);
    if (n.has(clave)) {
      n.delete(clave);
      if (clave === ver) sec.opciones.forEach((o) => n.delete(o.clave)); // sin ver la sección, no hay nada más
    } else {
      n.add(clave);
      if (ver) n.add(ver); // para usar una opción hay que ver la sección
    }
    setSel(n);
  }

  async function guardar() {
    setGuardando(true);
    if (await onGuardar(Array.from(sel))) onCerrar();
    setGuardando(false);
  }

  return (
    <div className="bg-ink-50/50 px-4 py-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {CATALOGO.map((sec) => (
          <div key={sec.id} className="rounded-lg border border-ink-100 bg-white p-3">
            <p className="text-xs font-semibold text-ink-900">{sec.etiqueta}</p>
            <div className="mt-2 space-y-1.5">
              {sec.opciones.map((o) => (
                <label key={o.clave} className="flex cursor-pointer items-start gap-2 text-xs text-ink-700">
                  <input type="checkbox" className="mt-0.5" checked={sel.has(o.clave)} onChange={() => alternar(sec.id, o.clave)} />
                  <span>{o.etiqueta}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button disabled={guardando} onClick={guardar} className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50">
          {guardando ? "Guardando…" : "Guardar permisos"}
        </button>
        <button
          disabled={guardando}
          onClick={async () => {
            setGuardando(true);
            if (await onPlantilla()) onCerrar();
            setGuardando(false);
          }}
          className="rounded-lg border border-ink-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-50"
        >
          Usar la plantilla de {ETIQUETA_ROL[usuario.rol]}
        </button>
        <button onClick={onCerrar} className="text-sm text-ink-500 hover:underline">Cancelar</button>
      </div>
    </div>
  );
}

export default function UsuariosPage() {
  const yo = useSesion();
  const [lista, setLista] = useState<Usuario[]>([]);
  const [regiones, setRegiones] = useState<Region[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState({ nombre: "", email: "", password: "", rol: "consulta" as Rol, alcance: "" });
  const [creando, setCreando] = useState(false);
  const [claveDe, setClaveDe] = useState<string | null>(null);
  const [claveNueva, setClaveNueva] = useState("");
  const [permDe, setPermDe] = useState<string | null>(null);
  const [borrarDe, setBorrarDe] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await fetch("/api/usuarios", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d?.error ?? "No se pudo cargar.");
      setLista(d.usuarios);
      setRegiones(d.regiones ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function cambiar(id: string, datos: Record<string, unknown>, ok: string) {
    setError(null);
    setAviso(null);
    const res = await fetch(`/api/usuarios/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    const d = await res.json().catch(() => null);
    if (!res.ok) {
      setError(d?.error ?? "No se pudo guardar.");
      return false;
    }
    setAviso(ok);
    await cargar();
    return true;
  }

  async function eliminar(u: Usuario) {
    setError(null);
    setAviso(null);
    const res = await fetch(`/api/usuarios/${u.id}`, { method: "DELETE" });
    const d = await res.json().catch(() => null);
    setBorrarDe(null);
    if (!res.ok) {
      setError(d?.error ?? "No se pudo eliminar.");
      return;
    }
    setAviso(`${u.nombre} fue eliminado.`);
    await cargar();
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setCreando(true);
    setError(null);
    setAviso(null);
    try {
      const res = await fetch("/api/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevo),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) throw new Error(d?.error ?? "No se pudo crear.");
      setAviso(`Usuario creado: ${nuevo.email}. Pásale su contraseña por un medio seguro.`);
      setNuevo({ nombre: "", email: "", password: "", rol: "consulta", alcance: "" });
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear.");
    } finally {
      setCreando(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-xl font-semibold text-ink-900">Usuarios y permisos</h1>
      <p className="mt-1 text-sm text-ink-500">Quién puede entrar al panel y qué ve.</p>

      {error && <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {aviso && <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{aviso}</div>}

      <div className="mt-6 rounded-xl border border-ink-100 bg-white p-5 shadow-card">
        <h2 className="text-sm font-semibold text-ink-900">Agregar usuario</h2>
        <form onSubmit={crear} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input className={campo} placeholder="Nombre" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} required />
          <input className={campo} type="email" placeholder="Correo" value={nuevo.email} onChange={(e) => setNuevo({ ...nuevo, email: e.target.value })} required />
          <input className={campo} type="text" placeholder="Contraseña (mín. 8)" value={nuevo.password} onChange={(e) => setNuevo({ ...nuevo, password: e.target.value })} required minLength={8} autoComplete="off" />
          <select className={campo} value={nuevo.rol} onChange={(e) => setNuevo({ ...nuevo, rol: e.target.value as Rol })}>
            {ROLES.map((r) => (
              <option key={r} value={r}>{ETIQUETA_ROL[r]}</option>
            ))}
          </select>
          <select className={campo} value={nuevo.alcance} disabled={nuevo.rol !== "consulta"} onChange={(e) => setNuevo({ ...nuevo, alcance: e.target.value })} aria-label="Región">
            <option value="">Todo el país</option>
            {regiones.map((r) => (
              <option key={r.valor} value={r.valor}>{r.etiqueta}</option>
            ))}
          </select>
          <button type="submit" disabled={creando} className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50">
            {creando ? "Creando…" : "Crear usuario"}
          </button>
        </form>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-ink-100 bg-white shadow-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink-100 text-left text-xs text-ink-500">
              <th className="px-4 py-3 font-medium">Usuario</th>
              <th className="px-4 py-3 font-medium">Rol y permisos</th>
              <th className="px-4 py-3 font-medium">Región</th>
              <th className="px-4 py-3 font-medium">Último acceso</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 text-right font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-500">Cargando…</td></tr>
            )}
            {!cargando && lista.map((u) => {
              const soyYo = u.id === (yo ? lista.find((x) => x.email === yo.email)?.id : undefined);
              return (
                <Fragment key={u.id}>
                <tr className="border-b border-ink-100 last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink-900">{u.nombre}{soyYo && <span className="ml-2 text-xs text-ink-500">(tú)</span>}</p>
                    <p className="text-xs text-ink-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      className={clsx(campo, "w-auto")}
                      value={u.rol}
                      disabled={soyYo}
                      onChange={(e) => cambiar(u.id, { rol: e.target.value }, `Rol de ${u.nombre} actualizado.`)}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>{ETIQUETA_ROL[r]}</option>
                      ))}
                    </select>
                    {u.rol !== "admin" && u.permisos && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-600">Personalizado</span>}
                  </td>
                  <td className="px-4 py-3">
                    {u.rol === "consulta" ? (
                      <select
                        className={clsx(campo, "w-auto")}
                        value={u.alcance ?? ""}
                        onChange={(e) => cambiar(u.id, { alcance: e.target.value }, `Región de ${u.nombre} actualizada.`)}
                        aria-label="Región"
                      >
                        <option value="">Todo el país</option>
                        {regiones.map((r) => (
                          <option key={r.valor} value={r.valor}>{r.etiqueta}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs text-ink-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-500">{fecha(u.ultimo_acceso)}</td>
                  <td className="px-4 py-3">
                    <span className={clsx("rounded-full px-2 py-0.5 text-xs font-medium", u.activo ? "bg-emerald-50 text-emerald-700" : "bg-ink-100 text-ink-500")}>
                      {u.activo ? "Activo" : "Baja"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {claveDe === u.id ? (
                      <span className="inline-flex items-center gap-2">
                        <input className={clsx(campo, "w-44")} placeholder="Nueva contraseña" value={claveNueva} onChange={(e) => setClaveNueva(e.target.value)} autoComplete="off" />
                        <button
                          className="text-xs font-semibold text-brand-600 hover:underline"
                          onClick={async () => {
                            if (await cambiar(u.id, { password: claveNueva }, `Contraseña de ${u.nombre} cambiada.`)) {
                              setClaveDe(null);
                              setClaveNueva("");
                            }
                          }}
                        >
                          Guardar
                        </button>
                        <button className="text-xs text-ink-500 hover:underline" onClick={() => { setClaveDe(null); setClaveNueva(""); }}>Cancelar</button>
                      </span>
                    ) : (
                      <span className="inline-flex gap-4 text-xs font-medium">
                        {u.rol !== "admin" && (
                          <button className="text-brand-600 hover:underline" onClick={() => setPermDe(permDe === u.id ? null : u.id)}>Permisos</button>
                        )}
                        <button className="text-brand-600 hover:underline" onClick={() => { setClaveDe(u.id); setClaveNueva(""); }}>Cambiar contraseña</button>
                        {!soyYo && (
                          <button
                            className={u.activo ? "text-danger hover:underline" : "text-brand-600 hover:underline"}
                            onClick={() => cambiar(u.id, { activo: !u.activo }, u.activo ? `${u.nombre} ya no tiene acceso.` : `${u.nombre} volvió a tener acceso.`)}
                          >
                            {u.activo ? "Dar de baja" : "Reactivar"}
                          </button>
                        )}
                        {!soyYo && u.rol !== "admin" && (
                          borrarDe === u.id ? (
                            <span className="inline-flex items-center gap-2">
                              <span className="text-ink-700">¿Eliminar?</span>
                              <button className="text-danger hover:underline" onClick={() => eliminar(u)}>Sí</button>
                              <button className="text-ink-500 hover:underline" onClick={() => setBorrarDe(null)}>No</button>
                            </span>
                          ) : (
                            <button className="text-danger hover:underline" onClick={() => setBorrarDe(u.id)}>Eliminar</button>
                          )
                        )}
                      </span>
                    )}
                  </td>
                </tr>
                {permDe === u.id && u.rol !== "admin" && (
                  <tr className="border-b border-ink-100">
                    <td colSpan={6} className="p-0">
                      <EditorPermisos
                        key={u.id + (u.permisos ? u.permisos.join(",") : "plantilla") + u.rol}
                        usuario={u}
                        onGuardar={(claves) => cambiar(u.id, { permisos: claves }, `Permisos de ${u.nombre} guardados.`)}
                        onPlantilla={() => cambiar(u.id, { permisos: null }, `${u.nombre} usa la plantilla de ${ETIQUETA_ROL[u.rol]}.`)}
                        onCerrar={() => setPermDe(null)}
                      />
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
