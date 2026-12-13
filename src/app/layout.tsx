import type { Metadata } from "next";
import { Urbanist } from "next/font/google";
import "./globals.css";

const urbanist = Urbanist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-urbanist",
});

export const metadata: Metadata = {
  title: "PIXEL CNC — Panel de Administración y Pedidos",
  description:
    "Gestión de órdenes, pedidos, análisis de producción, clientes y etiquetas de envío para el taller PIXEL CNC.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={urbanist.variable} suppressHydrationWarning>
      <body className="antialiased">{children}</body>
    </html>
  );
}
