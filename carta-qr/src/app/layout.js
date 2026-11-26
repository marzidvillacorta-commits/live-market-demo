import "./globals.css";

export const metadata = {
  title: "Carta QR",
  description: "Un solo QR por mesa. La carta cambia cada día.",
  appleWebApp: { capable: true, title: "Carta QR", statusBarStyle: "default" },
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#faf7f2" };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
