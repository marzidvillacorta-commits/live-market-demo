"use client";

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isDemo = !SUPABASE_URL || !SUPABASE_KEY;
export const supabase = isDemo ? null : createClient(SUPABASE_URL, SUPABASE_KEY);

export const DEMO_EMAIL = "demo@cartaqr.pe";
export const DEMO_PASSWORD = "123456";
const BUCKET = "cartas";

/* ---------- utilidades ---------- */

// Fecha local en formato YYYY-MM-DD (no UTC, para que "hoy" sea el día real del restaurante)
export function todayISO(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function slugify(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

// Reduce la imagen antes de subirla para que la carta cargue rápido en el celular
export async function compressImage(file, maxSize = 1800, quality = 0.82) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/* ---------- modo demo (localStorage) ---------- */

const LS = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
};

const DEMO_RESTAURANT = { id: "demo", slug: "demo", name: "Restaurante Demo" };

function demoRestaurant() {
  return LS.get("cqr_restaurant", DEMO_RESTAURANT);
}
function demoMenus() {
  return LS.get("cqr_menus", []);
}

/* ---------- API ---------- */

export async function getSession() {
  if (isDemo) return LS.get("cqr_session", null);
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function signIn(email, password) {
  if (isDemo) {
    if (email.trim().toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
      throw new Error("Credenciales incorrectas");
    }
    const session = { user: { id: "demo", email: DEMO_EMAIL } };
    LS.set("cqr_session", session);
    return session;
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  return data.session;
}

export async function signUp(email, password) {
  if (isDemo) throw new Error("En modo demo usa la cuenta de prueba.");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${window.location.origin}/admin` },
  });
  if (error) throw new Error(error.message);
  if (!data.session) return null; // requiere confirmar email
  return data.session;
}

export async function signOut() {
  if (isDemo) return localStorage.removeItem("cqr_session");
  await supabase.auth.signOut();
}

export async function getMyRestaurant(userId) {
  if (isDemo) return demoRestaurant();
  const { data, error } = await supabase
    .from("restaurants")
    .select("id, slug, name")
    .eq("owner_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function createRestaurant(userId, name, slug) {
  if (isDemo) {
    const r = { id: "demo", name, slug };
    LS.set("cqr_restaurant", r);
    return r;
  }
  const { data, error } = await supabase
    .from("restaurants")
    .insert({ owner_id: userId, name, slug })
    .select("id, slug, name")
    .single();
  if (error) {
    if (error.code === "23505") throw new Error("Ese enlace ya está en uso, elige otro.");
    throw new Error(error.message);
  }
  return data;
}

export async function renameRestaurant(restaurant, name) {
  if (isDemo) {
    const r = { ...restaurant, name };
    LS.set("cqr_restaurant", r);
    return r;
  }
  const { error } = await supabase.from("restaurants").update({ name }).eq("id", restaurant.id);
  if (error) throw new Error(error.message);
  return { ...restaurant, name };
}

export async function listMenus(restaurantId) {
  if (isDemo) {
    return demoMenus().sort((a, b) => b.menu_date.localeCompare(a.menu_date));
  }
  const { data, error } = await supabase
    .from("menus")
    .select("id, menu_date, note, images, created_at")
    .eq("restaurant_id", restaurantId)
    .order("menu_date", { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return data;
}

// Publica (o reemplaza) la carta de una fecha. El QR no cambia nunca.
export async function publishMenu(restaurantId, { date, note, files }) {
  const blobs = await Promise.all(files.map((f) => compressImage(f)));

  if (isDemo) {
    const images = await Promise.all(blobs.map((b) => blobToDataURL(b)));
    const menus = demoMenus().filter((m) => m.menu_date !== date);
    menus.push({ id: crypto.randomUUID(), menu_date: date, note, images, created_at: new Date().toISOString() });
    try {
      LS.set("cqr_menus", menus);
    } catch {
      throw new Error("El navegador se quedó sin espacio en modo demo. Borra cartas antiguas.");
    }
    return;
  }

  const images = [];
  for (const blob of blobs) {
    const path = `${restaurantId}/${date}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (error) throw new Error(error.message);
    images.push(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
  }

  const { error } = await supabase
    .from("menus")
    .upsert(
      { restaurant_id: restaurantId, menu_date: date, note: note || null, images },
      { onConflict: "restaurant_id,menu_date" }
    );
  if (error) throw new Error(error.message);
}

export async function deleteMenu(restaurantId, menu) {
  if (isDemo) {
    LS.set("cqr_menus", demoMenus().filter((m) => m.id !== menu.id));
    return;
  }
  const marker = `/object/public/${BUCKET}/`;
  const paths = (menu.images || [])
    .map((url) => url.split(marker)[1])
    .filter(Boolean);
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
  const { error } = await supabase.from("menus").delete().eq("id", menu.id);
  if (error) throw new Error(error.message);
}

// Lo que ve el cliente al escanear: la carta de hoy, o la última publicada antes de hoy.
export async function getPublicMenu(slug, today = todayISO()) {
  if (isDemo) {
    const restaurant = demoRestaurant();
    if (restaurant.slug !== slug) return { restaurant: null, menu: null };
    const menu =
      demoMenus()
        .filter((m) => m.menu_date <= today)
        .sort((a, b) => b.menu_date.localeCompare(a.menu_date))[0] || null;
    return { restaurant, menu };
  }
  const { data: restaurant, error } = await supabase
    .from("restaurants")
    .select("id, slug, name")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!restaurant) return { restaurant: null, menu: null };

  const { data: menu } = await supabase
    .from("menus")
    .select("id, menu_date, note, images")
    .eq("restaurant_id", restaurant.id)
    .lte("menu_date", today)
    .order("menu_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  return { restaurant, menu };
}
