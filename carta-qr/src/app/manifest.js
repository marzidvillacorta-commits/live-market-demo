export default function manifest() {
  return {
    name: "Carta QR",
    short_name: "Carta QR",
    description: "Sube la carta del día; el QR de las mesas no cambia.",
    start_url: "/admin",
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#faf7f2",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
