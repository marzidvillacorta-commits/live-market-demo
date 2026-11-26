"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  DEMO_EMAIL, DEMO_PASSWORD, isDemo,
  createRestaurant, deleteMenu, formatDate, getMyRestaurant, getSession,
  listMenus, publishMenu, renameRestaurant, signIn, signOut, signUp, slugify, todayISO,
} from "@/lib/carta";

export default function AdminPage() {
  const [session, setSession] = useState(undefined);
  const [restaurant, setRestaurant] = useState(undefined);

  useEffect(() => {
    getSession().then((s) => setSession(s || null));
  }, []);

  useEffect(() => {
    if (!session) return;
    getMyRestaurant(session.user.id).then((r) => setRestaurant(r || null));
  }, [session]);

  if (session === undefined) return <Shell><p className="text-stone-500">Cargando…</p></Shell>;
  if (!session) return <Shell><Login onSession={setSession} /></Shell>;
  if (restaurant === undefined) return <Shell><p className="text-stone-500">Cargando…</p></Shell>;

  const logout = async () => {
    await signOut();
    setSession(null);
    setRestaurant(undefined);
  };

  if (!restaurant) {
    return (
      <Shell onLogout={logout}>
        <CreateRestaurant userId={session.user.id} onCreated={setRestaurant} />
      </Shell>
    );
  }
  return (
    <Shell onLogout={logout} title={restaurant.name}>
      <Dashboard restaurant={restaurant} onRename={setRestaurant} />
    </Shell>
  );
}

function Shell({ children, onLogout, title = "Carta QR" }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-orange-700">Panel</p>
            <h1 className="truncate text-lg font-bold">{title}</h1>
          </div>
          {onLogout && (
            <button onClick={onLogout} className="shrink-0 rounded-full border border-stone-300 px-4 py-2 text-sm font-medium hover:bg-stone-50">
              Salir
            </button>
          )}
        </div>
      </header>
      {isDemo && (
        <p className="bg-amber-100 px-5 py-2 text-center text-sm text-amber-900">
          Modo demo: los datos se guardan solo en este navegador. Configura Supabase para usarlo en producción.
        </p>
      )}
      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-5 sm:py-8">{children}</main>
    </div>
  );
}

const input = "w-full rounded-xl border border-stone-300 bg-white px-4 py-3 outline-none focus:border-orange-700";
const btn = "rounded-xl bg-stone-900 px-5 py-3 font-semibold text-white hover:bg-stone-700 disabled:opacity-50";

function Login({ onSession }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState(isDemo ? DEMO_EMAIL : "");
  const [password, setPassword] = useState(isDemo ? DEMO_PASSWORD : "");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const s = mode === "login" ? await signIn(email, password) : await signUp(email, password);
      if (s) onSession(s);
      else setMsg("Revisa tu correo para confirmar la cuenta y luego inicia sesión.");
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
      <h2 className="text-xl font-bold">{mode === "login" ? "Iniciar sesión" : "Crear cuenta"}</h2>
      <input className={input} type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input className={input} type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
      {msg && <p className="text-sm text-red-700">{msg}</p>}
      <button className={`${btn} w-full`} disabled={busy}>{busy ? "…" : mode === "login" ? "Entrar" : "Crear cuenta"}</button>
      {!isDemo && (
        <button type="button" onClick={() => setMode(mode === "login" ? "signup" : "login")} className="w-full text-sm text-stone-600 underline">
          {mode === "login" ? "¿No tienes cuenta? Regístrate" : "Ya tengo cuenta"}
        </button>
      )}
      {isDemo && <p className="text-center text-xs text-stone-500">Demo: {DEMO_EMAIL} / {DEMO_PASSWORD}</p>}
    </form>
  );
}

