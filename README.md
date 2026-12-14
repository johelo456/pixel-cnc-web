# PIXEL CNC — Tienda Catálogo tipo Temu & Panel Administrativo

Aplicación web móvil-first construida con **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4** y **shadcn (`/src/components/ui`)** para el taller de corte y grabado láser **PIXEL CNC** (Colombia · precios en COP).

## 1. Tienda Pública para Clientes (`/`) — Estilo Temu (0 fricción, móvil-first)
- **Cabecera fija con búsqueda instantánea** y barra horizontal deslizable de categorías conectada en vivo al panel admin.
- **3 formatos de tarjeta configurables desde el Admin** (todos en `src/components/ui/`):
  - **Carrusel Promociones Naranja (`item-card.tsx`):** tarjetas promocionales interactivas con selector `+ / -` directo al pedido.
  - **Productos Estrella (`product-card-1.tsx`):** fichas horizontales detalladas con lista de especificaciones, sello de taller y oferta/cotización.
  - **Cuadrícula infinita tipo Temu (`shadcn-studio-product-list-01.tsx`):** 2 columnas en celular (`3–4` en escritorio) con carga progresiva al scrollear, favoritos, badge de *Foto real*, precios mayoristas y botón rápido de carrito.
- **Ficha de producto optimizada para celular:** alternador **Foto presentación / Foto real sin editar**, calculadora automática de precio mayorista (`6+` / `12+`), explicación de cómo se cotizan productos a medida y **vista previa en vivo de grabado láser en madera**.
- **Carrito y confirmación sin pasarela de pago obligatoria:** botón animado con camioneta de entrega **[depot-order-button.tsx](file:///e:/Josue/proyecto%20sp32/src/components/ui/depot-order-button.tsx)** (personalizado con marca `PIXEL`), registro instantáneo del pedido en el panel admin y comprobante con botón de 1 toque para WhatsApp.

## 2. Panel Administrativo (`/admin`) — Estilo Corbel
- **Acceso protegido con Supabase Authentication** (correo y contraseña reales; los datos de clientes y pedidos están protegidos con **Row Level Security** y nunca son accesibles al público).
- **Resumen:** métricas reales de pedidos en COP, ritmo del taller, facturación mensual, mapa de horarios de entrada de pedidos, participación por categoría y exportación CSV.
- **Pedidos:** gestión de estados (`Pendiente → En corte → Listo → Enviado → Entregado`), confirmación de pagos, eliminación con confirmación, pedidos manuales con autocompletado de clientes, alertas en tiempo real (**Supabase Realtime**) y **generador de etiquetas de envío (`10×15 cm` / A6)**.
- **Productos y Categorías:** CRUD completo con subida de fotos optimizadas a **Supabase Storage**, múltiples tamaños/variantes con foto propia, creación de categorías, modo de precio/cotización (`Precio fijo`, `Detal + Mayorista`, `Por cotización`) y selector de **formato y ubicación en la tienda**.
- **Clientes y Ajustes:** directorio privado de clientes, remitente para etiquetas, temas claro/oscuro, 4 paletas de color y cambio de contraseña de administrador.

## 3. Configuración de Supabase y Despliegue (Cloudflare Pages)

1. Crea un archivo `.env.local` copiando `.env.example` con tu `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
2. Ejecuta el contenido de `supabase/schema.sql` una sola vez en **Supabase → SQL Editor → Run**.
3. Para desplegar gratis y sin marcas de agua, conecta el repositorio en **Cloudflare Pages** con:
   - **Build command:** `npm run build`
   - **Build output directory:** `out`
   - **Variables de entorno:** `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

## Ejecutar en local

```bash
npm install
npm run dev
```

- Tienda clientes: [http://localhost:3000](http://localhost:3000)
- Panel administrador: [http://localhost:3000/admin](http://localhost:3000/admin)
