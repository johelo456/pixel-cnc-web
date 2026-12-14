import type { Metadata } from "next";
import { Urbanist } from "next/font/google";
import "./globals.css";

const urbanist = Urbanist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-urbanist",
});

export const metadata: Metadata = {
  title: "PIXEL CNC — Catálogo de Corte y Grabado Láser",
  description:
    "Rosas en madera, llaveros grabados, letreros, letras en cartulina y detalles personalizados en corte láser. Pedidos al detal y por mayor con envío a toda Colombia.",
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
