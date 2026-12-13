import { redirect } from "next/navigation";

export default function HomePage() {
  // Por ahora dirige directo al Panel Admin; aquí irá la tienda/catálogo público con los siguientes recursos
  redirect("/admin");
}
