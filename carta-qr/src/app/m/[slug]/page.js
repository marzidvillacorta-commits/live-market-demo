"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { formatDate, getPublicMenu, todayISO } from "@/lib/carta";

export default function PublicMenu() {
  const { slug } = useParams();
  const [state, setState] = useState({ loading: true });
  const [zoom, setZoom] = useState(null);

  useEffect(() => {
    getPublicMenu(slug)
      .then((r) => setState({ loading: false, ...r }))
      .catch((e) => setState({ loading: false, error: e.message }));
  }, [slug]);

  if (state.loading) {
    return <Center><div className="h-10 w-10 animate-spin rounded-full border-4 border-stone-300 border-t-orange-700" /></Center>;
  }
  if (state.error) return <Center><p>No se pudo cargar la carta. Intenta de nuevo.</p></Center>;
  if (!state.restaurant) return <Center><p>Restaurante no encontrado.</p></Center>;

  const { restaurant, menu } = state;
  const isToday = menu?.menu_date === todayISO();

  return (
    <main className="mx-auto min-h-screen max-w-2xl pb-10">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-[var(--bg)]/95 px-5 py-4 text-center backdrop-blur">
        <h1 className="text-xl font-bold">{restaurant.name}</h1>
        {menu && (
          <p className="text-sm text-stone-600">
            {isToday ? "Carta de hoy · " : "Última carta publicada · "}
            {formatDate(menu.menu_date)}
          </p>
        )}
      </header>

      {!menu ? (
        <p className="px-6 py-20 text-center text-stone-600">La carta de hoy aún no está publicada. Pregunta a tu mesero 🙂</p>
      ) : (
        <>
          {menu.note && <p className="mx-4 mt-4 rounded-xl bg-orange-50 px-4 py-3 text-center text-orange-900">{menu.note}</p>}
          <div className="mt-4 flex flex-col gap-4 px-3">
            {menu.images.map((src, i) => (
              <button key={i} onClick={() => setZoom(src)} className="block overflow-hidden rounded-xl bg-white shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Carta página ${i + 1}`} className="w-full" loading={i ? "lazy" : "eager"} />
              </button>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-stone-500">Toca la imagen para ampliarla</p>
        </>
      )}

      {zoom && (
        <div className="fixed inset-0 z-50 overflow-auto bg-black" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="Carta ampliada" className="min-w-[160%] max-w-none sm:min-w-0 sm:max-w-full sm:mx-auto" />
          <button className="fixed right-4 top-4 rounded-full bg-white/90 px-4 py-2 font-semibold">Cerrar</button>
        </div>
      )}
    </main>
  );
}

function Center({ children }) {
  return <main className="flex min-h-screen items-center justify-center px-6 text-center text-stone-700">{children}</main>;
}