function CreateRestaurant({ userId, onCreated }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [msg, setMsg] = useState("");
  const finalSlug = touched ? slug : slugify(name);

  const submit = async (e) => {
    e.preventDefault();
    setMsg("");
    try {
      onCreated(await createRestaurant(userId, name.trim(), finalSlug));
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
      <h2 className="text-xl font-bold">Registra tu restaurante</h2>
      <input className={input} placeholder="Nombre del restaurante" value={name} onChange={(e) => setName(e.target.value)} required />
      <label className="block text-sm text-stone-600">
        Enlace de tu carta (va dentro del QR, no se puede cambiar después)
        <div className="mt-1 flex items-center rounded-xl border border-stone-300 bg-white pl-4">
          <span className="text-stone-400">/m/</span>
          <input
            className="w-full rounded-r-xl px-1 py-3 outline-none"
            value={finalSlug}
            onChange={(e) => { setTouched(true); setSlug(slugify(e.target.value)); }}
            required
            minLength={3}
          />
        </div>
      </label>
      {msg && <p className="text-sm text-red-700">{msg}</p>}
      <button className={`${btn} w-full`}>Crear y generar mi QR</button>
    </form>
  );
}

function Dashboard({ restaurant, onRename }) {
  const [menus, setMenus] = useState([]);
  const refresh = useCallback(() => listMenus(restaurant.id).then(setMenus), [restaurant.id]);
  useEffect(() => { refresh(); }, [refresh]);

  const today = todayISO();
  const active = menus.find((m) => m.menu_date <= today);

  return (
    <div className="grid gap-5 sm:gap-6 lg:grid-cols-[340px_1fr]">
      <div className="order-2 lg:order-1">
        <QrCard restaurant={restaurant} onRename={onRename} />
      </div>
      <div className="order-1 space-y-5 sm:space-y-6 lg:order-2">
        <UploadCard restaurantId={restaurant.id} onDone={refresh} menus={menus} />
        <History menus={menus} activeId={active?.id} today={today} onDelete={async (m) => {
          if (!confirm(`¿Eliminar la carta del ${formatDate(m.menu_date)}?`)) return;
          await deleteMenu(restaurant.id, m);
          refresh();
        }} />
      </div>
    </div>
  );
}

function QrCard({ restaurant, onRename }) {
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState("");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(restaurant.name);

  useEffect(() => {
    const u = `${window.location.origin}/m/${restaurant.slug}`;
    setUrl(u);
    QRCode.toDataURL(u, { width: 1024, margin: 2, errorCorrectionLevel: "M" }).then(setQr);
  }, [restaurant.slug]);

  const print = () => {
    const w = window.open("", "_blank");
    const card = `<div class="c"><h2>${escapeHtml(restaurant.name)}</h2><img src="${qr}"/><p>Escanea para ver<br/><b>la carta del día</b></p></div>`;
    w.document.write(`<!doctype html><html><head><title>QR ${escapeHtml(restaurant.name)}</title><style>
      body{font-family:system-ui,sans-serif;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:10mm;padding:10mm}
      .c{border:1px dashed #999;border-radius:6mm;padding:8mm;text-align:center;break-inside:avoid}
      h2{margin:0 0 4mm;font-size:20pt} img{width:60mm;height:60mm} p{font-size:14pt;margin:4mm 0 0}
    </style></head><body>${card.repeat(4)}<script>onload=()=>print()<\/script></body></html>`);
    w.document.close();
  };

  const saveName = async () => {
    onRename(await renameRestaurant(restaurant, name.trim() || restaurant.name));
    setEditing(false);
  };

  return (
    <section className="h-fit rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:sticky lg:top-6">
      <h2 className="font-bold">Tu QR (único y permanente)</h2>
      <p className="mt-1 text-sm text-stone-600">Imprímelo una sola vez. Al subir una carta nueva, el mismo QR mostrará el contenido nuevo.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {qr && <img src={qr} alt="Código QR de la carta" className="mx-auto mt-4 w-56" />}
      <p className="mt-2 break-all text-center text-xs text-stone-500">{url}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <a href={qr} download={`qr-${restaurant.slug}.png`} className="rounded-xl bg-stone-900 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-stone-700">Descargar PNG</a>
        <button onClick={print} className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm font-semibold hover:bg-stone-50">Imprimir</button>
        <a href={`/m/${restaurant.slug}`} target="_blank" className="col-span-2 rounded-xl border border-stone-300 px-3 py-2.5 text-center text-sm font-semibold hover:bg-stone-50">Ver como cliente ↗</a>
      </div>
      <div className="mt-5 border-t border-stone-100 pt-4 text-sm">
        {editing ? (
          <div className="flex gap-2">
            <input className="w-full rounded-lg border border-stone-300 px-3 py-2" value={name} onChange={(e) => setName(e.target.value)} />
            <button onClick={saveName} className="rounded-lg bg-stone-900 px-3 text-white">OK</button>
          </div>
        ) : (
          <button onClick={() => setEditing(true)} className="text-stone-600 underline">Cambiar nombre del restaurante</button>
        )}
      </div>
    </section>
  );
}

function UploadCard({ restaurantId, onDone, menus }) {
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [inputKey, setInputKey] = useState(0);
  const exists = menus.some((m) => m.menu_date === date);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach(URL.revokeObjectURL);
  }, [files]);

  const submit = async (e) => {
    e.preventDefault();
    if (!files.length) return setMsg({ err: true, text: "Selecciona al menos una imagen." });
    setBusy(true);
    setMsg(null);
    try {
      await publishMenu(restaurantId, { date, note: note.trim(), files });
      setFiles([]);
      setNote("");
      setInputKey((k) => k + 1);
      setMsg({ text: `Carta del ${formatDate(date)} publicada ✔` });
      onDone();
    } catch (err) {
      setMsg({ err: true, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
      <h2 className="font-bold">Subir carta</h2>
      <p className="mt-1 text-sm text-stone-600">Sube la foto de la carta. Puedes programar cartas para días futuros.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Fecha
          <input type="date" className={`${input} mt-1`} value={date} onChange={(e) => setDate(e.target.value)} required />
          {exists && <span className="mt-1 block text-xs text-amber-700">Ya hay una carta para ese día: se reemplazará.</span>}
        </label>
        <label className="text-sm font-medium">
          Nota (opcional)
          <input className={`${input} mt-1`} placeholder="Ej: Hoy ceviche de la casa" value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} />
        </label>
      </div>
      <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-300 px-4 py-8 text-center hover:border-orange-700">
        <span className="font-semibold">Toca para elegir o tomar foto</span>
        <span className="text-sm text-stone-500">Puedes elegir varias imágenes (páginas)</span>
        <input key={inputKey} type="file" accept="image/*" multiple className="hidden" onChange={(e) => setFiles([...e.target.files])} />
      </label>
      {previews.length > 0 && (
        <div className="mt-4 flex gap-3 overflow-x-auto">
          {previews.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p} src={p} alt={`Vista previa ${i + 1}`} className="h-32 rounded-lg border border-stone-200 object-cover" />
          ))}
        </div>
      )}
      {msg && <p className={`mt-3 text-sm ${msg.err ? "text-red-700" : "text-green-700"}`}>{msg.text}</p>}
      <button className={`${btn} mt-4 w-full py-4 text-lg sm:w-auto sm:py-3 sm:text-base`} disabled={busy}>{busy ? "Publicando…" : "Publicar carta"}</button>
    </form>
  );
}

function History({ menus, activeId, today, onDelete }) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
      <h2 className="font-bold">Cartas publicadas</h2>
      {!menus.length && <p className="mt-2 text-sm text-stone-500">Aún no has subido ninguna carta.</p>}
      <ul className="mt-4 divide-y divide-stone-100">
        {menus.map((m) => (
          <li key={m.id} className="flex items-center gap-4 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.images[0]} alt="" className="h-16 w-12 rounded-md border border-stone-200 object-cover" />
            <div className="min-w-0 flex-1">
              <p className="font-medium first-letter:uppercase">{formatDate(m.menu_date)}</p>
              <p className="truncate text-sm text-stone-500">{m.images.length} imagen(es){m.note ? ` · ${m.note}` : ""}</p>
              {m.id === activeId && <Badge className="mt-1 bg-green-100 text-green-800">En el QR ahora</Badge>}
              {m.menu_date > today && <Badge className="mt-1 bg-blue-100 text-blue-800">Programada</Badge>}
            </div>
            <button onClick={() => onDelete(m)} className="shrink-0 px-2 py-2 text-sm text-red-700 hover:underline">Eliminar</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Badge({ children, className }) {
  return <span className={`inline-block w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>{children}</span>;
}

function escapeHtml(s) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
