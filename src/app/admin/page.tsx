import CorbelDashboard from "@/components/ui/corbel-sales-dashboard";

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
