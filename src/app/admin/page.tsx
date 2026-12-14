import type { Metadata } from "next";
import CorbelDashboard from "@/components/ui/corbel-sales-dashboard";

export const metadata: Metadata = {
  title: "PIXEL CNC — Panel de Administración",
  description: "Gestión privada de pedidos, catálogo, clientes y etiquetas de envío PIXEL CNC.",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <div className="min-h-screen w-full">
      <CorbelDashboard
        storeName="PIXEL CNC"
        ownerName="Josué Molina"
        palette="mono"
        theme="light"
      />
    </div>
  );
}
