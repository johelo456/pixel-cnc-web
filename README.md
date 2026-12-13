# PIXEL CNC — Web App & Panel Administrativo

Aplicación web profesional construida con **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4** y estructura **shadcn (`/src/components/ui`)** para el taller de corte y grabado láser **PIXEL CNC** (Colombia · precios en COP).

## Qué incluye actualmente

- **Panel de Administración (`/admin`)** basado en el diseño *Corbel* (modo claro/oscuro con transición suave + 4 paletas: `Mono`, `Pastel`, `Ocean`, `Sage`), enfocado 100% en la operación real del taller:
  - **Resumen (Análisis de pedidos):** pedidos activos, total facturado, piezas producidas, ticket promedio, ritmo del taller, facturación mensual en COP, mapa de horarios de entrada de pedidos, desglose por categoría y exportación a CSV.
  - **Pedidos y envíos:** cola filtrable por estado (`Pendiente → En corte → Listo → Enviado → Entregado`) y origen (`Catálogo web` vs `Manual / Taller`), ficha lateral de pedido con especificaciones de grabado/personalización y botón directo para imprimir etiqueta.
  - **Creación manual de pedidos:** formulario deslizante para registrar pedidos desde taller o WhatsApp, reutilizar o crear clientes, elegir productos del catálogo (con cálculo automático de tarifa mayorista `6+`) o agregar trabajos a medida.
  - **Generador de etiquetas de envío (`10×15 cm` / A6):** vista previa editable en vivo (transportadora, guía, bultos, sello *Frágil*, nota de entrega), botón para copiar resumen y modo impresión limpia (`@media print`) listo para impresora térmica o PDF.
  - **Directorio de clientes:** gestión de datos de envío (cédula/NIT, teléfono, dirección, barrio, ciudad, departamento, tipo de cliente) e historial de órdenes.
  - **Ajustes:** configuración del remitente para etiquetas, tema/paleta y lista de precios base editable (persistencia local en `localStorage` lista para conectarse a base de datos).
- **Activos reales del taller en `/public/images`:** logotipo vectorizado (`logo_pixel_cnc.svg`) y fotografías reales de catálogo (Rosas Día de las Madres, Letras en cartulina, Letreros y Llaveros).

## Estructura del proyecto

```text
src/
├── app/
│   ├── admin/page.tsx         # Panel administrativo PIXEL CNC
│   ├── layout.tsx             # Tipografía Urbanist y metadatos
│   ├── globals.css            # Tailwind v4 + estilos @media print para etiquetas
│   └── page.tsx               # Redirección temporal a /admin (lista para tienda pública)
├── components/
│   └── ui/                    # Carpeta estándar shadcn para componentes reutilizables
│       ├── corbel-sales-dashboard.tsx
│       ├── new-order-sheet.tsx
│       └── shipping-label-modal.tsx
└── lib/
    ├── pixel-cnc-data.ts      # Catálogo, clientes, órdenes y formateadores COP
    └── utils.ts               # Helper cn() de shadcn
```

## Ejecutar localmente

```bash
npm install
npm run dev
```

Abre [http://localhost:3000/admin](http://localhost:3000/admin) en tu navegador.
