import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-widest text-orange-700">Carta QR</p>
      <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">
        Un solo QR en cada mesa.
        <br />
        La carta cambia cada día.
      </h1>
      <p className="mt-5 max-w-xl text-lg text-stone-600">
        Imprime tu QR una vez. Cada mañana sube la foto de la carta del día desde el panel y tus
        clientes la verán al escanear. Sin reimprimir nada.
      </p>
      <ol className="mt-8 grid gap-3 text-stone-700 sm:grid-cols-3">
        {[
          ["1", "Descarga e imprime tu QR"],
          ["2", "Sube la carta del día"],
          ["3", "El cliente escanea y la ve"],
        ].map(([n, t]) => (
          <li key={n} className="rounded-2xl border border-stone-200 bg-white p-4">
            <span className="text-2xl font-bold text-orange-700">{n}</span>
            <p className="mt-1 font-medium">{t}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/admin" className="rounded-full bg-stone-900 px-6 py-3 font-semibold text-white hover:bg-stone-700">
          Entrar al panel
        </Link>
        <Link href="/m/demo" className="rounded-full border border-stone-300 px-6 py-3 font-semibold hover:bg-white">
          Ver carta demo
        </Link>
      </div>
    </main>
  );
}
