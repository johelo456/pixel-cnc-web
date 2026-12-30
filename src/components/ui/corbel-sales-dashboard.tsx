"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  AlertTriangle,
  ArrowUp,
  Bell,
  BellOff,
  BellRing,
  Calculator,
  Check,
  Clock,
  Cloud,
  CloudOff,
  Database,
  Download,
  ExternalLink,
  Globe,
  Info,
  KeyRound,
  Laptop,
  LayoutGrid,
  Loader2,
  LogOut,
  MapPin,
  Moon,
  Package,
  Pencil,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShoppingCart,
  Smartphone,
  Store,
  Sun,
  Tag,
  Trash2,
  Truck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  CARRIERS,
  CATALOG_PRODUCTS,
  DAYPARTS,
  DAYPART_SHORT,
  DAYS,
  DEFAULT_ADMIN_AUTH,
  DEFAULT_CATEGORIES,
  DEFAULT_SENDER,
  FLOW,
  MONTHS,
  PAYMENTS,
  STATUS_DOT,
  STATUS_LABEL,
  cop,
  copK,
  initialsOf,
  isOpenOrder,
  num,
  orderSubtotal,
  orderTotal,
  orderUnits,
  relTime,
  unitPriceFor,
  type AdminAuthConfig,
  type CatalogProduct,
  type CustomerProfile,
  type DeliveryType,
  type Order,
  type OrderLine,
  type OrderStatus,
  type ProductCategory,
  type Scope,
  type SenderConfig,
} from "@/lib/pixel-cnc-data";
import {
  COLOMBIA_DEPARTMENTS,
  estimatePackageFromItems,
  fetchLiveShippingQuotes,
  getCapitalForDepartment,
  getCitiesForDepartment,
  loadLocalProductShippingRules,
  normalizeCityForDepartment,
  normalizeDepartmentName,
  saveLocalProductShippingRules,
  type CarrierQuote,
  type ProductShippingRule,
  type ProductShippingRulesMap,
} from "@/lib/shipping-quotes";
import {
  AUTH_SESSION_KEY,
  STORE_EVENT,
  STORE_KEY,
  getDefaultStore,
  loadPixelStore,
  savePixelStore,
} from "@/lib/store-sync";
import { ShippingLabelModal } from "@/components/ui/shipping-label-modal";
import { NewOrderSheet } from "@/components/ui/new-order-sheet";
import { ProductsManager } from "@/components/ui/products-manager";
import { AdminAuthGate } from "@/components/ui/admin-auth-gate";
import { QuoteCalculatorView } from "@/components/ui/quote-calculator";
import { AdminUpdatesTourButton } from "@/components/ui/update-tour-tooltip";
import {
  ADMIN_UPDATE_TOUR,
  hasSeenCurrentAdminRelease,
  markCurrentAdminReleaseSeen,
} from "@/lib/admin-updates";
import {
  clearPersistedAdminSessions,
  getAdminSessionExpiryInfo,
  isAdminSessionWithinWindow,
  isSupabaseConfigured,
} from "@/lib/supabase-client";
import {
  DEFAULT_QUOTE_CONFIG,
  loadLocalQuoteConfig,
  saveLocalQuoteConfig,
  type PrefillProductFromQuote,
  type PrefillQuoteLine,
  type QuoteCalculatorConfig,
} from "@/lib/quote-calculator";
import {
  addCategoryCloud,
  deleteAdminPushSubscriptionCloud,
  deleteCategoryCloud,
  deleteOrderCloud,
  deleteProductCloud,
  fetchAdminDataFromCloud,
  getSupabaseAdminSession,
  listAdminPushSubscriptionsCloud,
  loadProductShippingRulesFromCloud,
  loadQuoteConfigFromCloud,
  saveProductShippingRulesToCloud,
  saveQuoteConfigToCloud,
  saveStoreSettingsCloud,
  seedDemoOrdersToCloud,
  signOutSupabaseAdmin,
  subscribeToCloudOrders,
  updateSupabaseAdminPassword,
  upsertCustomerCloud,
  upsertOrderCloud,
  upsertProductCloud,
  type PushDeviceRecord,
} from "@/lib/supabase-api";
import {
  fetchPushServerConfig,
  getCurrentPushSubscription,
  getNotificationPermission,
  getSoundEnabled,
  isIosDevice,
  isStandalonePwa,
  notifyCustomerStatusPush,
  notifyCustomersNewProductPush,
  playOrderChime,
  registerPixelServiceWorker,
  sendAdminTestPush,
  setSoundEnabled,
  showLocalOsNotification,
  subscribeAdminDevicePush,
  syncTaskbarAndAppBadge,
  unsubscribeAdminDevicePush,
  type NotificationPermissionState,
  type PushServerConfig,
} from "@/lib/push-notifications";

export type CloudStatus = "local" | "connected" | "schema-missing";

export type CorbelPalette = "mono" | "pastel" | "ocean" | "sage";
export type CorbelTheme = "light" | "dark";

export interface CorbelDashboardProps {
  storeName?: string;
  ownerName?: string;
  palette?: CorbelPalette;
  theme?: CorbelTheme;
  className?: string;
}

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];
const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];
const fillY = (v: number, max: number) => (1 - Math.min(1, v / Math.max(1, max))) * 100;

const SCOPES: { id: Scope; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "web", label: "Catálogo web" },
  { id: "manual", label: "Manual / Taller" },
];

type View = "dashboard" | "orders" | "products" | "quote" | "customers" | "settings";

const NAV_PAGES: { id: View; label: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Resumen", icon: LayoutGrid },
  { id: "orders", label: "Pedidos", icon: ShoppingCart },
  { id: "products", label: "Productos", icon: Tag },
  { id: "quote", label: "Cotizador", icon: Calculator },
  { id: "customers", label: "Clientes", icon: Users },
  { id: "settings", label: "Ajustes", icon: Settings },
];

const TITLES: Record<View, string> = {
  dashboard: "Análisis de pedidos",
  orders: "Órdenes y envíos",
  products: "Catálogo y promociones",
  quote: "Cotizador láser",
  customers: "Directorio de clientes",
  settings: "Configuración del taller",
};

/* ── Corbel CSS Token System (Preserved faithfully) ────────────────────── */
const STYLE = `
.cb{
  --cb-bg:#e6ecef;--cb-mesh-a:#bcd9f2;--cb-mesh-b:#bfe6d6;--cb-mesh-c:#f6cfc7;
  --cb-glass:rgba(255,255,255,.5);--cb-glass-2:rgba(255,255,255,.66);--cb-glass-3:rgba(255,255,255,.86);--cb-rim:rgba(255,255,255,.82);
  --cb-float:#fbfcfd;--cb-surface:#fbfcfd;--cb-surface-2:rgba(255,255,255,.55);
  --cb-well:rgba(20,32,42,.06);--cb-line:rgba(20,32,42,.09);--cb-line-2:rgba(20,32,42,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 24px 48px -30px rgba(28,60,82,.3);
  --cb-shadow-lift:0 1px 2px rgba(20,32,42,.05),0 14px 30px -16px rgba(28,60,82,.3);
  --cb-shadow-pop:0 24px 60px -18px rgba(20,40,56,.34),0 2px 6px rgba(20,40,56,.08);
  --cb-text:#14202a;--cb-muted:#4c5a65;--cb-faint:#5f6d78;
  --cb-primary:#2a6f9a;--cb-primary-2:#8ec3ea;--cb-primary-ink:#1d5578;--cb-primary-soft:#d6e8f5;
  --cb-pill:#14202a;--cb-on-pill:#f3f7f8;--cb-dock:#14202a;--cb-on-dock:#f3f7f8;
  --cb-sky:#a9d2f1;--cb-mint:#a7e1ca;--cb-coral:#f6b4a3;--cb-lemon:#f1e08f;
  --cb-ocean:#1f4d6a;--cb-oc-1:#a9d2f1;--cb-oc-2:#a7e1ca;--cb-oc-3:#f1e08f;--cb-sat:1;
  --cb-c1:#2a6f9a;--cb-c2:#8ec3ea;--cb-c3:#2f9a7e;--cb-c4:#df7659;--cb-c5:#cf9426;
  --cb-hatch:rgba(42,111,154,.22);--cb-hatch-bg:rgba(42,111,154,.05);
  --cb-heat-0:#e3ebef;--cb-heat-1:#cbe1f0;--cb-heat-2:#98c5e5;--cb-heat-3:#5a9bc8;--cb-heat-4:#2a6f9a;
  --cb-up:#22735c;--cb-up-soft:#d5eee4;--cb-down:#b1412a;--cb-down-soft:#f8e1da;
  --cb-warn:#85580a;--cb-warn-soft:#f5ead2;--cb-sea:#1b6e78;--cb-sea-soft:#d3ecee;
  color-scheme:light;color:var(--cb-text);background:var(--cb-bg);
  font-family:var(--font-urbanist),'Urbanist','Segoe UI',ui-sans-serif,system-ui,-apple-system,sans-serif;
  font-size:14px;font-weight:500;line-height:1.45;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;
}
.cb[data-theme="dark"]{
  --cb-bg:#0c1216;--cb-mesh-a:rgba(70,140,200,.32);--cb-mesh-b:rgba(46,160,128,.24);--cb-mesh-c:rgba(230,120,95,.15);
  --cb-glass:rgba(255,255,255,.05);--cb-glass-2:rgba(255,255,255,.085);--cb-glass-3:#1d272e;--cb-rim:rgba(255,255,255,.075);
  --cb-float:#1a242b;--cb-surface:#172129;--cb-surface-2:rgba(255,255,255,.06);
  --cb-well:rgba(255,255,255,.065);--cb-line:rgba(255,255,255,.085);--cb-line-2:rgba(255,255,255,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.7);
  --cb-shadow-lift:0 1px 2px rgba(0,0,0,.3),0 14px 32px -16px rgba(0,0,0,.75);
  --cb-shadow-pop:0 24px 60px -18px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.08);
  --cb-text:#e8eef1;--cb-muted:#a7b3bb;--cb-faint:#8d9aa3;
  --cb-primary:#79b6e3;--cb-primary-2:#a9d2f1;--cb-primary-ink:#a9d2f1;--cb-primary-soft:rgba(121,182,227,.15);
  --cb-pill:#e8eef1;--cb-on-pill:#0f171c;--cb-dock:rgba(16,24,30,.86);--cb-on-dock:#e8eef1;--cb-ocean:#24597a;
  --cb-c1:#79b6e3;--cb-c2:#b8daf3;--cb-c3:#5fcaa8;--cb-c4:#f09a82;--cb-c5:#e7b552;
  --cb-hatch:rgba(140,195,235,.26);--cb-hatch-bg:rgba(140,195,235,.06);
  --cb-heat-0:#172128;--cb-heat-1:#1d3a50;--cb-heat-2:#27597b;--cb-heat-3:#3e83b4;--cb-heat-4:#8ec3ea;
  --cb-up:#6fd3b0;--cb-up-soft:rgba(111,211,176,.13);--cb-down:#f2937c;--cb-down-soft:rgba(242,147,124,.13);
  --cb-warn:#e8bd62;--cb-warn-soft:rgba(232,189,98,.13);--cb-sea:#6ccbd3;--cb-sea-soft:rgba(108,203,211,.13);
  color-scheme:dark;
}
.cb[data-palette="mono"]{
  --cb-bg:#efefed;--cb-mesh-a:#e1e1de;--cb-mesh-b:#f9f9f7;--cb-mesh-c:#e6e6e3;
  --cb-glass:rgba(255,255,255,.64);--cb-glass-2:rgba(255,255,255,.78);--cb-glass-3:rgba(255,255,255,.94);--cb-rim:rgba(255,255,255,.92);
  --cb-float:#fcfcfb;--cb-surface:#fcfcfb;
  --cb-well:rgba(17,17,17,.06);--cb-line:rgba(17,17,17,.09);--cb-line-2:rgba(17,17,17,.17);
  --cb-shadow:0 1px 0 rgba(255,255,255,.8) inset,0 22px 44px -30px rgba(0,0,0,.22);
  --cb-text:#121212;--cb-muted:#4f4f4c;--cb-faint:#636360;
  --cb-primary:#121212;--cb-primary-2:#a3a39e;--cb-primary-ink:#121212;--cb-primary-soft:#e4e4e1;
  --cb-pill:#121212;--cb-on-pill:#f6f6f4;--cb-dock:#121212;--cb-on-dock:#f6f6f4;
  --cb-sky:#121212;--cb-mint:#ffffff;--cb-lemon:#e2e2de;--cb-coral:#d2d2cd;
  --cb-ocean:#121212;--cb-oc-1:#ffffff;--cb-oc-2:#8e8e89;--cb-oc-3:#cfcfca;
  --cb-c1:#121212;--cb-c2:#b4b4af;--cb-c3:#6a6a66;--cb-c4:#8e8e89;--cb-c5:#c8c8c3;
  --cb-hatch:rgba(0,0,0,.16);--cb-hatch-bg:rgba(0,0,0,.035);
  --cb-heat-0:#e8e8e5;--cb-heat-1:#d0d0cc;--cb-heat-2:#a6a6a1;--cb-heat-3:#696965;--cb-heat-4:#121212;
  --cb-sea:#3f3f3c;--cb-sea-soft:#e4e4e1;--cb-sat:0;
}
.cb[data-palette="mono"][data-theme="dark"]{
  --cb-bg:#0b0b0b;--cb-mesh-a:rgba(255,255,255,.05);--cb-mesh-b:rgba(255,255,255,.025);--cb-mesh-c:rgba(255,255,255,.035);
  --cb-glass:rgba(255,255,255,.045);--cb-glass-2:rgba(255,255,255,.08);--cb-glass-3:#202020;--cb-rim:rgba(255,255,255,.075);
  --cb-float:#1a1a1a;--cb-surface:#161616;
  --cb-well:rgba(255,255,255,.065);--cb-line:rgba(255,255,255,.085);--cb-line-2:rgba(255,255,255,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.8);
  --cb-text:#ededeb;--cb-muted:#a9a9a5;--cb-faint:#8e8e8a;
  --cb-primary:#ededeb;--cb-primary-2:#6c6c68;--cb-primary-ink:#ffffff;--cb-primary-soft:rgba(255,255,255,.1);
  --cb-pill:#ededeb;--cb-on-pill:#111111;--cb-dock:rgba(22,22,22,.88);--cb-on-dock:#ededeb;
  --cb-sky:#f0f0ee;--cb-mint:#d6d6d2;--cb-lemon:#c2c2bd;--cb-coral:#ababa6;--cb-ocean:#222222;
  --cb-c1:#ededeb;--cb-c2:#6c6c68;--cb-c3:#a9a9a5;--cb-c4:#8e8e8a;--cb-c5:#c4c4bf;
  --cb-hatch:rgba(255,255,255,.2);--cb-hatch-bg:rgba(255,255,255,.04);
  --cb-heat-0:#1a1a1a;--cb-heat-1:#2e2e2e;--cb-heat-2:#4c4c4a;--cb-heat-3:#8a8a86;--cb-heat-4:#ededeb;
  --cb-sea:#c4c4bf;--cb-sea-soft:rgba(255,255,255,.1);
}
.cb[data-palette="ocean"]{
  --cb-bg:#e4ebf0;--cb-mesh-a:#b4d3ef;--cb-mesh-b:#b6e2e6;--cb-mesh-c:#cfe0f3;
  --cb-sky:#9fcbef;--cb-mint:#9fdce0;--cb-lemon:#cfe3f5;--cb-coral:#8fc6d6;
  --cb-ocean:#173f5f;--cb-oc-1:#9fcbef;--cb-oc-2:#9fdce0;--cb-oc-3:#ffffff;
}
.cb[data-palette="ocean"][data-theme="dark"]{
  --cb-bg:#0a1118;--cb-mesh-a:rgba(60,130,200,.34);--cb-mesh-b:rgba(40,160,170,.24);--cb-mesh-c:rgba(90,140,210,.16);
  --cb-ocean:#1e4c70;
}
.cb[data-palette="sage"]{
  --cb-bg:#e9ebe4;--cb-mesh-a:#cfe3c8;--cb-mesh-b:#e6e2c6;--cb-mesh-c:#c9e2d6;
  --cb-primary:#2f6b4f;--cb-primary-2:#9ccdb2;--cb-primary-ink:#245640;--cb-primary-soft:#dcede3;
  --cb-sky:#bfe0c4;--cb-mint:#a9dcc6;--cb-lemon:#ece2a8;--cb-coral:#e9c9a7;
  --cb-ocean:#234a3a;--cb-oc-1:#bfe0c4;--cb-oc-2:#ece2a8;--cb-oc-3:#ffffff;
  --cb-c1:#2f6b4f;--cb-c2:#9ccdb2;--cb-c3:#5c9a3e;--cb-c4:#d0864f;--cb-c5:#c79a2a;
  --cb-hatch:rgba(47,107,79,.22);--cb-hatch-bg:rgba(47,107,79,.05);
  --cb-heat-0:#e5ebe3;--cb-heat-1:#cfe5d6;--cb-heat-2:#9fcbb0;--cb-heat-3:#5f9e7c;--cb-heat-4:#2f6b4f;
}
.cb[data-palette="sage"][data-theme="dark"]{
  --cb-bg:#0c120f;--cb-mesh-a:rgba(80,160,110,.28);--cb-mesh-b:rgba(200,180,90,.14);--cb-mesh-c:rgba(60,150,130,.2);
  --cb-primary:#8fd1ad;--cb-primary-2:#b9e3c8;--cb-primary-ink:#b9e3c8;--cb-primary-soft:rgba(143,209,173,.15);--cb-ocean:#2a5845;
  --cb-c1:#8fd1ad;--cb-c2:#c9e8d3;--cb-c3:#a6d36f;--cb-c4:#f0a576;--cb-c5:#e7c159;
  --cb-hatch:rgba(150,215,175,.26);--cb-hatch-bg:rgba(150,215,175,.06);
  --cb-heat-0:#151d18;--cb-heat-1:#1d3a2b;--cb-heat-2:#295c43;--cb-heat-3:#3f8d64;--cb-heat-4:#8fd1ad;
}
@layer components{
.cb *,.cb *::before,.cb *::after{box-sizing:border-box}
.cb button{cursor:pointer}
.cb :focus-visible{outline:2px solid var(--cb-text);outline-offset:2px}
.cb ::selection{background:var(--cb-sky);color:#14202a}
.cb-muted{color:var(--cb-muted)}.cb-faint{color:var(--cb-faint)}
.cb-pane{position:relative;min-width:0;border-radius:22px;background:var(--cb-glass);box-shadow:inset 0 0 0 1px var(--cb-rim),var(--cb-shadow)}
.cb-float{background:var(--cb-float);box-shadow:var(--cb-shadow-pop),inset 0 0 0 1px var(--cb-line)}
.cb-well{background:var(--cb-well)}
.cb-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 16px;border-radius:999px;background:var(--cb-glass-2);box-shadow:inset 0 0 0 1px var(--cb-line-2);font-weight:600;font-size:13.5px;white-space:nowrap;transition:background-color .2s,color .2s}
.cb-btn:hover{background:var(--cb-glass-3)}
.cb-btn-ink{background:var(--cb-pill);color:var(--cb-on-pill);box-shadow:none}
.cb-btn-ink:hover{background:color-mix(in srgb,var(--cb-pill) 84%,var(--cb-primary))}
.cb-btn-ghost{background:transparent;box-shadow:none;color:var(--cb-muted)}
.cb-btn-ghost:hover{background:var(--cb-well);color:var(--cb-text)}
.cb-btn-sm{height:34px;padding:0 13px;font-size:12.5px}
.cb-input{width:100%;height:40px;padding:0 14px;border:0;border-radius:14px;background:var(--cb-glass-2);box-shadow:inset 0 0 0 1px var(--cb-line-2);color:var(--cb-text);font:inherit;transition:box-shadow .2s}
.cb-input::placeholder{color:var(--cb-faint)}
.cb-input:focus{outline:none;box-shadow:inset 0 0 0 1.5px var(--cb-text)}
.cb select option{background:var(--cb-float);color:var(--cb-text)}
.cb-av{display:inline-grid;place-items:center;flex:none;border-radius:50%;font-weight:700;letter-spacing:.02em;
  background:hsl(var(--h) calc(62% * var(--cb-sat)) 88%);color:hsl(var(--h) calc(45% * var(--cb-sat)) 24%)}
.cb[data-theme="dark"] .cb-av{background:hsl(var(--h) calc(32% * var(--cb-sat)) 28%);color:hsl(var(--h) calc(80% * var(--cb-sat)) 88%)}
.cb-thumb{display:inline-grid;place-items:center;flex:none;font-weight:700;
  background:hsl(var(--h) calc(52% * var(--cb-sat)) 85%);color:hsl(var(--h) calc(42% * var(--cb-sat)) 24%)}
.cb[data-theme="dark"] .cb-thumb{background:hsl(var(--h) calc(30% * var(--cb-sat)) 28%);color:hsl(var(--h) calc(75% * var(--cb-sat)) 88%)}
.cb-delta{display:inline-flex;align-items:center;gap:2px;height:20px;padding:0 7px 0 5px;border-radius:999px;background:var(--cb-up-soft);color:var(--cb-up);font-size:11px;font-weight:700}
.cb-delta.is-down{background:var(--cb-down-soft);color:var(--cb-down)}
.cb-delta.is-down svg{transform:rotate(180deg)}
.cb-tile{
  --cb-text:#14202a;--cb-muted:rgba(20,32,42,.76);--cb-faint:rgba(20,32,42,.7);
  --cb-well:rgba(20,32,42,.08);--cb-line:rgba(20,32,42,.12);--cb-line-2:rgba(20,32,42,.2);
  --cb-surface:rgba(255,255,255,.7);--cb-up:#1b5e4a;--cb-up-soft:rgba(255,255,255,.55);--cb-down:#8f3220;--cb-down-soft:rgba(255,255,255,.55);
  --cb-primary:#14202a;--cb-primary-ink:#14202a;--cb-c1:#14202a;--cb-c2:rgba(20,32,42,.32);--cb-c3:#14202a;--cb-rim:rgba(255,255,255,.4);
  color:var(--cb-text);border-radius:22px;
}
.cb-sky{background:var(--cb-sky)}.cb-mint{background:var(--cb-mint)}.cb-lemon{background:var(--cb-lemon)}.cb-coral{background:var(--cb-coral)}
.cb-ocean,.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-sky{
  --cb-text:#f3f7f8;--cb-muted:rgba(243,247,248,.78);--cb-faint:rgba(243,247,248,.7);
  --cb-well:rgba(255,255,255,.12);--cb-line:rgba(255,255,255,.14);--cb-line-2:rgba(255,255,255,.24);
  --cb-surface:var(--cb-ocean);--cb-up:#8fe3c4;--cb-up-soft:rgba(143,227,196,.16);--cb-down:#ffb3a1;--cb-down-soft:rgba(255,179,161,.16);
  --cb-primary:#f3f7f8;--cb-primary-ink:#f3f7f8;--cb-c1:var(--cb-oc-1);--cb-c2:var(--cb-oc-2);--cb-c4:var(--cb-oc-3);--cb-rim:rgba(255,255,255,.1);
  color:var(--cb-text);
}
.cb-ocean{background:var(--cb-ocean);border-radius:22px}
.cb-hatch{background:repeating-linear-gradient(-45deg,var(--cb-hatch) 0 2px,transparent 2px 7px),var(--cb-hatch-bg)}
.cb-hatch-fc{border:1.5px dashed color-mix(in srgb,var(--cb-primary) 50%,transparent);background:repeating-linear-gradient(-45deg,color-mix(in srgb,var(--cb-hatch) 55%,transparent) 0 2px,transparent 2px 7px)}
.cb-lens{background:linear-gradient(180deg,var(--cb-primary-2),var(--cb-primary) 40%,var(--cb-primary-ink));box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.cb-lens.is-fc{background:repeating-linear-gradient(-45deg,rgba(255,255,255,.28) 0 2px,transparent 2px 7px),linear-gradient(180deg,var(--cb-primary-2),var(--cb-primary))}
.cb-tip{background:var(--cb-pill);color:var(--cb-on-pill);box-shadow:var(--cb-shadow-pop)}
.cb-tip .is-up{color:#5ee6b4}.cb-tip .is-down{color:#ff9ea2}
.cb[data-theme="dark"] .cb-tip .is-up{color:#08775a}.cb[data-theme="dark"] .cb-tip .is-down{color:#c22d34}
.cb-mesh i{position:absolute;border-radius:50%;filter:blur(60px);opacity:.95}
.cb-mesh i:nth-child(1){width:62vmax;height:62vmax;left:-18vmax;top:-24vmax;background:radial-gradient(closest-side,var(--cb-mesh-a),transparent);animation:cb-drift-a 26s ease-in-out infinite alternate}
.cb-mesh i:nth-child(2){width:70vmax;height:70vmax;right:-24vmax;bottom:-30vmax;background:radial-gradient(closest-side,var(--cb-mesh-b),transparent);animation:cb-drift-b 32s ease-in-out infinite alternate}
.cb-mesh i:nth-child(3){width:46vmax;height:46vmax;right:8vmax;top:-16vmax;background:radial-gradient(closest-side,var(--cb-mesh-c),transparent);animation:cb-drift-c 22s ease-in-out infinite alternate}
@keyframes cb-drift-a{to{transform:translate3d(8vmax,6vmax,0) scale(1.08)}}
@keyframes cb-drift-b{to{transform:translate3d(-7vmax,-5vmax,0) scale(1.1)}}
@keyframes cb-drift-c{to{transform:translate3d(-6vmax,7vmax,0) scale(.92)}}
.cb-ping::after{content:'';position:absolute;inset:-4px;border-radius:50%;border:1.5px solid currentColor;opacity:0;animation:cb-ping 2.2s cubic-bezier(.2,.6,.3,1) infinite}
@keyframes cb-ping{0%{transform:scale(.4);opacity:.9}80%,100%{transform:scale(1.5);opacity:0}}
.cb-dock-btn{position:relative;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;opacity:.74;transition:opacity .2s,background-color .2s}
.cb-dock-btn:hover,.cb-dock-btn:focus-visible,.cb-dock-btn[aria-current="page"],.cb-dock-btn[aria-expanded="true"]{opacity:1;background:rgba(255,255,255,.13)}
.cb-dock-btn:focus-visible{outline-color:var(--cb-on-dock)}
.cb-dock-btn[aria-current="page"]::after{content:'';position:absolute;right:3px;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:var(--cb-mint)}
.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-dock-btn[aria-current="page"]::after{background:#fff}
.cb-tipr{position:absolute;left:calc(100% + 14px);top:50%;translate:0 -50%;padding:6px 10px;border-radius:10px;background:var(--cb-float);color:var(--cb-text);box-shadow:var(--cb-shadow-pop);font-size:12.5px;font-weight:600;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .18s}
.cb-dock-btn:hover .cb-tipr,.cb-dock-btn:focus-visible .cb-tipr{opacity:1}
@media (max-width:1023.98px){
  .cb-dock-btn[aria-current="page"]::after{right:auto;left:50%;top:auto;bottom:3px;margin:0 0 0 -2.5px}
  .cb-tipr{display:none}
}
.cb-scroll{scrollbar-width:thin;scrollbar-color:var(--cb-line-2) transparent}
.cb-noscroll{scrollbar-width:none}.cb-noscroll::-webkit-scrollbar{display:none}
.cb-row{transition:background-color .15s}
.cb-row:hover{background:var(--cb-surface-2)}
@media (prefers-reduced-motion:reduce){.cb-mesh i,.cb-ping::after{animation:none}}
}
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
`;

/* ── Shared Corbel UI Primitives ───────────────────────────────────────── */
function Avatar({ initials, hue, size = 34 }: { initials: string; hue: number; size?: number }) {
  return (
    <span
      className="cb-av"
      style={{ ["--h" as string]: String(hue), width: size, height: size, fontSize: size <= 28 ? 11 : 12 } as CSSProperties}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

function Count({
  value,
  format,
  duration = 1.1,
  delay = 0,
  className,
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span className={className}>{text}</motion.span>;
}

function Delta({ v }: { v: number }) {
  const down = v < 0;
  return (
    <span className={`cb-delta ${down ? "is-down" : ""}`}>
      <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
      {Math.abs(v * 100).toFixed(1)}%
    </span>
  );
}

function InfoDot({ text }: { text: string }) {
  return (
    <span className="cb-faint inline-grid place-items-center rounded-full" tabIndex={0} role="note" aria-label={text} title={text}>
      <Info size={14} aria-hidden="true" />
    </span>
  );
}

function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  small = false,
  tabs = false,
  counts,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
  tabs?: boolean;
  counts?: Partial<Record<T, number>>;
}) {
  const i = Math.max(0, items.findIndex((x) => x.id === value));
  return (
    <div role={tabs ? "tablist" : "group"} aria-label={label} className="cb-well relative inline-grid auto-cols-fr grid-flow-col rounded-full p-[3px]">
      <span
        className="pointer-events-none absolute inset-y-[3px] left-[3px]"
        style={{ width: `calc((100% - 6px) / ${items.length})` }}
        aria-hidden="true"
      >
        <motion.span
          className="block h-full rounded-full bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,.1)] [.cb[data-theme=dark]_&]:bg-white/15"
          initial={false}
          animate={{ x: `${i * 100}%` }}
          transition={{ duration: 0.45, ease: EXPO }}
        />
      </span>
      {items.map((it) => {
        const on = it.id === value;
        const n = counts?.[it.id];
        return (
          <button
            key={it.id}
            type="button"
            role={tabs ? "tab" : undefined}
            aria-selected={tabs ? on : undefined}
            onClick={() => onChange(it.id)}
            className={`relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors ${small ? "h-7 px-[11px] text-xs" : "h-8 px-3.5 text-[12.5px]"} ${on ? "" : "cb-muted hover:text-[var(--cb-text)]"}`}
          >
            {it.label}
            {n !== undefined && (
              <span
                className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-[18px] ${
                  on ? "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]" : "cb-well cb-faint"
                }`}
              >
                {n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function PillTabs<T extends string>({
  items,
  value,
  onSelect,
  label,
}: {
  items: { id: T; label: string; count?: number }[];
  value: T;
  onSelect: (v: T) => void;
  label: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const clip = useTransform([l, r, t, b], ([a, c, d, e]) => `inset(${d}px ${c}px ${e}px ${a}px round 999px)`);
  const prev = useRef<[number, number] | null>(null);
  const reduce = useReducedMotion();

  const place = useCallback(
    (animated: boolean) => {
      const box = track.current;
      if (!box) return;
      const el = box.querySelector<HTMLElement>(`[data-tab="${value}"]`);
      if (!el || !el.offsetWidth) return;
      const W = box.scrollWidth,
        H = box.offsetHeight;
      const L0 = el.offsetLeft,
        R0 = W - (el.offsetLeft + el.offsetWidth);
      t.set(el.offsetTop);
      b.set(H - (el.offsetTop + el.offsetHeight));
      const p = prev.current;
      prev.current = [L0, R0];
      if (!animated || reduce || !p) {
        l.set(L0);
        r.set(R0);
        op.set(1);
        return;
      }
      animate(op, 1, { duration: 0.2 });
      const right = L0 > p[0];
      animate(l, L0, { duration: right ? 0.52 : 0.34, ease: right ? IN_OUT : CALM });
      animate(r, R0, { duration: right ? 0.34 : 0.52, ease: right ? CALM : IN_OUT });
    },
    [value, reduce, l, r, t, b, op],
  );

  useLayoutEffect(() => {
    place(true);
  }, [place]);

  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [place]);

  const row = (copy: boolean) =>
    items.map((it) => {
      const on = it.id === value;
      const inner = (
        <>
          {it.label}
          {it.count ? (
            <span
              className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-4 ${
                copy ? "bg-white/20 [.cb[data-theme=dark]_&]:bg-black/15" : "cb-well"
              }`}
            >
              {it.count}
            </span>
          ) : null}
        </>
      );
      const cls = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2.5 text-[13.5px] font-semibold";
      return copy ? (
        <span key={it.id} className={cls}>
          {inner}
        </span>
      ) : (
        <button
          key={it.id}
          type="button"
          data-tab={it.id}
          aria-current={on ? "page" : undefined}
          onClick={() => onSelect(it.id)}
          className={`${cls} relative z-[1] transition-colors ${on ? "" : "hover:bg-[var(--cb-well)]"}`}
        >
          {inner}
        </button>
      );
    });

  return (
    <nav aria-label={label} className="cb-noscroll min-w-0 max-w-full overflow-x-auto rounded-full bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim)]">
      <div ref={track} className="relative flex w-max gap-0.5 p-1">
        {row(false)}
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] flex gap-0.5 bg-[var(--cb-pill)] p-1 text-[var(--cb-on-pill)]"
          style={{ clipPath: clip, opacity: op }}
        >
          {row(true)}
        </motion.span>
      </div>
    </nav>
  );
}

function RiseTitle({ text }: { text: string }) {
  const words = text.split(" ");
  let n = 0;
  return (
    <h1 aria-label={text} className="whitespace-nowrap text-[26px] font-semibold leading-[1.06] tracking-[-0.025em] lg:text-[clamp(26px,2.3vw,36px)]">
      {words.map((w, wi) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="inline-block overflow-hidden pb-[.08em] align-top -mb-[.08em]">
            {[...w].map((c, ci) => {
              const d = n++ * 0.018;
              return (
                <motion.span key={ci} className="inline-block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.72, ease: EXPO, delay: d }}>
                  {c}
                </motion.span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </h1>
  );
}

function Odometer({ value }: { value: number }) {
  const s = String(value);
  return (
    <span className="inline-flex h-[1.3em] overflow-hidden leading-[1.3]" aria-hidden="true">
      {[...s].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={s.length - i} className="inline-block h-[1.3em] w-[.62em] overflow-hidden text-center">
            <motion.span className="flex flex-col" initial={false} animate={{ y: `${-Number(ch) * 1.3}em` }} transition={{ duration: 0.7, ease: EXPO }}>
              {"0123456789".split("").map((d) => (
                <span key={d} className="h-[1.3em]">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        ) : (
          <span key={`s${i}`}>{ch}</span>
        ),
      )}
    </span>
  );
}

function Land({ i = 0, className = "", children, label }: { i?: number; className?: string; children: ReactNode; label?: string }) {
  return (
    <motion.section
      aria-label={label}
      className={className}
      initial={{ opacity: 0, y: 22, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.8, ease: EXPO, delay: 0.04 + i * 0.06 }}
    >
      {children}
    </motion.section>
  );
}

function StatusDot({ s }: { s: OrderStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium">
      <span className="h-2 w-2 rounded-full" style={{ background: STATUS_DOT[s] }} aria-hidden="true" />
      {STATUS_LABEL[s]}
    </span>
  );
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/* ── Dashboard Charts (100% Order Analytics — ZERO Visits!) ────────────── */
function KpiTile({
  i,
  tone,
  label,
  tip,
  value,
  format,
  delta,
  subText,
  more,
  onMore,
  children,
}: {
  i: number;
  tone: "sky" | "mint" | "lemon" | "coral";
  label: string;
  tip: string;
  value: number;
  format: (n: number) => string;
  delta?: number;
  subText: string;
  more: string;
  onMore: () => void;
  children: ReactNode;
}) {
  return (
    <motion.article
      className={`cb-tile cb-${tone} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: CALM, delay: 0.18 + i * 0.07 }}
      whileHover={{ y: -3, transition: { duration: 0.35, ease: CALM } }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">
        {label} <InfoDot text={tip} />
      </h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <p className="whitespace-nowrap text-[24px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[20px]">
            <Count value={value} format={format} duration={1.1} delay={0.3} />
          </p>
          <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12px]">
            {delta !== undefined && <Delta v={delta} />}
            <span className="truncate">{subText}</span>
          </p>
        </div>
        <div className="flex h-11 w-[80px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">
          {children}
        </div>
      </div>
      <button
        type="button"
        onClick={onMore}
        className="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs"
      >
        {more}
      </button>
    </motion.article>
  );
}

function MiniBars({ values, delay }: { values: number[]; delay: number }) {
  const max = Math.max(...values, 1);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {values.map((v, i) => (
        <span key={i} className="cb-well relative w-[13px] overflow-hidden rounded-[5px]">
          <motion.span
            className="absolute inset-0 rounded-[5px]"
            style={{ background: i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v * 0.92, max)}%` }}
            transition={{ duration: 0.9, ease: EXPO, delay: delay + i * 0.08 }}
          />
        </span>
      ))}
    </span>
  );
}

function MiniRing({ share, delay }: { share: number; delay: number }) {
  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="var(--cb-well)" />
        <motion.circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          strokeWidth={5}
          stroke="var(--cb-c3)"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: Math.min(1, share) }}
          transition={{ duration: 1.2, ease: IN_OUT, delay }}
        />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[11px] font-semibold">
        <Count value={Math.min(100, share * 100)} format={(n) => `${Math.round(n)}%`} duration={1.2} delay={delay} />
      </b>
    </span>
  );
}

function Equaliser({ values, delay }: { values: number[]; delay: number }) {
  return (
    <span className="flex h-[42px] items-stretch gap-[3px]">
      {values.map((v, i) => (
        <span key={i} className="cb-well relative w-[5px] overflow-hidden rounded-[3px]">
          <motion.span
            className="absolute inset-0 rounded-[3px]"
            style={{ background: i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v, 1)}%` }}
            transition={{ duration: 0.85, ease: EXPO, delay: delay + i * 0.04 }}
          />
        </span>
      ))}
    </span>
  );
}

const TICKS = 31;
const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104,
    r2 = i % 5 === 0 ? 113 : 109;
  return { x1: 120 + r1 * Math.cos(a), y1: 125 - r1 * Math.sin(a), x2: 120 + r2 * Math.cos(a), y2: 125 - r2 * Math.sin(a) };
});

function getOrderDate(o: Order): Date {
  if (o.createdAt) {
    const parsed = new Date(o.createdAt);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date(Date.now() - Math.max(0, o.placed || 0) * 60000);
}

function ProductionGauge({ score, delta }: { score: number; delta?: number }) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const v = useMotionValue(0);
  useEffect(() => {
    if (reduce) {
      v.set(score);
      return;
    }
    const c = animate(v, score, { duration: 1.4, ease: IN_OUT });
    return () => c.stop();
  }, [score, reduce, v]);
  const len = useTransform(v, (x) => x / 100);
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => String(Math.round(x)));
  const [lit, setLit] = useState(-1);
  useMotionValueEvent(v, "change", (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setLit((p) => (p === n ? p : n));
  });
  return (
    <div className="relative mx-auto mt-0.5 w-full max-w-[280px]">
      <svg viewBox="0 0 240 136" className="block h-auto w-full overflow-visible" role="img" aria-label={`Ritmo de producción ${score} de 100`}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--cb-c2)" }} />
            <stop offset=".55" style={{ stopColor: "var(--cb-c1)" }} />
            <stop offset="1" style={{ stopColor: "var(--cb-c4)" }} />
          </linearGradient>
        </defs>
        <g>
          {TICK_LINES.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke="var(--cb-primary)"
              strokeWidth={2}
              strokeLinecap="round"
              style={{ opacity: i <= lit ? 0.85 : 0.14, transition: "opacity .25s" }}
            />
          ))}
        </g>
        <path d={GAUGE_ARC} fill="none" stroke="var(--cb-well)" strokeWidth={16} strokeLinecap="round" />
        <motion.path d={GAUGE_ARC} fill="none" stroke={`url(#${id}g)`} strokeWidth={16} strokeLinecap="round" style={{ pathLength: len }} />
        <motion.circle r={10} cx={kx} cy={ky} fill="var(--cb-surface)" stroke="var(--cb-primary)" strokeWidth={3} />
        <motion.circle r={4} cx={kx} cy={ky} fill="var(--cb-primary)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
        <p className="flex items-center gap-1.5">
          <motion.b className="text-[34px] font-semibold leading-none tracking-[-0.035em]">{txt}</motion.b>
          {delta !== undefined && (
            <span className={`cb-delta ${delta < 0 ? "is-down" : ""}`}>
              <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
              {delta >= 0 ? "+" : "−"}
              {Math.abs(delta)}
            </span>
          )}
        </p>
        <small className="cb-faint text-xs">% de órdenes completadas</small>
      </div>
    </div>
  );
}

const AXIS_STEPS = [25_000, 50_000, 100_000, 200_000, 250_000, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000];

function RevenueChart({ orders }: { orders: Order[] }) {
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const currentMonth = useMemo(() => new Date().getMonth(), []);
  const [year, setYear] = useState<"cur" | "prev">("cur");
  const [pinned, setPinned] = useState(currentMonth);
  const [shown, setShown] = useState(currentMonth);
  const [entered, setEntered] = useState(false);
  const [plotRef, plot] = useSize<HTMLDivElement>();
  const colsRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const t = window.setTimeout(() => setEntered(true), reduce ? 0 : 1200);
    return () => window.clearTimeout(t);
  }, [reduce]);

  const { curRev, prevRev, curCounts, prevCounts } = useMemo(() => {
    const cRev = Array(12).fill(0) as number[];
    const pRev = Array(12).fill(0) as number[];
    const cCnt = Array(12).fill(0) as number[];
    const pCnt = Array(12).fill(0) as number[];

    for (const o of orders) {
      const d = getOrderDate(o);
      const y = d.getFullYear();
      const m = d.getMonth();
      const amt = orderTotal(o);
      if (y === currentYear) {
        cRev[m] += amt;
        cCnt[m] += 1;
      } else if (y === currentYear - 1) {
        pRev[m] += amt;
        pCnt[m] += 1;
      }
    }
    return { curRev: cRev, prevRev: pRev, curCounts: cCnt, prevCounts: pCnt };
  }, [orders, currentYear]);

  const data = year === "cur" ? curRev : prevRev;
  const counts = year === "cur" ? curCounts : prevCounts;
  const peak = Math.max(...curRev, ...prevRev, 0);
  const targetMax = peak > 0 ? peak * 1.15 : 100_000;
  const chosenStep =
    AXIS_STEPS.find((s) => s * 4 >= targetMax) ?? Math.ceil(targetMax / 4 / 1_000_000) * 1_000_000;
  const axisMax = Math.max(100_000, chosenStep * 4);

  const total = data.reduce((a, b) => a + b, 0);
  const activeMonths = data.filter((x) => x > 0).length;
  const avg = activeMonths > 0 ? total / activeMonths : 0;
  const yr = year === "cur" ? currentYear : currentYear - 1;
  const v = data[shown] ?? 0;
  const shownCount = counts[shown] ?? 0;
  const prevVal = prevRev[shown] ?? 0;
  const yoy = year === "cur" && prevVal > 0 ? ((curRev[shown] ?? 0) - prevVal) / prevVal : null;
  const H = plot.h || 236;
  const tipY = Math.max(-10, (H * fillY(v, axisMax)) / 100 - 94);

  const nearest = (x: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width) return shown;
    return Math.max(0, Math.min(11, Math.floor(((x - box.left) / box.width) * 12)));
  };
  const glide = entered ? { duration: 0.45, ease: EXPO } : { duration: 0.65, ease: EXPO, delay: 0.35 };

  return (
    <>
      <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Facturación mensual (COP) <InfoDot text="Suma real de tus pedidos registrados por mes según su fecha de creación." />
        </h2>
        <span className="cb-faint text-[12.5px] max-sm:order-3 max-sm:w-full">
          {cop(total)} {year === "cur" ? `acumulado en ${currentYear}` : `en ${currentYear - 1}`}
        </span>
        <div className="ml-auto">
          <Segmented
            small
            label="Año"
            items={[
              { id: "prev", label: String(currentYear - 1) },
              { id: "cur", label: String(currentYear) },
            ]}
            value={year}
            onChange={(y) => setYear(y as "cur" | "prev")}
          />
        </div>
      </header>
      <div className="relative pb-7">
        <div ref={plotRef} className="relative h-[236px] max-sm:h-[205px]">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="relative h-0 pl-12 max-sm:pl-10">
                <i className="block border-t border-dashed border-[var(--cb-line-2)]" />
                <span className="cb-faint absolute left-0 -top-2 w-10 text-right text-[11px] max-sm:w-9">
                  {i === 4 ? "$0" : copK(axisMax * (1 - i / 4))}
                </span>
              </div>
            ))}
          </div>

          {avg > 0 && (
            <motion.div
              className="pointer-events-none absolute left-12 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-[var(--cb-c4)] max-sm:left-10"
              initial={{ opacity: 0, y: H }}
              animate={{ opacity: 1, y: H * (1 - avg / axisMax) }}
              transition={{ duration: 0.9, ease: EXPO }}
              aria-hidden="true"
            >
              <span className="absolute -top-[21px] right-0 rounded-md bg-[var(--cb-sea-soft)] px-[7px] py-px text-[11px] font-semibold text-[var(--cb-sea)]">
                prom. {copK(avg)}
              </span>
            </motion.div>
          )}

          <div
            ref={colsRef}
            className="absolute inset-y-0 left-12 right-0 grid grid-cols-12 max-sm:left-10"
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") {
                const i = nearest(e.clientX);
                if (i !== shown) setShown(i);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setShown(pinned);
            }}
            onClick={(e) => {
              const i = nearest(e.clientX);
              setPinned(i);
              setShown(i);
            }}
          >
            <motion.div
              className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
              style={{ width: "calc(100% / 12)" }}
              initial={{ x: "0%", opacity: 0 }}
              animate={{ x: `${shown * 100}%`, opacity: 1 }}
              transition={{ x: glide, opacity: { duration: 0.3 } }}
              aria-hidden="true"
            >
              <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                <motion.span
                  className="cb-lens absolute inset-0 rounded-full"
                  initial={{ y: "100%" }}
                  animate={{ y: `${fillY(v, axisMax)}%` }}
                  transition={{ duration: 0.55, ease: EXPO }}
                >
                  {v > 0 && (
                    <span className="absolute left-1/2 top-[7px] -ml-[5px] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,.3)]" />
                  )}
                </motion.span>
              </span>
            </motion.div>

            {MONTHS.map((m, i) => (
              <button
                key={m}
                type="button"
                aria-label={`${m} ${yr}: ${cop(data[i] ?? 0)}`}
                onFocus={() => setShown(i)}
                onBlur={() => setShown(pinned)}
                className="relative flex h-full justify-center rounded-[10px]"
              >
                <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                  <motion.span
                    className="cb-hatch absolute inset-0 rounded-full"
                    initial={{ y: "100%" }}
                    animate={{ y: `${fillY(data[i] ?? 0, axisMax)}%` }}
                    transition={{ duration: 0.85, ease: EXPO, delay: 0.1 + i * 0.03 }}
                  />
                </span>
                <span className={`absolute -bottom-[25px] text-[11px] ${i === shown ? "font-semibold" : "cb-faint"}`}>{m}</span>
              </button>
            ))}

            <motion.div
              className="pointer-events-none absolute left-0 top-0 z-[3]"
              style={{ width: "calc(100% / 12)" }}
              initial={{ x: "0%", y: tipY, opacity: 0 }}
              animate={{ x: `${shown * 100}%`, y: tipY, opacity: 1 }}
              transition={{ x: glide, y: glide, opacity: { duration: 0.35 } }}
              aria-hidden="true"
            >
              <motion.div
                className="cb-tip absolute left-1/2 top-0 min-w-[168px] rounded-xl px-3 py-2.5 text-xs"
                initial={false}
                animate={{ x: `-${10 + (shown / 11) * 80}%` }}
                transition={glide}
              >
                <p className="mb-1.5 flex items-center justify-between gap-2 font-semibold">
                  <span>
                    {MONTHS[shown]} {yr}
                  </span>
                </p>
                <dl className="m-0 grid gap-1">
                  <div className="flex justify-between gap-4">
                    <dt className="opacity-70">Ingresos</dt>
                    <dd className="m-0 font-semibold">{cop(v)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="opacity-70">Pedidos</dt>
                    <dd className="m-0 font-semibold">{shownCount}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="opacity-70">vs año ant.</dt>
                    <dd className={`m-0 font-semibold ${yoy === null ? "" : yoy >= 0 ? "is-up" : "is-down"}`}>
                      {yoy === null ? "—" : `${yoy >= 0 ? "+" : "−"}${Math.abs(yoy * 100).toFixed(1)}%`}
                    </dd>
                  </div>
                </dl>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </>
  );
}

/** Real incoming orders demand heatmap built 100% from actual order timestamps */
function OrderDemandHeatmap({ orders }: { orders: Order[] }) {
  const h = useMemo(() => {
    const grid = Array.from({ length: 4 }, () => Array(7).fill(0) as number[]);
    for (const o of orders) {
      const d = getOrderDate(o);
      const col = (d.getDay() + 6) % 7; // 0 = Lun ... 6 = Dom
      const hr = d.getHours();
      const row = hr < 8 ? 0 : hr < 12 ? 1 : hr < 18 ? 2 : 3;
      grid[row][col] += 1;
    }
    return grid;
  }, [orders]);

  const rawMax = Math.max(...h.flat(), 0);
  const max = Math.max(1, rawMax);
  const level = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4)));
  const [hot, setHot] = useState<{ r: number; c: number; x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const show = (r: number, c: number, el: HTMLElement) => {
    const card = cardRef.current?.getBoundingClientRect();
    const rc = el.getBoundingClientRect();
    if (!card) return;
    setHot({ r, c, x: rc.left - card.left + rc.width / 2, y: rc.top - card.top });
  };

  return (
    <div ref={cardRef} className="relative">
      <header className="mb-3.5 flex min-h-8 items-center gap-2.5">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Pedidos por día y horario <InfoDot text="Distribución real de día y hora en que ingresan tus pedidos." />
        </h2>
        <div className="cb-faint ml-auto flex items-center gap-1 text-[11px]" aria-hidden="true">
          <span className="mx-0.5">0</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <i key={l} className="h-3.5 w-3.5 rounded" style={{ background: `var(--cb-heat-${l})` }} />
          ))}
          <span className="mx-0.5">{rawMax > 0 ? `${rawMax}+` : "1+"}</span>
        </div>
      </header>
      <div
        className="grid grid-cols-[96px_repeat(7,minmax(0,1fr))] items-center gap-[7px] max-md:grid-cols-[52px_repeat(7,minmax(0,1fr))] max-md:gap-[5px]"
        onPointerLeave={() => setHot(null)}
      >
        <span />
        {DAYS.map((d) => (
          <span key={d} className="cb-faint text-center text-[11px]">
            {d}
          </span>
        ))}
        {h.map((row, r) => (
          <div key={r} className="contents">
            <span className="cb-faint whitespace-nowrap text-[11px]">
              <span className="max-md:hidden">{DAYPARTS[r]}</span>
              <span className="md:hidden">{DAYPART_SHORT[r]}</span>
            </span>
            {row.map((v, c) => (
              <span key={c} className="h-8 max-md:h-[26px]" onPointerEnter={(e) => show(r, c, e.currentTarget)}>
                <motion.i
                  key={`${orders.length}-${r}-${c}`}
                  className="block h-full rounded-[10px] max-md:rounded-[7px]"
                  style={{
                    background: `var(--cb-heat-${level(v)})`,
                    boxShadow: hot && hot.r === r && hot.c === c ? "0 0 0 2px var(--cb-surface), 0 0 0 3.5px var(--cb-primary)" : undefined,
                  }}
                  initial={{ scale: 0.65, opacity: 0.4 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.45, ease: BACK, delay: 0.03 + (r * 7 + c) * 0.01 }}
                />
              </span>
            ))}
          </div>
        ))}
      </div>
      <AnimatePresence>
        {hot && (
          <motion.div
            className="cb-tip pointer-events-none absolute left-0 top-0 z-[3] grid gap-px whitespace-nowrap rounded-[10px] px-[11px] py-[7px] text-xs"
            initial={{ opacity: 0, scale: 0.94, x: hot.x, y: hot.y - 52 }}
            animate={{ opacity: 1, scale: 1, x: hot.x, y: hot.y - 52 }}
            exit={{ opacity: 0, scale: 0.94 }}
            style={{ translateX: "-50%" }}
          >
            <b className="font-semibold">{h[hot.r]?.[hot.c] ?? 0} pedido(s)</b>
            <span className="opacity-70">
              {DAYS[hot.c]}, {DAYPARTS[hot.r]}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Category breakdown Donut driven 100% by real orders (zero placeholder categories!) */
const GAP = 1.4;
function CategoryDonut({ orders }: { orders: Order[] }) {
  const [focus, setFocus] = useState(-1);

  const { totals, rawTotal } = useMemo(() => {
    const map = new Map<string, { label: string; value: number; units: number; orderIds: Set<string> }>();
    for (const o of orders) {
      for (const l of o.lines) {
        const cat = (l.category || "Sin categoría").trim() || "Sin categoría";
        const cur = map.get(cat) ?? { label: cat, value: 0, units: 0, orderIds: new Set<string>() };
        cur.value += (Number(l.qty) || 0) * (Number(l.unitPrice) || 0);
        cur.units += Number(l.qty) || 0;
        cur.orderIds.add(o.id);
        map.set(cat, cur);
      }
    }
    const sorted = Array.from(map.values())
      .map((item) => ({
        label: item.label,
        value: item.value,
        units: item.units,
        orderCount: item.orderIds.size,
        orderIds: item.orderIds,
      }))
      .sort((a, b) => b.value - a.value || b.units - a.units);
    let compact = sorted;
    if (sorted.length > 5) {
      const top4 = sorted.slice(0, 4);
      const rest = sorted.slice(4);
      const otherOrders = new Set<string>();
      for (const r of rest) r.orderIds.forEach((id) => otherOrders.add(id));
      compact = [
        ...top4,
        {
          label: "Otras",
          value: rest.reduce((s, r) => s + r.value, 0),
          units: rest.reduce((s, r) => s + r.units, 0),
          orderCount: otherOrders.size,
          orderIds: otherOrders,
        },
      ];
    }
    const sum = compact.reduce((a, b) => a + b.value, 0);
    return { totals: compact, rawTotal: sum };
  }, [orders]);

  const grandTotal = rawTotal > 0 ? rawTotal : 0;
  let acc = 0;
  const segs = totals.map((p) => {
    const len = grandTotal > 0 ? (p.value / grandTotal) * 100 : 0;
    const s = { start: acc, len };
    acc += len;
    return s;
  });
  const big = totals.reduce((b, p, j) => (p.value > (totals[b]?.value ?? 0) ? j : b), 0);
  const k = focus >= 0 && focus < totals.length ? focus : big;
  const active = totals[k];

  return (
    <>
      <header className="mb-3.5 flex min-h-8 items-center">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Pedidos por categoría <InfoDot text="Facturación real agrupada únicamente por las categorías de tus pedidos actuales." />
        </h2>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_164px] items-center gap-4 max-sm:grid-cols-1">
        <div className="min-w-0">
          <p className="text-[24px] font-semibold leading-[1.1] tracking-[-0.025em]">
            <Count value={rawTotal} format={cop} duration={1} />
          </p>
          <p className="cb-faint mt-1 text-[12.5px]">Subtotal productos · {orders.length} orden(es)</p>
          {totals.length === 0 ? (
            <p className="cb-faint mt-4 rounded-xl bg-[var(--cb-well)] px-3 py-2.5 text-xs">
              Aún no hay pedidos registrados en este filtro.
            </p>
          ) : (
            <ul className="m-0 mt-3 grid list-none gap-0.5 p-0">
              {totals.map((part, i) => (
                <li key={part.label}>
                  <button
                    type="button"
                    onPointerEnter={() => setFocus(i)}
                    onPointerLeave={() => setFocus(-1)}
                    onClick={() => setFocus((f) => (f === i ? -1 : i))}
                    className={`-ml-2 flex w-full items-center gap-2 rounded-[9px] px-2 py-1.5 transition-opacity hover:bg-[var(--cb-well)] ${
                      focus >= 0 && focus !== i ? "opacity-40" : ""
                    }`}
                  >
                    <i className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: `var(--cb-c${i + 1})` }} />
                    <span className="min-w-0 flex-1 text-left">
                      <span className="cb-muted block truncate text-[12.5px] font-medium leading-tight">{part.label}</span>
                      <small className="cb-faint block text-[10.5px] leading-tight">
                        {part.orderCount} {part.orderCount === 1 ? "pedido" : "pedidos"} · {num(part.units)}{" "}
                        {part.units === 1 ? "pza" : "pzas"}
                      </small>
                    </span>
                    <b className="whitespace-nowrap text-[12.5px] font-semibold">
                      {part.value >= 1_000_000 ? copK(part.value) : cop(part.value)}
                    </b>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="relative aspect-square w-[164px] max-sm:row-start-1 max-sm:w-36 max-sm:justify-self-center">
          <svg viewBox="0 0 160 160" className="block h-full w-full overflow-visible">
            <circle cx="80" cy="80" r="62" fill="none" stroke="var(--cb-well)" strokeWidth={20} />
            {segs.map((s, i) =>
              s.len > 0.5 ? (
                <motion.circle
                  key={totals[i]?.label || i}
                  cx="80"
                  cy="80"
                  r="62"
                  fill="none"
                  strokeWidth={20}
                  stroke={`var(--cb-c${i + 1})`}
                  className="cursor-pointer"
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(-1)}
                  initial={{ pathLength: 0, rotate: -90 }}
                  animate={{
                    pathLength: Math.max(0.005, s.len - (segs.filter((x) => x.len > 0.5).length > 1 ? GAP : 0)) / 100,
                    rotate: -90 + (s.start + (segs.filter((x) => x.len > 0.5).length > 1 ? GAP / 2 : 0)) * 3.6,
                    opacity: focus < 0 || focus === i ? 1 : 0.32,
                    scale: focus === i ? 1.05 : 1,
                  }}
                  transition={{ duration: 0.75, ease: IN_OUT }}
                  style={{ originX: "50%", originY: "50%" }}
                />
              ) : null,
            )}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-content-center px-4 text-center">
            <b className="text-[24px] font-semibold leading-none tracking-[-0.03em]">
              {active && grandTotal > 0 ? `${Math.round((active.value / grandTotal) * 100)}%` : "0%"}
            </b>
            <small className="cb-faint mt-1 truncate text-[11px]">{active?.label ?? "Sin datos"}</small>
          </div>
        </div>
      </div>
    </>
  );
}

/* ── View 1: Resumen (100% Real Order Analytics) ───────────────────────── */
function DashboardView({
  orders,
  storeName,
  onGo,
  onNewOrder,
  toast,
}: {
  orders: Order[];
  storeName: string;
  onGo: (v: View) => void;
  onNewOrder: () => void;
  toast: (t: string) => void;
}) {
  const [scope, setScope] = useState<Scope>("all");
  const [exported, setExported] = useState(false);

  const scoped = useMemo(
    () => (scope === "all" ? orders : orders.filter((o) => o.channel === scope)),
    [orders, scope],
  );
  const openOrders = scoped.filter(isOpenOrder);
  const activeValue = openOrders.reduce((s, o) => s + orderTotal(o), 0);
  const totalRev = scoped.reduce((s, o) => s + orderTotal(o), 0);
  const totalUnits = scoped.reduce((s, o) => s + orderUnits(o), 0);
  const avgTicket = scoped.length ? totalRev / scoped.length : 0;
  const doneCount = scoped.filter((o) => o.status === "entregado" || o.status === "enviado").length;
  const fulfillmentScore = scoped.length ? Math.round((doneCount / scoped.length) * 100) : 0;

  // Mini visualizations driven strictly by real orders
  const activeSeries = useMemo(() => {
    const byStatus = [
      scoped.filter((o) => o.status === "pendiente").reduce((s, o) => s + orderTotal(o), 0),
      scoped.filter((o) => o.status === "produccion").reduce((s, o) => s + orderTotal(o), 0),
      scoped.filter((o) => o.status === "listo").reduce((s, o) => s + orderTotal(o), 0),
    ];
    return byStatus;
  }, [scoped]);

  const recentRevBars = useMemo(() => {
    const now = new Date();
    return [3, 2, 1, 0].map((offset) => {
      const target = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      return scoped
        .filter((o) => {
          const d = getOrderDate(o);
          return d.getFullYear() === target.getFullYear() && d.getMonth() === target.getMonth();
        })
        .reduce((s, o) => s + orderTotal(o), 0);
    });
  }, [scoped]);

  const ticketBars = useMemo(() => {
    const recent = scoped.slice(0, 8).map((o) => orderTotal(o)).reverse();
    const maxT = Math.max(...recent, 1);
    const padded = [...Array(Math.max(0, 8 - recent.length)).fill(0), ...recent];
    return padded.map((v) => (v > 0 ? Math.max(0.15, v / maxT) : 0));
  }, [scoped]);

  const doExport = () => {
    const curYr = new Date().getFullYear();
    const rows: (string | number)[][] = [
      [storeName, "Reporte de Pedidos (COP)"],
      [],
      ["Orden", "Fecha", "Cliente", "Teléfono", "Ciudad", "Canal", "Entrega", "Estado", "Piezas", "Total COP"],
      ...scoped.map((o) => [
        o.id,
        getOrderDate(o).toLocaleDateString("es-CO"),
        o.customerName,
        o.shipping.phone,
        `${o.shipping.city}, ${o.shipping.department}`,
        o.channel === "web" ? "Catálogo web" : "Manual / Taller",
        o.deliveryType === "envio" ? `Envío (${o.shipping.carrier})` : "Recoge en taller",
        STATUS_LABEL[o.status],
        orderUnits(o),
        orderTotal(o),
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `pixel-cnc-pedidos-${curYr}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExported(true);
    window.setTimeout(() => setExported(false), 1600);
    toast("Reporte CSV exportado correctamente");
  };

  return (
    <div className="flex flex-col gap-4">
      <motion.div className="flex flex-wrap items-center justify-between gap-2.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <div className="max-sm:flex-1 max-sm:[&>div]:w-full">
          <Segmented tabs label="Origen del pedido" items={SCOPES} value={scope} onChange={setScope} />
        </div>
        <p className="cb-faint flex items-center gap-1.5 text-[12.5px] max-md:hidden">
          <Clock size={15} aria-hidden="true" />
          Resumen en vivo · {scoped.length} orden(es) reales
        </p>
        <div className="flex gap-2 max-sm:w-full">
          <button type="button" className="cb-btn max-sm:flex-1" onClick={doExport}>
            {exported ? <Check size={16} /> : <Download size={16} />}
            Exportar CSV
          </button>
          <button type="button" className="cb-btn cb-btn-ink max-sm:flex-1" onClick={onNewOrder}>
            <Plus size={16} />
            Nuevo pedido
          </button>
        </div>
      </motion.div>

      <div className="@container">
        <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
          <section aria-label="Indicadores de pedidos" className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 @[760px]:grid-cols-4">
            <KpiTile
              i={0}
              tone="sky"
              label="Pedidos activos"
              tip="Valor real en COP de las órdenes pendientes, en corte o listas por despachar."
              value={activeValue}
              format={cop}
              subText={`${openOrders.length} orden(es) en curso`}
              more="Gestionar pedidos"
              onMore={() => onGo("orders")}
            >
              <MiniBars values={activeSeries} delay={0.3} />
            </KpiTile>
            <KpiTile
              i={1}
              tone="mint"
              label="Total facturado"
              tip="Suma real de todos los pedidos registrados en este canal."
              value={totalRev}
              format={cop}
              subText={`${scoped.length} orden(es) registradas`}
              more="Ver historial"
              onMore={() => onGo("orders")}
            >
              <MiniBars values={recentRevBars} delay={0.35} />
            </KpiTile>
            <KpiTile
              i={2}
              tone="lemon"
              label="Piezas producidas"
              tip="Total real de unidades en tus pedidos actuales vs meta de 200 pzas."
              value={totalUnits}
              format={num}
              subText="meta 200 pzas"
              more="Ver catálogo"
              onMore={() => onGo("products")}
            >
              <MiniRing share={totalUnits / 200} delay={0.35} />
            </KpiTile>
            <KpiTile
              i={3}
              tone="coral"
              label="Ticket promedio"
              tip="Valor promedio real en COP por cada pedido recibido."
              value={avgTicket}
              format={cop}
              subText="promedio por orden"
              more="Ver clientes"
              onMore={() => onGo("customers")}
            >
              <Equaliser values={ticketBars} delay={0.35} />
            </KpiTile>
          </section>

          <Land
            i={1}
            className="cb-ocean col-span-12 flex flex-col p-5 max-sm:p-4 @[700px]:grid @[700px]:grid-cols-2 @[700px]:items-center @[700px]:gap-x-6 @[1100px]:col-span-4 @[1100px]:flex"
            label="Ritmo de producción"
          >
            <header className="mb-3.5 flex min-h-8 items-center @[700px]:col-span-2">
              <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
                Ritmo del taller <InfoDot text="Porcentaje real de pedidos enviados o entregados sobre el total registrado." />
              </h2>
            </header>
            <ProductionGauge score={fulfillmentScore} />
            <div className="flex flex-col @[1100px]:contents">
              <div className="mt-4 grid gap-1">
                <h3 className="text-sm font-semibold">
                  {scoped.length === 0
                    ? "Sin pedidos aún"
                    : openOrders.length <= 3
                      ? "Producción al día"
                      : "Cola de corte activa"}
                </h3>
                <p className="cb-muted text-[12.5px]">
                  {openOrders.length} orden(es) pendientes de corte o despacho y {doneCount} completadas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onGo("orders")}
                className="mt-auto inline-flex items-center gap-1.5 self-start pt-3.5 text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current"
              >
                Abrir cola de pedidos
              </button>
            </div>
          </Land>

          <Land i={2} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-8" label="Facturación mensual">
            <RevenueChart orders={scoped} />
          </Land>

          <Land i={3} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-7" label="Pedidos por horario">
            <OrderDemandHeatmap orders={scoped} />
          </Land>

          <Land i={4} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-5" label="Distribución por categoría">
            <CategoryDonut orders={scoped} />
          </Land>
        </div>
      </div>
    </div>
  );
}

/* ── View 2: Pedidos (Orders Queue + Label Quick Trigger) ──────────────── */
type OrderTab = "all" | OrderStatus;
const ORDER_TABS: { id: OrderTab; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "pendiente", label: "Pendiente" },
  { id: "produccion", label: "En corte" },
  { id: "listo", label: "Listo" },
  { id: "enviado", label: "Enviado" },
  { id: "entregado", label: "Entregado" },
];

function OrdersView({
  orders,
  onOpen,
  onEdit,
  onLabel,
  onAskDelete,
  onNewOrder,
}: {
  orders: Order[];
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onLabel: (id: string) => void;
  onAskDelete: (order: Order) => void;
  onNewOrder: () => void;
}) {
  const [tab, setTab] = useState<OrderTab>("all");
  const [ch, setCh] = useState<Scope>("all");
  const [q, setQ] = useState("");

  const counts = useMemo(() => {
    const c: Partial<Record<OrderTab, number>> = { all: orders.length };
    FLOW.forEach((s) => {
      c[s] = orders.filter((o) => o.status === s).length;
    });
    return c;
  }, [orders]);

  const shown = orders.filter(
    (o) =>
      (tab === "all" || o.status === tab) &&
      (ch === "all" || o.channel === ch) &&
      (!q.trim() ||
        `${o.id} ${o.customerName} ${o.shipping.city} ${o.shipping.phone}`
          .toLowerCase()
          .includes(q.trim().toLowerCase().replace(/^#/, ""))),
  );

  const open = orders.filter(isOpenOrder);
  const readyShip = orders.filter((o) => o.status === "listo" && o.deliveryType === "envio").length;
  const totalRev = orders.reduce((s, o) => s + orderTotal(o), 0);

  const stats = [
    { label: "Pedidos abiertos", value: open.length, f: num, meta: `${cop(open.reduce((s, o) => s + orderTotal(o), 0))} en proceso` },
    { label: "Listos para envío", value: readyShip, f: num, meta: "Con etiqueta lista para imprimir" },
    { label: "Facturado total", value: totalRev, f: cop, meta: `${orders.length} órdenes` },
    { label: "Ticket promedio", value: totalRev / Math.max(1, orders.length), f: cop, meta: "Catálogo web y manual" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Resumen de pedidos" className="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            className={`${i === 0 ? "cb-tile cb-sky" : "cb-pane"} grid min-w-0 content-start gap-1.5 rounded-[22px] px-5 py-[18px] max-sm:p-4`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EXPO, delay: 0.06 + i * 0.05 }}
          >
            <p className="cb-muted text-[12.5px] font-semibold">{s.label}</p>
            <p className="text-[24px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[20px]">
              <Count value={s.value} format={s.f} duration={0.9} />
            </p>
            <p className="cb-faint truncate text-[12px]">{s.meta}</p>
          </motion.div>
        ))}
      </section>

      <div className="grid gap-3">
        <div className="cb-noscroll -m-[3px] overflow-x-auto p-[3px]">
          <div className="min-w-max">
            <Segmented tabs label="Estado del pedido" items={ORDER_TABS} value={tab} onChange={setTab} counts={counts} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Origen">
            {([
              ["all", "Todos"],
              ["web", "Catálogo web"],
              ["manual", "Manual / Taller"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={ch === id}
                onClick={() => setCh(id)}
                className={`h-8 rounded-full px-[13px] text-[12.5px] font-semibold transition-colors ${
                  ch === id
                    ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                    : "cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="relative ml-auto min-w-0 flex-[1_1_200px] sm:max-w-[280px]">
            <span className="sr-only">Buscar pedidos</span>
            <Search size={16} className="cb-faint pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              className="cb-input rounded-full pl-9 max-md:text-base"
              placeholder="Orden, cliente, tel. o ciudad"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <button type="button" className="cb-btn cb-btn-ink" onClick={onNewOrder}>
            <Plus size={16} /> Nuevo pedido
          </button>
        </div>
      </div>

      <Land i={2} className="cb-pane overflow-hidden" label="Lista de pedidos">
        <div className="cb-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                <th className="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3 font-semibold max-sm:pl-4">Orden</th>
                <th className="whitespace-nowrap border-b border-[var(--cb-line)] px-3 py-2.5 font-semibold">Cliente</th>
                <th className="whitespace-nowrap border-b border-[var(--cb-line)] px-3 py-2.5 font-semibold max-lg:hidden">Origen</th>
                <th className="whitespace-nowrap border-b border-[var(--cb-line)] px-3 py-2.5 font-semibold max-md:hidden">Entrega</th>
                <th className="whitespace-nowrap border-b border-[var(--cb-line)] px-3 py-2.5 text-right font-semibold">Total</th>
                <th className="whitespace-nowrap border-b border-[var(--cb-line)] px-3 py-2.5 font-semibold max-sm:hidden">Estado</th>
                <th className="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-2 pr-5 text-right font-semibold max-sm:pr-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => onOpen(o.id)}
                  className="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0"
                >
                  <td className="h-[54px] whitespace-nowrap py-1.5 pl-5 pr-3 font-semibold max-sm:pl-4">
                    <div>{o.id}</div>
                    <small className="cb-faint text-[11px] font-normal">{relTime(o.placed)}</small>
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5">
                    <span className="flex items-center gap-2.5 leading-[1.3]">
                      <Avatar initials={initialsOf(o.customerName)} hue={o.hue} size={30} />
                      <span className="min-w-0">
                        <b className="block max-w-[190px] truncate font-semibold">{o.customerName}</b>
                        <small className="cb-faint block text-xs">
                          {o.shipping.city} · {o.shipping.phone}
                        </small>
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5 max-lg:hidden">
                    <span className="cb-muted inline-flex items-center gap-1.5 text-xs">
                      {o.channel === "web" ? <Globe size={14} /> : <Store size={14} />}
                      {o.channel === "web" ? "Catálogo web" : "Manual"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5 max-md:hidden">
                    <span className="cb-muted inline-flex items-center gap-1.5 text-xs">
                      {o.deliveryType === "envio" ? <Truck size={14} /> : <Package size={14} />}
                      {o.deliveryType === "envio" ? o.shipping.carrier : "Taller"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5 text-right font-semibold">
                    {cop(orderTotal(o))}
                    <span className="cb-faint block text-[11px] font-normal">{orderUnits(o)} pza(s)</span>
                    {o.lines.some((l) => l.unitPrice === 0) && (
                      <span className="mt-0.5 inline-block rounded-full bg-[var(--cb-warn-soft)] px-1.5 py-px text-[10px] font-bold text-[var(--cb-warn)]">
                        Por cotizar
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5 max-sm:hidden">
                    <StatusDot s={o.status} />
                  </td>
                  <td className="whitespace-nowrap py-1.5 pl-2 pr-5 text-right max-sm:pr-3" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        className="cb-btn cb-btn-sm px-2.5"
                        title={`Editar precios y factura de ${o.id}`}
                        aria-label={`Editar pedido ${o.id}`}
                        onClick={() => onEdit(o.id)}
                      >
                        <Pencil size={14} />
                        <span className="max-md:hidden">Editar</span>
                      </button>
                      <button
                        type="button"
                        className="cb-btn cb-btn-sm"
                        title="Generar etiqueta de envío"
                        onClick={() => onLabel(o.id)}
                      >
                        <Printer size={14} />
                        <span className="max-sm:hidden">Etiqueta</span>
                      </button>
                      <button
                        type="button"
                        className="cb-btn cb-btn-ghost cb-btn-sm px-2 text-[var(--cb-down)]"
                        title={`Eliminar pedido ${o.id}`}
                        aria-label={`Eliminar pedido ${o.id}`}
                        onClick={() => onAskDelete(o)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length && (
            <div className="cb-muted grid place-items-center gap-1.5 px-4 py-14 text-center">
              <b className="font-semibold text-[var(--cb-text)]">No hay pedidos con este filtro</b>
              <span>Prueba otro estado o registra un nuevo pedido manual.</span>
            </div>
          )}
        </div>
      </Land>
    </div>
  );
}

/* ── View 3: Clientes (Shipping Directory + Quick Label) ───────────────── */
function CustomersView({
  customers,
  orders,
  onSelectCustomer,
  onNewCustomer,
  onNewOrderFor,
}: {
  customers: CustomerProfile[];
  orders: Order[];
  onSelectCustomer: (c: CustomerProfile) => void;
  onNewCustomer: () => void;
  onNewOrderFor: (c: CustomerProfile) => void;
}) {
  const [q, setQ] = useState("");
  const [seg, setSeg] = useState<"Todos" | CustomerProfile["segment"]>("Todos");

  const enriched = useMemo(
    () =>
      customers.map((c) => {
        const list = orders.filter((o) => o.customerId === c.id);
        return {
          ...c,
          orderCount: list.length,
          totalSpent: list.reduce((s, o) => s + orderTotal(o), 0),
        };
      }),
    [customers, orders],
  );

  const filtered = enriched.filter(
    (c) =>
      (seg === "Todos" || c.segment === seg) &&
      (!q.trim() || `${c.fullName} ${c.phone} ${c.city} ${c.documentId}`.toLowerCase().includes(q.trim().toLowerCase())),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {(["Todos", "Detal", "Mayorista", "Empresa / Iglesia"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSeg(s)}
              className={`h-8 rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
                seg === s
                  ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                  : "cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <label className="relative ml-auto min-w-0 flex-[1_1_200px] sm:max-w-[280px]">
          <span className="sr-only">Buscar cliente</span>
          <Search size={16} className="cb-faint pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2" />
          <input className="cb-input rounded-full pl-9" placeholder="Nombre, teléfono, NIT o ciudad" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button type="button" className="cb-btn cb-btn-ink" onClick={onNewCustomer}>
          <UserPlus size={15} /> Nuevo cliente
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((c) => (
          <motion.article
            key={c.id}
            className="cb-pane flex cursor-pointer flex-col gap-3 p-4 transition-transform hover:-translate-y-0.5"
            onClick={() => onSelectCustomer(c)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar initials={initialsOf(c.fullName)} hue={c.hue} size={40} />
                <div className="min-w-0">
                  <h3 className="truncate text-[15px] font-bold">{c.fullName}</h3>
                  <p className="cb-faint truncate text-xs">{c.documentId || "Sin documento registrado"}</p>
                </div>
              </div>
              <span className="cb-well rounded-full px-2.5 py-0.5 text-[11px] font-semibold">{c.segment}</span>
            </div>

            <div className="cb-muted grid gap-1 text-[12.5px]">
              <p className="flex items-center gap-1.5">
                <Phone size={13} className="flex-none" /> {c.phone}
              </p>
              <p className="flex items-center gap-1.5 truncate">
                <MapPin size={13} className="flex-none" /> {c.address}
                {c.neighborhood ? `, ${c.neighborhood}` : ""} — {c.city}, {c.department}
              </p>
            </div>

            <div className="mt-auto flex items-center justify-between border-t border-[var(--cb-line)] pt-2.5 text-xs">
              <span>
                <b>{c.orderCount}</b> pedido(s) · <b>{cop(c.totalSpent)}</b>
              </span>
              <button
                type="button"
                className="cb-btn cb-btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onNewOrderFor(c);
                }}
              >
                <Plus size={13} /> Pedido
              </button>
            </div>
          </motion.article>
        ))}
      </div>
    </div>
  );
}

/* ── View 4: Ajustes (Remitente etiquetas + Apariencia + Catálogo base) ── */
const PALETTE_OPTS: { id: CorbelPalette; label: string; sw: string[] }[] = [
  { id: "mono", label: "Mono", sw: ["#121212", "#ffffff", "#e2e2de", "#a6a6a1"] },
  { id: "pastel", label: "Pastel", sw: ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"] },
  { id: "ocean", label: "Ocean", sw: ["#173f5f", "#9fcbef", "#9fdce0", "#8fc6d6"] },
  { id: "sage", label: "Sage", sw: ["#234a3a", "#bfe0c4", "#ece2a8", "#e9c9a7"] },
];

function SettingsView({
  sender,
  onSaveSender,
  adminAuth,
  onSaveAuth,
  products,
  onUpdatePrice,
  theme,
  palette,
  onTheme,
  onPalette,
  onResetDemo,
  cloudStatus,
  adminEmail,
  ordersCount,
  cloudSyncing,
  onSyncCloud,
  onSeedDemoOrdersCloud,
  pushPermission,
  pushEndpoint,
  pushDevices,
  pushTableMissing,
  pushServerConfig,
  pushBusy,
  soundEnabled,
  onEnablePush,
  onDisablePush,
  onTestPush,
  onRemovePushDevice,
  onToggleSound,
  toast,
}: {
  sender: SenderConfig;
  onSaveSender: (s: SenderConfig) => void;
  adminAuth: AdminAuthConfig;
  onSaveAuth: (a: AdminAuthConfig) => void;
  products: CatalogProduct[];
  onUpdatePrice: (id: string, price: number, wholesalePrice?: number) => void;
  theme: CorbelTheme;
  palette: CorbelPalette;
  onTheme: (t: CorbelTheme, el?: HTMLElement | null) => void;
  onPalette: (p: CorbelPalette) => void;
  onResetDemo: () => void;
  cloudStatus: CloudStatus;
  adminEmail?: string;
  ordersCount: number;
  cloudSyncing: boolean;
  onSyncCloud: () => void;
  onSeedDemoOrdersCloud: () => void;
  pushPermission: NotificationPermissionState;
  pushEndpoint: string | null;
  pushDevices: PushDeviceRecord[];
  pushTableMissing: boolean;
  pushServerConfig: PushServerConfig | null;
  pushBusy: boolean;
  soundEnabled: boolean;
  onEnablePush: () => void;
  onDisablePush: () => void;
  onTestPush: () => void;
  onRemovePushDevice: (endpoint: string) => void;
  onToggleSound: (enabled: boolean) => void;
  toast: (t: string) => void;
}) {
  const cloudMode = isSupabaseConfigured();
  const [draft, setDraft] = useState<SenderConfig>(sender);
  const [authDraft, setAuthDraft] = useState<AdminAuthConfig>(adminAuth);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPass, setSavingPass] = useState(false);
  const [iosNeedsHomeScreen, setIosNeedsHomeScreen] = useState(false);
  const [sessionInfo, setSessionInfo] = useState<{ mode: "7days" | "tab" | "none"; remainingDays: number }>({
    mode: "none",
    remainingDays: 0,
  });

  useEffect(() => {
    setIosNeedsHomeScreen(isIosDevice() && !isStandalonePwa());
    setSessionInfo(getAdminSessionExpiryInfo());
  }, []);

  const deviceActive = pushPermission === "granted" && (Boolean(pushEndpoint) || !cloudMode);
  const bgPushReady = Boolean(pushEndpoint) && !pushTableMissing && (!pushServerConfig?.reachable || pushServerConfig.pushConfigured);

  useEffect(() => setDraft(sender), [sender]);
  useEffect(() => setAuthDraft(adminAuth), [adminAuth]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(sender);
  const authDirty = JSON.stringify(authDraft) !== JSON.stringify(adminAuth);

  const handleUpdateCloudPass = async () => {
    if (newPassword.length < 6) {
      toast("La contraseña debe tener al menos 6 caracteres");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast("Las contraseñas no coinciden");
      return;
    }
    setSavingPass(true);
    const res = await updateSupabaseAdminPassword(newPassword);
    setSavingPass(false);
    if (res.ok) {
      setNewPassword("");
      setConfirmPassword("");
      toast("Contraseña de Supabase actualizada");
    } else {
      toast(res.error || "No se pudo actualizar la contraseña");
    }
  };

  return (
    <div className="grid gap-4 pb-6">
      {/* Estado de base de datos Supabase */}
      <section className="cb-pane grid gap-3.5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`grid h-10 w-10 flex-none place-items-center rounded-2xl ${
                cloudStatus === "connected"
                  ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"
                  : cloudStatus === "schema-missing"
                    ? "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]"
                    : "cb-well cb-muted"
              }`}
            >
              {cloudStatus === "connected" ? <Cloud size={18} /> : cloudStatus === "schema-missing" ? <Database size={18} /> : <CloudOff size={18} />}
            </span>
            <div>
              <h2 className="text-[16px] font-semibold leading-tight">
                {cloudStatus === "connected"
                  ? "Base de datos Supabase conectada en vivo"
                  : cloudStatus === "schema-missing"
                    ? "Supabase conectado — falta ejecutar schema.sql"
                    : "Almacenamiento local del navegador"}
              </h2>
              <p className="cb-faint mt-0.5 text-[12.5px]">
                {cloudStatus === "connected"
                  ? `Pedidos, clientes y fotos protegidos con RLS · Sesión: ${adminEmail || "Administrador"}`
                  : cloudStatus === "schema-missing"
                    ? "Copia y ejecuta el archivo supabase/schema.sql en el SQL Editor de tu proyecto Supabase."
                    : "Configura las variables NEXT_PUBLIC_SUPABASE_* para sincronizar entre dispositivos."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {cloudMode && (
              <button type="button" className="cb-btn cb-btn-sm" onClick={onSyncCloud} disabled={cloudSyncing}>
                <RefreshCw size={14} className={cloudSyncing ? "animate-spin" : ""} />
                {cloudSyncing ? "Sincronizando..." : "Sincronizar"}
              </button>
            )}
            {cloudStatus === "connected" && ordersCount === 0 && (
              <button type="button" className="cb-btn cb-btn-sm cb-btn-ink" onClick={onSeedDemoOrdersCloud}>
                <Plus size={14} /> Cargar pedidos de ejemplo
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Notificaciones Push (Celular Android/iPhone y PC Barra de Tareas) */}
      <section className="cb-pane grid gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`grid h-10 w-10 flex-none place-items-center rounded-2xl ${
                deviceActive
                  ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"
                  : pushPermission === "denied"
                    ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]"
                    : "cb-well cb-muted"
              }`}
            >
              {deviceActive ? <BellRing size={18} /> : pushPermission === "denied" ? <BellOff size={18} /> : <Bell size={18} />}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[16px] font-semibold leading-tight">
                  Notificaciones Push (Celular y barra de tareas PC)
                </h2>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    bgPushReady
                      ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"
                      : pushPermission === "granted"
                        ? "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]"
                        : pushPermission === "denied"
                          ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]"
                          : "cb-well cb-muted"
                  }`}
                >
                  {bgPushReady
                    ? "Push activo en segundo plano"
                    : pushPermission === "granted"
                      ? "Alertas activas en navegador"
                      : pushPermission === "denied"
                        ? "Bloqueadas en navegador"
                        : "Sin activar"}
                </span>
              </div>
              <p className="cb-faint mt-0.5 text-[12.5px]">
                Recibe alertas instantáneas cuando entre un pedido nuevo en tu celular (pantalla bloqueada o barra de estado) y en Windows/Mac (barra de tareas y centro de notificaciones).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!deviceActive ? (
              <button
                type="button"
                className="cb-btn cb-btn-sm cb-btn-ink"
                onClick={onEnablePush}
                disabled={pushBusy || iosNeedsHomeScreen}
              >
                <BellRing size={14} />
                {pushBusy ? "Activando..." : "Activar en este dispositivo"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="cb-btn cb-btn-sm cb-btn-ink"
                  onClick={onTestPush}
                  disabled={pushBusy}
                >
                  <Send size={14} />
                  {pushBusy ? "Enviando..." : "Probar notificación ahora"}
                </button>
                <button
                  type="button"
                  className="cb-btn cb-btn-sm"
                  onClick={onDisablePush}
                  disabled={pushBusy}
                >
                  <BellOff size={14} /> Desactivar aquí
                </button>
              </>
            )}
          </div>
        </div>

        {iosNeedsHomeScreen && (
          <div className="rounded-2xl bg-[var(--cb-warn-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--cb-warn)]">
            <b>¿Estás en iPhone o iPad?</b> Apple requiere instalar la web como app para recibir Push: toca el botón{" "}
            <b>Compartir</b> en Safari → <b>&ldquo;Añadir a pantalla de inicio&rdquo;</b> y ábrela desde el ícono PIXEL CNC.
          </div>
        )}

        {pushTableMissing && (
          <div className="rounded-2xl bg-[var(--cb-warn-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--cb-warn)]">
            <b>Falta crear la tabla de Push en Supabase:</b> ejecuta{" "}
            <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">supabase/push_notifications.sql</code>{" "}
            en <b>Supabase → SQL Editor → Run</b> para guardar dispositivos y enviar alertas con la app cerrada.
          </div>
        )}

        {!pushTableMissing && pushServerConfig?.reachable && !pushServerConfig.pushConfigured && (
          <div className="rounded-2xl bg-[var(--cb-warn-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--cb-warn)]">
            <b>Casi listo para Push con el navegador cerrado:</b> agrega en Cloudflare (<b>pixel-cnc → Settings → Variables and secrets</b>) los secretos faltantes:{" "}
            <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">
              {pushServerConfig.missingSecrets.join(", ")}
            </code>
            . Mientras tanto, las alertas en la barra de tareas ya funcionan con el panel abierto o minimizado.
          </div>
        )}

        {/* Sonido de timbre en el taller */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cb-line)] pt-3.5">
          <div className="flex items-center gap-2.5">
            {soundEnabled ? <Volume2 size={17} className="cb-muted" /> : <VolumeX size={17} className="cb-faint" />}
            <div>
              <b className="block text-[13.5px] font-semibold">Sonido de alerta en el taller</b>
              <small className="cb-faint text-xs">Reproduce un timbre suave cada vez que entra un pedido nuevo.</small>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="cb-btn cb-btn-sm cb-btn-ghost"
              onClick={() => playOrderChime()}
            >
              Probar sonido
            </button>
            <Segmented<"on" | "off">
              small
              label="Sonido de alerta"
              items={[
                { id: "on", label: "Activo" },
                { id: "off", label: "Silencio" },
              ]}
              value={soundEnabled ? "on" : "off"}
              onChange={(v) => onToggleSound(v === "on")}
            />
          </div>
        </div>

        {/* Lista de dispositivos conectados */}
        {pushDevices.length > 0 && (
          <div className="grid gap-2 border-t border-[var(--cb-line)] pt-3.5">
            <p className="cb-muted text-xs font-semibold">
              Dispositivos vinculados para recibir pedidos ({pushDevices.length})
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {pushDevices.map((d) => {
                const isMobile = /Android|iPhone|iPad|Celular/i.test(`${d.deviceLabel} ${d.userAgent}`);
                const isThisDevice = Boolean(pushEndpoint && d.endpoint === pushEndpoint);
                return (
                  <div
                    key={d.endpoint}
                    className="cb-well flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-xs"
                  >
                    <span className="grid h-8 w-8 flex-none place-items-center rounded-xl bg-[var(--cb-surface)] text-[var(--cb-text)]">
                      {isMobile ? <Smartphone size={15} /> : <Laptop size={15} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <b className="truncate font-semibold">{d.deviceLabel}</b>
                        {isThisDevice && (
                          <span className="rounded-full bg-[var(--cb-up-soft)] px-1.5 py-px text-[10px] font-bold text-[var(--cb-up)]">
                            Este equipo
                          </span>
                        )}
                      </div>
                      <small className="cb-faint block truncate text-[11px]">
                        Activo · {d.updatedAt ? new Date(d.updatedAt).toLocaleDateString("es-CO") : "Hoy"}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="cb-btn cb-btn-ghost cb-btn-sm px-2 text-[var(--cb-down)]"
                      title="Desvincular este dispositivo"
                      aria-label={`Desvincular ${d.deviceLabel}`}
                      onClick={() => onRemovePushDevice(d.endpoint)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Remitente para etiquetas de envío */}
      <section className="cb-pane grid gap-4 p-5">
        <header>
          <h2 className="text-[17px] font-semibold">Datos del remitente (Etiquetas de envío)</h2>
          <p className="cb-faint text-[13px]">Esta información aparece automáticamente como remitente en cada etiqueta que imprimas.</p>
        </header>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1">
            <span className="cb-muted text-xs font-semibold">Nombre del taller</span>
            <input className="cb-input" value={draft.storeName} onChange={(e) => setDraft({ ...draft, storeName: e.target.value })} />
          </label>
          <label className="grid gap-1">
            <span className="cb-muted text-xs font-semibold">Responsable / Propietario</span>
            <input className="cb-input" value={draft.ownerName} onChange={(e) => setDraft({ ...draft, ownerName: e.target.value })} />
          </label>
          <label className="grid gap-1">
            <span className="cb-muted text-xs font-semibold">Cédula o NIT</span>
            <input className="cb-input" value={draft.documentId} onChange={(e) => setDraft({ ...draft, documentId: e.target.value })} />
          </label>
          <label className="grid gap-1">
            <span className="cb-muted text-xs font-semibold">WhatsApp / Teléfono</span>
            <input className="cb-input" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
          </label>
          <label className="grid gap-1 sm:col-span-2">
            <span className="cb-muted text-xs font-semibold">Dirección del taller</span>
            <input className="cb-input" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
          </label>
          <label className="grid gap-1">
            <span className="cb-muted text-xs font-semibold">Departamento</span>
            <select
              className="cb-input"
              value={normalizeDepartmentName(draft.department)}
              onChange={(e) => {
                const nextDept = e.target.value;
                setDraft({ ...draft, department: nextDept, city: getCapitalForDepartment(nextDept) });
              }}
            >
              {COLOMBIA_DEPARTMENTS.map((d) => (
                <option key={d.code} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            <span className="cb-muted text-xs font-semibold">Ciudad / Municipio</span>
            <select
              className="cb-input"
              value={normalizeCityForDepartment(draft.department, draft.city)}
              onChange={(e) => setDraft({ ...draft, city: e.target.value })}
            >
              {getCitiesForDepartment(draft.department).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 sm:col-span-2">
            <span className="cb-muted text-xs font-semibold">Transportadora predeterminada</span>
            <select
              className="cb-input"
              value={draft.defaultCarrier}
              onChange={(e) => setDraft({ ...draft, defaultCarrier: e.target.value })}
            >
              {CARRIERS.filter((c) => c !== "Recoge en taller").map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
        {dirty && (
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="cb-btn cb-btn-ghost" onClick={() => setDraft(sender)}>
              Descartar
            </button>
            <button
              type="button"
              className="cb-btn cb-btn-ink"
              onClick={() => {
                onSaveSender(draft);
                toast("Datos del remitente actualizados");
              }}
            >
              Guardar datos
            </button>
          </div>
        )}
      </section>

      {/* Apariencia (Corbel theme & palettes) */}
      <section className="cb-pane grid gap-4 p-5">
        <header>
          <h2 className="text-[17px] font-semibold">Apariencia del panel</h2>
          <p className="cb-faint text-[13px]">Se aplica de inmediato en este dispositivo.</p>
        </header>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <b className="block font-semibold">Tema</b>
            <small className="cb-faint text-xs">Claro para luz de día, oscuro para trabajo nocturno.</small>
          </div>
          <Segmented<CorbelTheme>
            items={[
              { id: "light", label: "Claro" },
              { id: "dark", label: "Oscuro" },
            ]}
            value={theme}
            label="Tema"
            onChange={(t) => onTheme(t, document.activeElement instanceof HTMLElement ? document.activeElement : null)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cb-line)] pt-4">
          <div>
            <b className="block font-semibold">Paleta de color</b>
            <small className="cb-faint text-xs">Los colores de estado siempre mantienen su significado.</small>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:grid-cols-4">
            {PALETTE_OPTS.map((p) => {
              const on = p.id === palette;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onPalette(p.id)}
                  className={`flex items-center gap-2 rounded-[14px] p-2 pr-3 text-[13px] font-semibold ${
                    on
                      ? "bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1.5px_var(--cb-text)]"
                      : "bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)]"
                  }`}
                >
                  <span className="grid h-7 w-7 flex-none grid-cols-2 overflow-hidden rounded-[8px]">
                    {p.sw.map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Seguridad de acceso al Panel Admin */}
      <section className="cb-pane grid gap-4 p-5">
        <header className="flex items-center gap-2">
          <KeyRound size={17} className="cb-muted" />
          <div>
            <h2 className="text-[17px] font-semibold">Seguridad de acceso (Login)</h2>
            <p className="cb-faint text-[13px]">
              {cloudMode
                ? `Acceso protegido con Supabase Authentication (${adminEmail || "usuario verificado"})${
                    sessionInfo.mode === "7days"
                      ? ` · Sesión activa en este equipo (vence en ${sessionInfo.remainingDays} día(s))`
                      : sessionInfo.mode === "tab"
                        ? " · Sesión temporal (se cierra al salir)"
                        : ""
                  }.`
                : "Usuario y contraseña requeridos para entrar al panel administrativo."}
            </p>
          </div>
        </header>
        {cloudMode ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Nueva contraseña (mín. 6 caracteres)</span>
                <input
                  type="password"
                  className="cb-input"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </label>
              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Confirmar nueva contraseña</span>
                <input
                  type="password"
                  className="cb-input"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </label>
            </div>
            {(newPassword || confirmPassword) && (
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="cb-btn cb-btn-ghost"
                  onClick={() => {
                    setNewPassword("");
                    setConfirmPassword("");
                  }}
                >
                  Cancelar
                </button>
                <button type="button" className="cb-btn cb-btn-ink" disabled={savingPass} onClick={handleUpdateCloudPass}>
                  {savingPass ? "Guardando..." : "Actualizar contraseña"}
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Usuario administrador</span>
                <input
                  className="cb-input"
                  value={authDraft.username}
                  onChange={(e) => setAuthDraft({ ...authDraft, username: e.target.value })}
                />
              </label>
              <label className="grid gap-1">
                <span className="cb-muted text-xs font-semibold">Contraseña</span>
                <input
                  type="text"
                  className="cb-input"
                  value={authDraft.password}
                  onChange={(e) => setAuthDraft({ ...authDraft, password: e.target.value })}
                />
              </label>
            </div>
            {authDirty && (
              <div className="flex justify-end gap-2">
                <button type="button" className="cb-btn cb-btn-ghost" onClick={() => setAuthDraft(adminAuth)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="cb-btn cb-btn-ink"
                  onClick={() => {
                    if (!authDraft.username.trim() || !authDraft.password.trim()) {
                      toast("Usuario y contraseña no pueden quedar vacíos");
                      return;
                    }
                    onSaveAuth({ username: authDraft.username.trim(), password: authDraft.password.trim() });
                    toast("Credenciales de acceso actualizadas");
                  }}
                >
                  Guardar acceso
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Precios base de productos (para pedidos manuales) */}
      <section className="cb-pane grid gap-3 p-5">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-semibold">Lista de precios base PIXEL CNC</h2>
            <p className="cb-faint text-[13px]">Usada automáticamente al crear pedidos manuales con cálculo mayorista.</p>
          </div>
          {cloudStatus !== "connected" && (
            <button type="button" className="cb-btn cb-btn-sm" onClick={onResetDemo}>
              <RotateCcw size={14} /> Restablecer datos iniciales
            </button>
          )}
        </header>
        <div className="grid gap-2 sm:grid-cols-2">
          {products.map((p) => (
            <div key={p.id} className="cb-well flex items-center gap-3 rounded-2xl p-2.5">
              <img src={p.image} alt={p.name} className="h-12 w-12 flex-none rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[13px] font-semibold">{p.name}</b>
                <small className="cb-faint block text-[11.5px]">
                  {p.category} · Detal {cop(p.price)}
                  {p.wholesalePrice ? ` · ${p.minWholesale}+: ${cop(p.wholesalePrice)}` : ""}
                </small>
              </div>
              <input
                type="number"
                step={500}
                className="cb-input h-8 w-24 px-2 text-right text-xs font-semibold"
                value={p.price}
                aria-label={`Precio detal de ${p.name}`}
                onChange={(e) => onUpdatePrice(p.id, Math.max(0, Number(e.target.value) || 0), p.wholesalePrice)}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ── Sliding Drawer Shell & Order Detail Sheet ─────────────────────────── */
function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div
            className="absolute inset-0 bg-[rgba(14,24,32,.28)] backdrop-blur-[6px] [.cb[data-theme=dark]_&]:bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            className="cb-float absolute bottom-3 right-3 top-3 flex w-[min(470px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] max-sm:inset-0 max-sm:w-full max-sm:rounded-none"
            initial={{ x: "105%" }}
            animate={{ x: 0 }}
            exit={{ x: "105%" }}
            transition={{ duration: 0.48, ease: EXPO }}
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--cb-line)] px-[22px] py-5">
              <h2 className="text-[20px] font-bold tracking-[-0.02em]">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="cb-muted ml-auto grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cb-well)]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="cb-scroll grid flex-1 content-start gap-[18px] overflow-y-auto p-[22px]">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--cb-line)] px-[22px] py-3.5">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface EditableOrderLine {
  productKey: string; // "" for custom service / quote
  name: string;
  category: ProductCategory;
  qty: number;
  unitPrice: number;
  customNote: string;
  hue: number;
}

function resolveLinePickerKey(line: OrderLine, products: CatalogProduct[]): string {
  if (!line.productId) return "";
  const p = products.find((x) => x.id === line.productId);
  if (!p) return "";
  if (p.variants && p.variants.length > 0) {
    const matchedVar = p.variants.find((v) => line.name.includes(v.label));
    if (matchedVar) return `${p.id}::${matchedVar.id}`;
  }
  return p.id;
}

function OrderSheet({
  order,
  products,
  categories,
  originCity = "Girón",
  originDepartment = "Santander",
  initialEditing = false,
  onClose,
  onAdvance,
  onTogglePaid,
  onSaveOrder,
  onOpenLabel,
  onAskDelete,
}: {
  order: Order | null;
  products: CatalogProduct[];
  categories: string[];
  originCity?: string;
  originDepartment?: string;
  initialEditing?: boolean;
  onClose: () => void;
  onAdvance: (id: string) => void;
  onTogglePaid: (id: string) => void;
  onSaveOrder: (updated: Order) => void;
  onOpenLabel: (id: string) => void;
  onAskDelete: (order: Order) => void;
}) {
  const reach = order ? FLOW.indexOf(order.status) : 0;
  const next = order ? FLOW[reach + 1] : undefined;

  const [editing, setEditing] = useState(false);
  const [draftLines, setDraftLines] = useState<EditableOrderLine[]>([]);
  const [draftDeliveryType, setDraftDeliveryType] = useState<DeliveryType>("envio");
  const [draftShippingCost, setDraftShippingCost] = useState(0);
  const [draftPaymentMethod, setDraftPaymentMethod] = useState(PAYMENTS[0] ?? "Nequi");
  const [draftPaymentPaid, setDraftPaymentPaid] = useState(false);
  const [draftShipping, setDraftShipping] = useState<Order["shipping"] | null>(null);
  const [editErr, setEditErr] = useState("");
  const [editShipQuotes, setEditShipQuotes] = useState<CarrierQuote[]>([]);
  const [editShipLoading, setEditShipLoading] = useState(false);
  const [editShipMsg, setEditShipMsg] = useState("");
  const lastOpenedKeyRef = useRef<string | null>(null);

  const populateDraft = useCallback(
    (target: Order) => {
      setDraftLines(
        target.lines.map((l) => ({
          productKey: resolveLinePickerKey(l, products),
          name: l.name,
          category: l.category,
          qty: Math.max(1, l.qty),
          unitPrice: Math.max(0, l.unitPrice),
          customNote: l.customNote || "",
          hue: l.hue ?? 200,
        })),
      );
      setDraftDeliveryType(target.deliveryType);
      setDraftShippingCost(target.shippingCost);
      setDraftPaymentMethod(target.paymentMethod || PAYMENTS[0] || "Nequi");
      setDraftPaymentPaid(target.paymentPaid);
      setDraftShipping({ ...target.shipping });
      setEditErr("");
      setEditShipQuotes([]);
      setEditShipMsg("");
    },
    [products],
  );

  useEffect(() => {
    if (!order) {
      lastOpenedKeyRef.current = null;
      setEditing(false);
      setEditErr("");
      return;
    }
    const openKey = `${order.id}:${initialEditing ? "edit" : "view"}`;
    if (lastOpenedKeyRef.current !== openKey) {
      lastOpenedKeyRef.current = openKey;
      populateDraft(order);
      setEditing(Boolean(initialEditing));
    }
  }, [order, initialEditing, populateDraft]);

  const startEditing = () => {
    if (!order) return;
    populateDraft(order);
    setEditing(true);
  };

  const resolvePickerKey = (key: string) => {
    const [pId, vId] = key.split("::");
    const p = products.find((x) => x.id === pId);
    const v = vId ? p?.variants?.find((x) => x.id === vId) : undefined;
    return { p, v };
  };

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(["Trabajo a medida", ...categories]);
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    for (const l of draftLines) {
      if (l.category) set.add(l.category);
    }
    return Array.from(set);
  }, [categories, products, draftLines]);

  const updateDraftLine = (idx: number, patch: Partial<EditableOrderLine>) => {
    setDraftLines((prev) =>
      prev.map((ln, i) => {
        if (i !== idx) return ln;
        const updated = { ...ln, ...patch };
        if (patch.productKey !== undefined) {
          if (patch.productKey === "") {
            if (ln.productKey !== "") {
              updated.name = "";
              updated.category = "Trabajo a medida";
            }
          } else {
            const { p, v } = resolvePickerKey(patch.productKey);
            if (p) {
              updated.name = v ? `${p.name} — ${v.label}` : p.name;
              updated.category = p.category;
              updated.hue = p.hue;
              updated.unitPrice = unitPriceFor(p, updated.qty, v);
            }
          }
        }
        return updated;
      }),
    );
  };

  const addDraftCatalogLine = () => {
    const first = products[0];
    const firstVar = first?.variants?.[0];
    setDraftLines((prev) => [
      ...prev,
      {
        productKey: first ? (firstVar ? `${first.id}::${firstVar.id}` : first.id) : "",
        name: first ? (firstVar ? `${first.name} — ${firstVar.label}` : first.name) : "Servicio personalizado CNC",
        category: first?.category ?? "Letreros",
        qty: 1,
        unitPrice: first ? unitPriceFor(first, 1, firstVar) : 0,
        customNote: "",
        hue: first?.hue ?? 200,
      },
    ]);
  };

  const addDraftCustomLine = () => {
    setDraftLines((prev) => [
      ...prev,
      {
        productKey: "",
        name: "",
        category: "Trabajo a medida",
        qty: 1,
        unitPrice: 0,
        customNote: "",
        hue: 28,
      },
    ]);
  };

  const draftSubtotal = draftLines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const draftTotal = draftSubtotal + (draftDeliveryType === "envio" ? draftShippingCost : 0);

  const handleQuoteDraftShipping = async () => {
    if (!draftShipping?.city?.trim()) {
      setEditShipMsg("Escribe primero la ciudad de destino abajo.");
      return;
    }
    setEditShipLoading(true);
    setEditShipMsg("");
    const pkg = estimatePackageFromItems(
      draftLines.map((l) => ({ category: l.category, qty: l.qty, unitPrice: l.unitPrice })),
    );
    const res = await fetchLiveShippingQuotes({
      originCity,
      originDepartment,
      destinationCity: draftShipping.city.trim(),
      destinationDepartment: draftShipping.department || "Santander",
      weightKg: pkg.weightKg,
      lengthCm: pkg.lengthCm,
      widthCm: pkg.widthCm,
      heightCm: pkg.heightCm,
      declaredValue: Math.max(10000, draftSubtotal || pkg.declaredValue),
      items: draftLines.map((l) => ({
        productId: l.productKey ? l.productKey.split("::")[0] : undefined,
        category: l.category,
        qty: l.qty,
        unitPrice: l.unitPrice,
      })),
    });
    setEditShipLoading(false);
    if (res.ok && res.quotes.length > 0) {
      setEditShipQuotes(res.quotes);
      const best = res.quotes[0];
      setDraftShipping((prev) => (prev ? { ...prev, carrier: best.carrierName } : prev));
      setDraftShippingCost(best.totalPrice);
    } else {
      setEditShipQuotes([]);
      setEditShipMsg(res.message || "No se obtuvieron tarifas automáticas para esa ciudad.");
    }
  };

  const handleSaveEdits = () => {
    if (!order || !draftShipping) return;
    if (!draftShipping.fullName.trim()) {
      setEditErr("El nombre del cliente no puede quedar vacío.");
      return;
    }
    if (!draftLines.length || draftLines.some((l) => !l.name.trim() || l.qty < 1)) {
      setEditErr("Cada ítem debe tener una descripción y cantidad mínima de 1.");
      return;
    }

    const cleanLines: OrderLine[] = draftLines.map((l) => ({
      productId: l.productKey ? l.productKey.split("::")[0] : undefined,
      name: l.name.trim(),
      category: l.category,
      qty: Math.max(1, Math.round(l.qty)),
      unitPrice: Math.max(0, Math.round(l.unitPrice)),
      customNote: l.customNote.trim() || undefined,
      isQuote: l.unitPrice <= 0 ? true : undefined,
      hue: l.hue,
    }));

    const cleanShipping: Order["shipping"] = {
      ...draftShipping,
      fullName: draftShipping.fullName.trim(),
      phone: draftShipping.phone.trim(),
      documentId: draftShipping.documentId.trim(),
      address:
        draftDeliveryType === "envio"
          ? draftShipping.address.trim()
          : draftShipping.address.trim() || "Recoge en taller PIXEL CNC",
      neighborhood: draftShipping.neighborhood.trim(),
      city: draftShipping.city.trim() || "Bucaramanga",
      department: draftShipping.department.trim() || "Santander",
      carrier: draftDeliveryType === "envio" ? draftShipping.carrier || "Inter Rapidísimo" : "Recoge en taller",
      guideNumber: draftShipping.guideNumber?.trim() || undefined,
      notes: draftShipping.notes?.trim() || undefined,
    };

    const updatedOrder: Order = {
      ...order,
      customerName: cleanShipping.fullName,
      deliveryType: draftDeliveryType,
      shippingCost: draftDeliveryType === "envio" ? Math.max(0, Math.round(draftShippingCost)) : 0,
      paymentMethod: draftPaymentMethod,
      paymentPaid: draftPaymentPaid,
      lines: cleanLines,
      shipping: cleanShipping,
    };

    onSaveOrder(updatedOrder);
    setEditing(false);
    setEditErr("");
  };

  const hasZeroPriceLine = Boolean(order?.lines.some((l) => l.unitPrice === 0));

  return (
    <Sheet
      open={!!order}
      onClose={onClose}
      title={order ? (editing ? `Editar ${order.id}` : `Orden ${order.id}`) : "Orden"}
      footer={
        order &&
        (editing ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="leading-tight">
              <span className="cb-faint block text-[11px] font-semibold">Total actualizado</span>
              <b className="text-[17px] font-bold">{cop(draftTotal)} COP</b>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="cb-btn cb-btn-ghost"
                onClick={() => {
                  populateDraft(order);
                  setEditing(false);
                }}
              >
                Cancelar
              </button>
              <button type="button" className="cb-btn cb-btn-ink" onClick={handleSaveEdits}>
                <Check size={15} /> Guardar cambios
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="cb-btn cb-btn-ghost mr-auto px-3 text-[var(--cb-down)] hover:bg-[var(--cb-down-soft)]"
              onClick={() => onAskDelete(order)}
            >
              <Trash2 size={15} /> Eliminar
            </button>
            <button type="button" className="cb-btn" onClick={() => onOpenLabel(order.id)}>
              <Printer size={15} /> Etiqueta
            </button>
            {next ? (
              <button type="button" className="cb-btn cb-btn-ink" onClick={() => onAdvance(order.id)}>
                Pasar a {STATUS_LABEL[next].toLowerCase()}
              </button>
            ) : (
              <button type="button" className="cb-btn cb-btn-ink" onClick={onClose}>
                Listo
              </button>
            )}
          </>
        ))
      }
    >
      {order && editing && draftShipping ? (
        <div className="grid gap-4">
          {/* 1. Edición de artículos, cotizaciones y precios unitarios */}
          <section className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-bold">Artículos, cotización y precios</h3>
              <div className="flex gap-1.5">
                <button type="button" className="cb-btn cb-btn-sm" onClick={addDraftCatalogLine}>
                  <Plus size={13} /> Producto
                </button>
                <button type="button" className="cb-btn cb-btn-sm" onClick={addDraftCustomLine}>
                  <Plus size={13} /> Otro servicio
                </button>
              </div>
            </div>

            <div className="grid gap-3">
              {draftLines.map((ln, idx) => (
                <div key={idx} className="cb-well grid gap-2.5 rounded-2xl p-3">
                  <div className="flex items-center gap-2">
                    <select
                      className="cb-input h-9 flex-1 text-[12.5px]"
                      value={ln.productKey}
                      onChange={(e) => updateDraftLine(idx, { productKey: e.target.value })}
                    >
                      <option value="">Otro / Trabajo especial o cotización...</option>
                      {products.flatMap((p) =>
                        p.variants && p.variants.length > 0
                          ? p.variants.map((v) => (
                              <option key={`${p.id}::${v.id}`} value={`${p.id}::${v.id}`}>
                                {p.name} — {v.label} ({cop(v.price)})
                              </option>
                            ))
                          : [
                              <option key={p.id} value={p.id}>
                                {p.name} ({cop(p.price)})
                              </option>,
                            ],
                      )}
                    </select>
                    {draftLines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDraftLines((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Quitar ítem"
                        className="cb-muted grid h-9 w-9 flex-none place-items-center rounded-full hover:bg-[var(--cb-down-soft)] hover:text-[var(--cb-down)]"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_165px]">
                    <label className="grid gap-1">
                      <span className="cb-faint text-[11px] font-semibold">Nombre del producto o servicio *</span>
                      <input
                        className="cb-input h-9 text-[13px]"
                        placeholder="Ej: Letrero acrílico 50×30 cm, Corte MDF a medida..."
                        value={ln.name}
                        onChange={(e) => updateDraftLine(idx, { name: e.target.value })}
                      />
                    </label>
                    <label className="grid gap-1">
                      <span className="cb-faint text-[11px] font-semibold">Categoría</span>
                      <select
                        className="cb-input h-9 text-[12.5px]"
                        value={ln.category}
                        onChange={(e) => updateDraftLine(idx, { category: e.target.value })}
                      >
                        {categoryOptions.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="grid gap-1">
                      <span className="cb-faint text-[11px] font-semibold">Cantidad</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        className="cb-input h-9 text-[13px]"
                        value={ln.qty}
                        onChange={(e) => updateDraftLine(idx, { qty: Math.max(1, Number(e.target.value) || 1) })}
                      />
                    </label>
                    <label className="grid gap-1">
                      <span className="cb-faint text-[11px] font-semibold">Precio unitario (COP)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={500}
                        placeholder="0"
                        className="cb-input h-9 text-[13px] font-semibold"
                        value={ln.unitPrice === 0 ? "" : ln.unitPrice}
                        onChange={(e) =>
                          updateDraftLine(idx, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
                        }
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="cb-faint">Subtotal ítem</span>
                    <b className="font-bold">{cop(ln.qty * ln.unitPrice)} COP</b>
                  </div>

                  <input
                    className="cb-input h-9 text-[12.5px]"
                    placeholder="Personalización, medidas, color o nota..."
                    value={ln.customNote}
                    onChange={(e) => updateDraftLine(idx, { customNote: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* 2. Entrega, costo de envío y pago */}
          <section className="grid gap-2.5 border-t border-[var(--cb-line)] pt-4 sm:grid-cols-2">
            <h3 className="text-[14px] font-bold sm:col-span-2">Entrega, envío y pago</h3>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Tipo de entrega</span>
              <select
                className="cb-input h-9 text-[13px]"
                value={draftDeliveryType}
                onChange={(e) => {
                  const nextType = e.target.value as DeliveryType;
                  setDraftDeliveryType(nextType);
                  if (nextType === "taller") setDraftShippingCost(0);
                  else if (draftShippingCost === 0) setDraftShippingCost(12000);
                }}
              >
                <option value="envio">Envío / Domicilio</option>
                <option value="taller">Recoge en taller</option>
              </select>
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Costo de envío (COP)</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={500}
                placeholder="0"
                disabled={draftDeliveryType === "taller"}
                className="cb-input h-9 text-[13px]"
                value={draftDeliveryType === "taller" || draftShippingCost === 0 ? "" : draftShippingCost}
                onChange={(e) => setDraftShippingCost(Math.max(0, Number(e.target.value) || 0))}
              />
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Método de pago</span>
              <select
                className="cb-input h-9 text-[13px]"
                value={draftPaymentMethod}
                onChange={(e) => setDraftPaymentMethod(e.target.value)}
              >
                {PAYMENTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-2 pt-5 text-[13px] font-semibold">
              <input
                type="checkbox"
                checked={draftPaymentPaid}
                onChange={(e) => setDraftPaymentPaid(e.target.checked)}
                className="h-4 w-4 accent-[var(--cb-primary)]"
              />
              Pago confirmado
            </label>
            {draftDeliveryType === "envio" && (
              <>
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Transportadora</span>
                  <select
                    className="cb-input h-9 text-[13px]"
                    value={draftShipping.carrier}
                    onChange={(e) => setDraftShipping({ ...draftShipping, carrier: e.target.value })}
                  >
                    {CARRIERS.filter((c) => c !== "Recoge en taller").map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Número de guía</span>
                  <input
                    className="cb-input h-9 text-[13px]"
                    placeholder="Opcional"
                    value={draftShipping.guideNumber || ""}
                    onChange={(e) => setDraftShipping({ ...draftShipping, guideNumber: e.target.value })}
                  />
                </label>
                <div className="cb-well grid gap-2 rounded-2xl p-2.5 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="cb-muted text-[11.5px] font-semibold">
                      Cotización real a <b>{draftShipping.city || "destino"}</b> ({draftShipping.department || "Santander"})
                    </span>
                    <button
                      type="button"
                      disabled={editShipLoading || !draftShipping.city?.trim()}
                      onClick={() => void handleQuoteDraftShipping()}
                      className="cb-btn cb-btn-sm cb-btn-ink"
                    >
                      {editShipLoading ? <Loader2 size={13} className="animate-spin" /> : <Truck size={13} />}
                      {editShipLoading ? "Cotizando..." : "Cotizar real (Envia)"}
                    </button>
                  </div>
                  {editShipQuotes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {editShipQuotes.map((q) => {
                        const active = draftShipping.carrier === q.carrierName && draftShippingCost === q.totalPrice;
                        return (
                          <button
                            key={`${q.carrierCode}-${q.service}`}
                            type="button"
                            onClick={() => {
                              setDraftShipping({ ...draftShipping, carrier: q.carrierName });
                              setDraftShippingCost(q.totalPrice);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold transition ${
                              active
                                ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                                : "bg-[var(--cb-surface)] hover:opacity-85"
                            }`}
                          >
                            <span>{q.carrierName}</span>
                            <span>· {cop(q.totalPrice)}</span>
                            <small className="opacity-70">({q.deliveryEstimate})</small>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {editShipMsg && <p className="text-[11.5px] font-medium text-[var(--cb-warn)]">{editShipMsg}</p>}
                </div>
              </>
            )}
          </section>

          {/* 3. Datos de cliente / factura */}
          <section className="grid gap-2.5 border-t border-[var(--cb-line)] pt-4 sm:grid-cols-2">
            <h3 className="text-[14px] font-bold sm:col-span-2">Datos del cliente / factura</h3>
            <label className="grid gap-1 sm:col-span-2">
              <span className="cb-muted text-xs font-semibold">Nombre completo / Empresa *</span>
              <input
                className="cb-input h-9 text-[13px]"
                value={draftShipping.fullName}
                onChange={(e) => setDraftShipping({ ...draftShipping, fullName: e.target.value })}
              />
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Teléfono / WhatsApp</span>
              <input
                className="cb-input h-9 text-[13px]"
                value={draftShipping.phone}
                onChange={(e) => setDraftShipping({ ...draftShipping, phone: e.target.value })}
              />
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Cédula / NIT</span>
              <input
                className="cb-input h-9 text-[13px]"
                value={draftShipping.documentId}
                onChange={(e) => setDraftShipping({ ...draftShipping, documentId: e.target.value })}
              />
            </label>
            {draftDeliveryType === "envio" && (
              <>
                <label className="grid gap-1 sm:col-span-2">
                  <span className="cb-muted text-xs font-semibold">Dirección de envío</span>
                  <input
                    className="cb-input h-9 text-[13px]"
                    value={draftShipping.address}
                    onChange={(e) => setDraftShipping({ ...draftShipping, address: e.target.value })}
                  />
                </label>
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Departamento</span>
                  <select
                    className="cb-input h-9 text-[13px]"
                    value={normalizeDepartmentName(draftShipping.department)}
                    onChange={(e) => {
                      const nextDept = e.target.value;
                      setDraftShipping({
                        ...draftShipping,
                        department: nextDept,
                        city: getCapitalForDepartment(nextDept),
                      });
                      setEditShipQuotes([]);
                    }}
                  >
                    {COLOMBIA_DEPARTMENTS.map((d) => (
                      <option key={d.code} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1">
                  <span className="cb-muted text-xs font-semibold">Ciudad / Municipio</span>
                  <select
                    className="cb-input h-9 text-[13px]"
                    value={normalizeCityForDepartment(draftShipping.department, draftShipping.city)}
                    onChange={(e) => {
                      setDraftShipping({ ...draftShipping, city: e.target.value });
                      setEditShipQuotes([]);
                    }}
                  >
                    {getCitiesForDepartment(draftShipping.department).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 sm:col-span-2">
                  <span className="cb-muted text-xs font-semibold">Barrio</span>
                  <input
                    className="cb-input h-9 text-[13px]"
                    value={draftShipping.neighborhood}
                    onChange={(e) => setDraftShipping({ ...draftShipping, neighborhood: e.target.value })}
                  />
                </label>
              </>
            )}
            <label className="grid gap-1 sm:col-span-2">
              <span className="cb-muted text-xs font-semibold">Nota de entrega / factura</span>
              <input
                className="cb-input h-9 text-[13px]"
                placeholder="Observaciones adicionales..."
                value={draftShipping.notes || ""}
                onChange={(e) => setDraftShipping({ ...draftShipping, notes: e.target.value })}
              />
            </label>
          </section>

          {editErr && <p className="text-[13px] font-semibold text-[var(--cb-down)]">{editErr}</p>}
        </div>
      ) : order ? (
        <>
          <div className="cb-faint flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
            <StatusDot s={order.status} />
            <span>Registrada {relTime(order.placed)}</span>
            <span className="inline-flex items-center gap-1">
              {order.channel === "web" ? <Globe size={13} /> : <Store size={13} />}
              {order.channel === "web" ? "Catálogo web" : "Manual / Taller"}
            </span>
          </div>

          {/* 5-step Production & Fulfillment Stepper */}
          <ol className="relative m-0 grid list-none grid-cols-5 p-0">
            <span className="cb-well absolute left-[10%] right-[10%] top-[13px] h-[3px] rounded-full" aria-hidden="true">
              <motion.span
                className="block h-full origin-left rounded-full bg-[var(--cb-primary)]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: reach / 4 }}
                transition={{ duration: 0.7, ease: EXPO }}
              />
            </span>
            {FLOW.map((s, i) => {
              const done = i <= reach;
              return (
                <li key={s} className="relative grid justify-items-center gap-1.5 text-center">
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${
                      done ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "cb-faint bg-[var(--cb-surface)] shadow-[inset_0_0_0_1.5px_var(--cb-line-2)]"
                    }`}
                  >
                    {done ? <Check size={14} strokeWidth={2.6} /> : i + 1}
                  </span>
                  <span className={`text-[10.5px] ${i === reach ? "font-semibold" : "cb-faint"}`}>{STATUS_LABEL[s]}</span>
                </li>
              );
            })}
          </ol>

          <section className="grid gap-3 border-t border-[var(--cb-line)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14.5px] font-semibold">Artículos y personalización</h3>
              <button
                type="button"
                onClick={startEditing}
                className={`cb-btn cb-btn-sm ${hasZeroPriceLine ? "cb-btn-ink" : ""}`}
              >
                <Pencil size={13} />
                {hasZeroPriceLine ? "Cotizar / Editar precios" : "Editar precios / factura"}
              </button>
            </div>
            <ul className="m-0 grid list-none gap-3 p-0">
              {order.lines.map((l, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="cb-thumb mt-0.5 h-9 w-9 rounded-xl text-[12px]" style={{ ["--h" as string]: String(l.hue) } as CSSProperties}>
                    {initialsOf(l.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block font-semibold">{l.name}</b>
                    <small className="cb-faint block text-xs">
                      {l.qty} × {l.unitPrice > 0 ? cop(l.unitPrice) : "Por cotizar"}
                    </small>
                    {l.customNote && (
                      <span className="mt-1 inline-block rounded-lg bg-[var(--cb-primary-soft)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--cb-primary-ink)]">
                        {l.customNote}
                      </span>
                    )}
                  </span>
                  <b className="whitespace-nowrap font-semibold">
                    {l.unitPrice > 0 ? cop(l.qty * l.unitPrice) : "$0"}
                  </b>
                </li>
              ))}
            </ul>
            <dl className="m-0 grid gap-1.5 text-[13.5px]">
              <div className="cb-muted flex justify-between">
                <dt>Subtotal</dt>
                <dd className="m-0">{cop(orderSubtotal(order))}</dd>
              </div>
              <div className="cb-muted flex justify-between">
                <dt>Envío ({order.shipping.carrier})</dt>
                <dd className="m-0">{order.deliveryType === "envio" && order.shippingCost > 0 ? cop(order.shippingCost) : "Sin costo"}</dd>
              </div>
              <div className="flex justify-between border-t border-dashed border-[var(--cb-line-2)] pt-2 text-[15px] font-semibold">
                <dt>Total</dt>
                <dd className="m-0">{cop(orderTotal(order))} COP</dd>
              </div>
            </dl>
          </section>

          <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="cb-well rounded-[14px] p-3.5 text-[12.5px]">
              <h3 className="cb-faint mb-1 text-[11px] font-semibold uppercase">
                {order.deliveryType === "envio" ? "Enviar a" : "Recogida"}
              </h3>
              <p className="font-semibold">{order.shipping.fullName}</p>
              <p className="cb-muted">{order.shipping.address}</p>
              <p className="cb-muted">
                {order.shipping.neighborhood ? `${order.shipping.neighborhood}, ` : ""}
                {order.shipping.city} ({order.shipping.department})
              </p>
              <p className="cb-muted mt-1">Tel: {order.shipping.phone}</p>
              {order.shipping.documentId && <p className="cb-muted">Doc: {order.shipping.documentId}</p>}
            </div>
            <div className="cb-well rounded-[14px] p-3.5 text-[12.5px]">
              <h3 className="cb-faint mb-1 text-[11px] font-semibold uppercase">Pago y despacho</h3>
              <p className="font-semibold">{order.paymentMethod}</p>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    order.paymentPaid
                      ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"
                      : "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]"
                  }`}
                >
                  {order.paymentPaid ? "Pago confirmado" : "Pendiente / Contraentrega"}
                </span>
                <button
                  type="button"
                  onClick={() => onTogglePaid(order.id)}
                  className="text-[11px] font-bold underline decoration-[var(--cb-line-2)] underline-offset-2 hover:decoration-current"
                >
                  {order.paymentPaid ? "Marcar pendiente" : "Confirmar pago"}
                </button>
              </div>
              <p className="cb-muted mt-1.5">{order.shipping.carrier}</p>
              {order.shipping.guideNumber && <p className="mt-0.5 font-mono text-[11.5px]">Guía: {order.shipping.guideNumber}</p>}
            </div>
          </section>

          <section className="grid gap-2.5 border-t border-[var(--cb-line)] pt-4">
            <h3 className="text-[14.5px] font-semibold">Historial</h3>
            <ol className="m-0 grid list-none gap-2.5 p-0">
              {[...order.history].reverse().map((h, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ background: STATUS_DOT[h.status] }} />
                  <span className="grid">
                    <b className="text-[13px] font-semibold">
                      {h.status === "pendiente" ? "Orden registrada" : `Marcada como ${STATUS_LABEL[h.status].toLowerCase()}`}
                    </b>
                    <small className="cb-faint text-xs">
                      {relTime(h.ago)} · {h.by}
                    </small>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </>
      ) : null}
    </Sheet>
  );
}

/* ── Customer Detail / Edit Sheet ──────────────────────────────────────── */
function CustomerSheet({
  customer,
  isNew,
  orders,
  onClose,
  onSave,
  onNewOrder,
  onOpenLabel,
}: {
  customer: CustomerProfile | null;
  isNew: boolean;
  orders: Order[];
  onClose: () => void;
  onSave: (c: CustomerProfile) => void;
  onNewOrder: (c: CustomerProfile) => void;
  onOpenLabel: (orderId: string) => void;
}) {
  const [draft, setDraft] = useState<CustomerProfile | null>(customer);
  useEffect(() => setDraft(customer), [customer]);

  const custOrders = customer ? orders.filter((o) => o.customerId === customer.id) : [];

  return (
    <Sheet
      open={!!customer && !!draft}
      onClose={onClose}
      title={isNew ? "Nuevo cliente" : customer?.fullName || "Cliente"}
      footer={
        draft && (
          <>
            {!isNew && (
              <button type="button" className="cb-btn" onClick={() => onNewOrder(draft)}>
                <Plus size={15} /> Nuevo pedido
              </button>
            )}
            <button
              type="button"
              className="cb-btn cb-btn-ink"
              onClick={() => {
                if (!draft.fullName.trim()) return;
                onSave(draft);
                onClose();
              }}
            >
              Guardar cliente
            </button>
          </>
        )
      }
    >
      {draft && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 sm:col-span-2">
              <span className="cb-muted text-xs font-semibold">Nombre completo / Empresa</span>
              <input className="cb-input" value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} />
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Teléfono / WhatsApp</span>
              <input className="cb-input" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Cédula o NIT</span>
              <input className="cb-input" value={draft.documentId} onChange={(e) => setDraft({ ...draft, documentId: e.target.value })} />
            </label>
            <label className="grid gap-1 sm:col-span-2">
              <span className="cb-muted text-xs font-semibold">Dirección de envío</span>
              <input className="cb-input" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Barrio</span>
              <input className="cb-input" value={draft.neighborhood} onChange={(e) => setDraft({ ...draft, neighborhood: e.target.value })} />
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Tipo de cliente</span>
              <select
                className="cb-input"
                value={draft.segment}
                onChange={(e) => setDraft({ ...draft, segment: e.target.value as CustomerProfile["segment"] })}
              >
                <option value="Detal">Detal</option>
                <option value="Mayorista">Mayorista</option>
                <option value="Empresa / Iglesia">Empresa / Iglesia</option>
              </select>
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Departamento</span>
              <select
                className="cb-input"
                value={normalizeDepartmentName(draft.department)}
                onChange={(e) => {
                  const nextDept = e.target.value;
                  setDraft({ ...draft, department: nextDept, city: getCapitalForDepartment(nextDept) });
                }}
              >
                {COLOMBIA_DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">Ciudad / Municipio</span>
              <select
                className="cb-input"
                value={normalizeCityForDepartment(draft.department, draft.city)}
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              >
                {getCitiesForDepartment(draft.department).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 sm:col-span-2">
              <span className="cb-muted text-xs font-semibold">Notas del cliente</span>
              <input className="cb-input" value={draft.notes || ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            </label>
          </div>

          {!isNew && (
            <section className="grid gap-2.5 border-t border-[var(--cb-line)] pt-4">
              <h3 className="text-[14.5px] font-semibold">Pedidos recientes ({custOrders.length})</h3>
              {custOrders.length === 0 ? (
                <p className="cb-faint text-xs">Este cliente aún no tiene pedidos registrados.</p>
              ) : (
                <div className="grid gap-2">
                  {custOrders.map((o) => (
                    <div key={o.id} className="cb-well flex items-center justify-between gap-2 rounded-2xl p-3 text-xs">
                      <div>
                        <b className="font-semibold">
                          {o.id} · {cop(orderTotal(o))}
                        </b>
                        <div className="cb-faint mt-0.5">
                          <StatusDot s={o.status} />
                        </div>
                      </div>
                      <button type="button" className="cb-btn cb-btn-sm" onClick={() => onOpenLabel(o.id)}>
                        <Printer size={13} /> Etiqueta
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </Sheet>
  );
}

/* ── Main Shell Component ──────────────────────────────────────────────── */
export default function CorbelDashboard({
  storeName: storeProp = DEFAULT_SENDER.storeName,
  ownerName: ownerProp = DEFAULT_SENDER.ownerName,
  palette: paletteProp = "mono",
  theme: themeProp = "light",
  className = "",
}: CorbelDashboardProps) {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null);
  const setRootNode = useCallback((node: HTMLDivElement | null) => {
    rootRef.current = node;
    setPortalEl(node);
  }, []);
  const mainRef = useRef<HTMLElement>(null);

  const [theme, setTheme] = useState<CorbelTheme>(themeProp);
  const [palette, setPalette] = useState<CorbelPalette>(paletteProp);
  const [view, setView] = useState<View>("dashboard");
  const [sender, setSender] = useState<SenderConfig>({ ...DEFAULT_SENDER, storeName: storeProp, ownerName: ownerProp });
  const [adminAuth, setAdminAuth] = useState<AdminAuthConfig>(DEFAULT_ADMIN_AUTH);
  const [products, setProducts] = useState<CatalogProduct[]>(CATALOG_PRODUCTS);
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | undefined>(undefined);
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>("local");
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const cloudConnectedRef = useRef(false);
  const lastLocalOrderWriteRef = useRef(0);

  const [openOrderId, setOpenOrderId] = useState<string | null>(null);
  const [openOrderEditMode, setOpenOrderEditMode] = useState(false);
  const [labelOrderId, setLabelOrderId] = useState<string | null>(null);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState<Order | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [prefillCust, setPrefillCust] = useState<CustomerProfile | null>(null);
  const [prefillQuote, setPrefillQuote] = useState<PrefillQuoteLine | null>(null);
  const [prefillProduct, setPrefillProduct] = useState<PrefillProductFromQuote | null>(null);
  const [quoteConfig, setQuoteConfig] = useState<QuoteCalculatorConfig>(DEFAULT_QUOTE_CONFIG);
  const [productShippingRules, setProductShippingRules] = useState<ProductShippingRulesMap>({});
  const quoteSaveTimerRef = useRef<number | null>(null);
  const [editCust, setEditCust] = useState<{ data: CustomerProfile; isNew: boolean } | null>(null);
  const [bell, setBell] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [hasUnseenUpdate, setHasUnseenUpdate] = useState(false);

  const [pushPermission, setPushPermission] = useState<NotificationPermissionState>("default");
  const [pushEndpoint, setPushEndpoint] = useState<string | null>(null);
  const [pushDevices, setPushDevices] = useState<PushDeviceRecord[]>([]);
  const [pushTableMissing, setPushTableMissing] = useState(false);
  const [pushServerConfig, setPushServerConfig] = useState<PushServerConfig | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [soundEnabled, setSoundEnabledState] = useState(true);
  const soundEnabledRef = useRef(true);

  useEffect(() => {
    cloudConnectedRef.current = cloudStatus === "connected";
  }, [cloudStatus]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const refreshPushState = useCallback(async () => {
    setPushPermission(getNotificationPermission());
    const [sub, serverCfg] = await Promise.all([
      getCurrentPushSubscription(),
      fetchPushServerConfig(),
    ]);
    setPushEndpoint(sub?.endpoint ?? null);
    setPushServerConfig(serverCfg);

    if (isSupabaseConfigured()) {
      const list = await listAdminPushSubscriptionsCloud();
      setPushTableMissing(Boolean(list.tableMissing));
      setPushDevices(list.devices);
    }
  }, []);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
  }, []);

  const loadFromCloud = useCallback(
    async (showFeedback = false) => {
      if (!isSupabaseConfigured()) {
        setCloudStatus("local");
        return;
      }
      setCloudSyncing(true);
      const res = await fetchAdminDataFromCloud();
      setCloudSyncing(false);
      if (!res) return;

      if (res.schemaMissing) {
        setCloudStatus("schema-missing");
        if (showFeedback) toast("Ejecuta supabase/schema.sql en Supabase para activar la base de datos");
        return;
      }

      if (res.connected) {
        setCloudStatus("connected");
        setOrders(res.orders);
        setCustomers(res.customers);
        setProducts(res.products);
        setCategories(res.categories);
        setSender(res.sender);
        if (res.theme) setTheme(res.theme);
        if (res.palette) setPalette(res.palette);

        if (res.seededCatalog) {
          toast("Catálogo PIXEL CNC sincronizado en Supabase");
        } else if (showFeedback) {
          toast("Datos sincronizados con Supabase");
        }
      }
    },
    [toast],
  );

  /* Sesión con caducidad estricta de 7 días (o solo pestaña si desmarcó recordar) */
  useEffect(() => {
    let active = true;
    const saved = loadPixelStore();
    if (!isSupabaseConfigured()) {
      setOrders(saved.orders);
      setCustomers(saved.customers);
    }
    setSender(saved.sender);
    setProducts(saved.products);
    setCategories(saved.categories);
    setAdminAuth(saved.adminAuth);
    setQuoteConfig(loadLocalQuoteConfig());
    setProductShippingRules(loadLocalProductShippingRules());
    if (saved.theme) setTheme(saved.theme);
    if (saved.palette) setPalette(saved.palette);

    // Si vencieron los 7 días o no hay ventana válida, exige login de inmediato
    if (!isAdminSessionWithinWindow()) {
      setAuthenticated(false);
      setAdminEmail(undefined);
      setHydrated(true);
      return;
    }

    if (isSupabaseConfigured()) {
      void getSupabaseAdminSession().then((sess) => {
        if (!active) return;
        if (!sess.authenticated) clearPersistedAdminSessions();
        setAuthenticated(sess.authenticated);
        setAdminEmail(sess.email);
        setHydrated(true);
      });
    } else {
      try {
        const ok =
          window.sessionStorage.getItem(AUTH_SESSION_KEY) === "1" ||
          window.localStorage.getItem(AUTH_SESSION_KEY) === "1";
        setAuthenticated(ok);
      } catch {
        setAuthenticated(false);
      }
      setHydrated(true);
    }

    return () => {
      active = false;
    };
  }, []);

  /* Once authenticated, register SW, load push status, handle deep-links & listen for Realtime orders */
  useEffect(() => {
    if (!hydrated || !authenticated) return;

    setSoundEnabledState(getSoundEnabled());
    void registerPixelServiceWorker().then(() => refreshPushState());

    // Mostrar automáticamente 1 vez el tutorial de novedades cuando hay una actualización nueva
    const unseen = !hasSeenCurrentAdminRelease();
    setHasUnseenUpdate(unseen);
    let tourTimer: number | null = null;
    if (unseen) {
      tourTimer = window.setTimeout(() => {
        setTourStep(0);
        setTourOpen(true);
      }, 750);
    }

    // Abrir orden directa si el usuario tocó una notificación push (?order=#PC-1050)
    try {
      const params = new URLSearchParams(window.location.search);
      const orderFromUrl = params.get("order");
      if (orderFromUrl) {
        setView("orders");
        setOpenOrderId(orderFromUrl);
        window.history.replaceState({}, "", window.location.pathname);
      }
    } catch {
      // ignore URL parsing errors
    }

    // Escuchar mensajes del Service Worker (clic en notificación o push recibido en vivo)
    const onSwMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "OPEN_ORDER" && typeof msg.orderId === "string") {
        setView("orders");
        setOpenOrderId(msg.orderId);
      } else if (msg.type === "PUSH_RECEIVED") {
        if (isSupabaseConfigured()) void loadFromCloud(false);
        if (soundEnabledRef.current) playOrderChime();
      }
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onSwMessage);
    }

    let unsubscribe = () => {};
    if (isSupabaseConfigured()) {
      void loadFromCloud(false);
      void loadQuoteConfigFromCloud().then((remoteCfg) => {
        if (remoteCfg) {
          setQuoteConfig(remoteCfg);
          saveLocalQuoteConfig(remoteCfg);
        }
      });
      void loadProductShippingRulesFromCloud().then((remoteRules) => {
        if (remoteRules) {
          setProductShippingRules(remoteRules);
          saveLocalProductShippingRules(remoteRules);
        }
      });
      unsubscribe = subscribeToCloudOrders((info) => {
        void loadFromCloud(false);
        if (
          info.eventType === "INSERT" &&
          Date.now() - lastLocalOrderWriteRef.current > 3000
        ) {
          const idLabel = info.orderId ? ` ${info.orderId}` : "";
          const who = info.customerName ? ` de ${info.customerName}` : "";
          toast(`Nuevo pedido${idLabel}${who}`);
          if (soundEnabledRef.current) playOrderChime();

          // Aviso inmediato en barra de tareas / centro de notificaciones (misma tag evita duplicados con Push)
          void showLocalOsNotification({
            title: `Nuevo pedido${idLabel} — ${sender.storeName}`,
            body: info.customerName
              ? `${info.customerName} acaba de realizar un pedido.`
              : "Entró un nuevo pedido al taller.",
            url: info.orderId ? `/admin/?order=${encodeURIComponent(info.orderId)}` : "/admin/",
            orderId: info.orderId || null,
            tag: info.orderId ? `order-${info.orderId}` : "pixel-cnc-order",
            requireInteraction: true,
          });
        }
      });
    }

    return () => {
      if (tourTimer) window.clearTimeout(tourTimer);
      unsubscribe();
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      }
    };
  }, [hydrated, authenticated, loadFromCloud, refreshPushState, sender.storeName, toast]);

  /* Listen for live orders placed from the customer storefront (local mode / same browser tabs) */
  useEffect(() => {
    const syncFromStore = () => {
      if (cloudConnectedRef.current) return;
      const latest = loadPixelStore();
      setOrders(latest.orders);
      setCustomers(latest.customers);
      setProducts(latest.products);
      setCategories(latest.categories);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORE_KEY) syncFromStore();
    };
    const onStoreEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string }>).detail;
      if (detail?.source === "admin") return; // Ignore our own writes!
      syncFromStore();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(STORE_EVENT, onStoreEvent);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(STORE_EVENT, onStoreEvent);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    savePixelStore(
      { orders, customers, products, categories, sender, adminAuth, theme, palette },
      "admin",
    );
  }, [hydrated, orders, customers, products, categories, sender, adminAuth, theme, palette]);

  const go = useCallback((v: View) => {
    setView(v);
    setBell(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, []);

  const setThemeTo = (next: CorbelTheme, btn?: HTMLElement | null) => {
    if (next === theme) return;
    const flip = () => {
      if (rootRef.current) rootRef.current.dataset.theme = next;
      setTheme(next);
      if (cloudConnectedRef.current) void saveStoreSettingsCloud(sender, next, palette);
    };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || reduce || !btn) {
      flip();
      return;
    }
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    doc
      .startViewTransition(flip)
      .ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 560, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
  };

  const handlePaletteChange = (p: CorbelPalette) => {
    setPalette(p);
    if (cloudConnectedRef.current) void saveStoreSettingsCloud(sender, theme, p);
  };

  const handleSaveSender = (s: SenderConfig) => {
    setSender(s);
    if (cloudConnectedRef.current) void saveStoreSettingsCloud(s, theme, palette);
  };

  const advanceOrder = (id: string) => {
    const target = orders.find((o) => o.id === id);
    if (!target) return;
    const next = FLOW[FLOW.indexOf(target.status) + 1];
    if (!next) return;
    const updated: Order = {
      ...target,
      status: next,
      history: [...target.history, { status: next, ago: 0, by: sender.ownerName }],
    };
    setOrders((os) => os.map((o) => (o.id === id ? updated : o)));
    if (cloudConnectedRef.current) {
      lastLocalOrderWriteRef.current = Date.now();
      void upsertOrderCloud(updated);
      void notifyCustomerStatusPush(id, next, STATUS_LABEL[next]);
    }
    toast(`Orden ${id} marcada como ${STATUS_LABEL[next].toLowerCase()}`);
  };

  const updateShipping = (orderId: string, patch: Partial<Order["shipping"]>) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const updated: Order = { ...target, shipping: { ...target.shipping, ...patch } };
    setOrders((os) => os.map((o) => (o.id === orderId ? updated : o)));
    if (cloudConnectedRef.current) {
      lastLocalOrderWriteRef.current = Date.now();
      void upsertOrderCloud(updated);
    }
  };

  const toggleOrderPaid = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const updated: Order = { ...target, paymentPaid: !target.paymentPaid };
    setOrders((os) => os.map((o) => (o.id === orderId ? updated : o)));
    if (cloudConnectedRef.current) {
      lastLocalOrderWriteRef.current = Date.now();
      void upsertOrderCloud(updated);
    }
    toast(`Estado de pago actualizado para ${orderId}`);
  };

  const handleConfirmDeleteOrder = (order: Order) => {
    setOrders((os) => os.filter((o) => o.id !== order.id));
    if (openOrderId === order.id) setOpenOrderId(null);
    if (labelOrderId === order.id) setLabelOrderId(null);
    setConfirmDeleteOrder(null);
    if (cloudConnectedRef.current) {
      lastLocalOrderWriteRef.current = Date.now();
      void deleteOrderCloud(order.id);
    }
    toast(`Orden ${order.id} eliminada`);
  };

  const handleUpdateOrder = (updated: Order) => {
    setOrders((os) => os.map((o) => (o.id === updated.id ? updated : o)));
    if (cloudConnectedRef.current) {
      lastLocalOrderWriteRef.current = Date.now();
      void upsertOrderCloud(updated);
    }
    toast(`Pedido ${updated.id} actualizado (${cop(orderTotal(updated))} COP)`);
  };

  const handleCreateOrder = (order: Order, newCustomer?: CustomerProfile) => {
    if (newCustomer) setCustomers((cs) => [newCustomer, ...cs]);
    setOrders((os) => [order, ...os]);
    if (cloudConnectedRef.current) {
      lastLocalOrderWriteRef.current = Date.now();
      if (newCustomer) void upsertCustomerCloud(newCustomer);
      void upsertOrderCloud(order);
    }
    toast(`Pedido ${order.id} registrado`);
    setView("orders");
    setOpenOrderId(order.id);
  };

  const handleSaveCustomer = (c: CustomerProfile) => {
    setCustomers((cs) => {
      const exists = cs.some((x) => x.id === c.id);
      return exists ? cs.map((x) => (x.id === c.id ? c : x)) : [c, ...cs];
    });
    if (cloudConnectedRef.current) void upsertCustomerCloud(c);
    toast(`Cliente ${c.fullName} guardado`);
  };

  const handleResetDemo = () => {
    const def = getDefaultStore();
    setOrders(def.orders);
    setCustomers(def.customers);
    setProducts(def.products);
    setCategories(def.categories);
    setSender(def.sender);
    setAdminAuth(def.adminAuth);
    savePixelStore(def);
    toast("Datos iniciales restablecidos");
  };

  const handleSeedDemoOrdersCloud = async () => {
    lastLocalOrderWriteRef.current = Date.now();
    const ok = await seedDemoOrdersToCloud();
    if (ok) {
      await loadFromCloud(false);
      toast("Pedidos de ejemplo cargados en Supabase");
    } else {
      toast("No se pudieron cargar los pedidos de ejemplo");
    }
  };

  const handleSaveProduct = (
    prod: CatalogProduct,
    options?: {
      isNew?: boolean;
      notifyCustomers?: boolean;
      shippingRule?: ProductShippingRule | null;
    },
  ) => {
    setProducts((ps) => {
      const exists = ps.some((x) => x.id === prod.id);
      return exists ? ps.map((x) => (x.id === prod.id ? prod : x)) : [prod, ...ps];
    });
    if (options && "shippingRule" in options) {
      setProductShippingRules((prev) => {
        const next = { ...prev };
        if (options.shippingRule) next[prod.id] = options.shippingRule;
        else delete next[prod.id];
        saveLocalProductShippingRules(next);
        if (cloudConnectedRef.current) void saveProductShippingRulesToCloud(next);
        return next;
      });
    }
    if (cloudConnectedRef.current) {
      void upsertProductCloud(prod).then(async () => {
        if (options?.isNew && options?.notifyCustomers && prod.active !== false) {
          const res = await notifyCustomersNewProductPush({
            id: prod.id,
            name: prod.name,
            category: prod.category,
            price: prod.price,
            pricingMode: prod.pricingMode,
          });
          if (res.sent > 0) {
            toast(`"${prod.name}" publicado · Push enviado a ${res.sent} cliente(s)`);
          } else {
            toast(`"${prod.name}" publicado en tienda`);
          }
        }
      });
    } else if (options?.isNew && options?.notifyCustomers) {
      toast(`"${prod.name}" añadido a la tienda`);
    }
  };

  const handleDeleteProduct = (id: string) => {
    setProducts((ps) => ps.filter((x) => x.id !== id));
    setProductShippingRules((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      saveLocalProductShippingRules(next);
      if (cloudConnectedRef.current) void saveProductShippingRulesToCloud(next);
      return next;
    });
    if (cloudConnectedRef.current) void deleteProductCloud(id);
  };

  const handleToggleProductActive = (id: string) => {
    const target = products.find((x) => x.id === id);
    if (!target) return;
    const updated: CatalogProduct = { ...target, active: target.active === false };
    setProducts((ps) => ps.map((x) => (x.id === id ? updated : x)));
    if (cloudConnectedRef.current) void upsertProductCloud(updated);
  };

  const handleUpdatePrice = (id: string, price: number, wholesalePrice?: number) => {
    const target = products.find((x) => x.id === id);
    if (!target) return;
    const updated: CatalogProduct = { ...target, price, wholesalePrice };
    setProducts((ps) => ps.map((x) => (x.id === id ? updated : x)));
    if (cloudConnectedRef.current) void upsertProductCloud(updated);
  };

  const handleAddCategory = (name: string) => {
    if (categories.some((c) => c.toLowerCase() === name.toLowerCase())) return;
    const next = [...categories, name];
    setCategories(next);
    if (cloudConnectedRef.current) void addCategoryCloud(name, next.length - 1);
  };

  const handleRemoveCategory = (name: string) => {
    setCategories((cs) => cs.filter((c) => c !== name));
    if (cloudConnectedRef.current) void deleteCategoryCloud(name);
  };

  const handleQuoteConfigChange = (next: QuoteCalculatorConfig) => {
    setQuoteConfig(next);
    saveLocalQuoteConfig(next);
    if (cloudConnectedRef.current) {
      if (quoteSaveTimerRef.current) window.clearTimeout(quoteSaveTimerRef.current);
      quoteSaveTimerRef.current = window.setTimeout(() => {
        void saveQuoteConfigToCloud(next);
      }, 600);
    }
  };

  const handleLoginSuccess = (remember7Days: boolean, email?: string) => {
    if (email) setAdminEmail(email);
    if (!isSupabaseConfigured()) {
      try {
        if (remember7Days) window.localStorage.setItem(AUTH_SESSION_KEY, "1");
        else window.sessionStorage.setItem(AUTH_SESSION_KEY, "1");
      } catch {
        // ignore
      }
    }
    setAuthenticated(true);
  };

  const handleLogout = () => {
    if (isSupabaseConfigured()) {
      void signOutSupabaseAdmin();
    }
    clearPersistedAdminSessions();
    try {
      window.sessionStorage.removeItem(AUTH_SESSION_KEY);
      window.localStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // ignore
    }
    setAdminEmail(undefined);
    setAuthenticated(false);
  };

  const handleEnablePush = async () => {
    setPushBusy(true);
    const res = await subscribeAdminDevicePush();
    await refreshPushState();
    setPushBusy(false);

    if (!res.ok) {
      toast(res.error || "No se pudieron activar las notificaciones");
      return;
    }
    if (res.tableMissing) {
      toast("Permiso concedido. Ejecuta push_notifications.sql en Supabase para Push en segundo plano.");
    } else if (res.mode === "web-push") {
      toast("Notificaciones Push activadas en este dispositivo");
      if (soundEnabledRef.current) playOrderChime();
    } else {
      toast("Alertas del sistema activadas en este navegador");
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    await unsubscribeAdminDevicePush();
    await refreshPushState();
    setPushBusy(false);
    toast("Notificaciones desactivadas en este dispositivo");
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    const res = await sendAdminTestPush(pushEndpoint || undefined);
    setPushBusy(false);
    toast(res.message);
  };

  const handleRemovePushDevice = async (endpoint: string) => {
    if (endpoint === pushEndpoint) {
      await handleDisablePush();
      return;
    }
    await deleteAdminPushSubscriptionCloud(endpoint);
    await refreshPushState();
    toast("Dispositivo desvinculado");
  };

  const handleToggleSound = (enabled: boolean) => {
    setSoundEnabledState(enabled);
    setSoundEnabled(enabled);
    if (enabled) playOrderChime();
    toast(enabled ? "Sonido de aviso activado" : "Sonido de aviso silenciado");
  };

  const openOrdersCount = orders.filter(isOpenOrder).length;

  /* Mantener actualizado el contador en la pestaña y en el ícono de barra de tareas / PWA */
  useEffect(() => {
    if (!hydrated || !authenticated) return;
    syncTaskbarAndAppBadge(openOrdersCount, `${sender.storeName} — Panel Admin`);
  }, [hydrated, authenticated, openOrdersCount, sender.storeName]);
  const nextOrderNumber = useMemo(() => {
    const nums = orders.map((o) => Number(o.id.replace(/\D/g, "")) || 1048);
    return Math.max(1048, ...nums) + 1;
  }, [orders]);

  if (!hydrated) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-[#efefed] text-sm font-semibold text-[#555]">
        Cargando panel PIXEL CNC...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AdminAuthGate
        credentials={adminAuth}
        storeName={sender.storeName}
        onSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={setRootNode}
        data-theme={theme}
        data-palette={palette}
        className={`cb relative isolate min-h-screen w-full min-w-0 overflow-x-clip lg:h-[100dvh] lg:overflow-hidden ${className}`}
      >
        <style>{STYLE}</style>
        <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden lg:absolute" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>

        <div className="relative mx-auto flex w-full max-w-[100rem] flex-col lg:h-full">
          {/* Floating Left Dock (Desktop) / Bottom Bar (Mobile) */}
          <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center px-2 lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center lg:px-0">
            <motion.nav
              aria-label="Navegación principal"
              className="relative flex max-w-full gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-14px_rgba(10,20,30,.55),inset_0_0_0_1px_rgba(255,255,255,.12)] backdrop-blur-xl max-sm:gap-0.5 max-sm:p-1 max-sm:[&_.cb-dock-btn]:h-8 max-sm:[&_.cb-dock-btn]:w-8 lg:flex-col lg:p-2"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: EXPO }}
            >
              {NAV_PAGES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => go(p.id)}
                  aria-current={view === p.id ? "page" : undefined}
                  aria-label={p.label}
                  className="cb-dock-btn"
                >
                  <p.icon size={18} aria-hidden="true" />
                  {p.id === "orders" && openOrdersCount > 0 && (
                    <span className="absolute right-px top-0.5 h-[18px] min-w-[18px] rounded-full bg-[var(--cb-coral)] px-[5px] text-center text-[11px] font-bold leading-[18px] text-[#14202a]">
                      {openOrdersCount}
                    </span>
                  )}
                  <span className="cb-tipr">{p.label}</span>
                </button>
              ))}
              <span className="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto" aria-hidden="true" />
              <button
                type="button"
                aria-label="Nuevo pedido"
                onClick={() => {
                  setPrefillCust(null);
                  setPrefillQuote(null);
                  setNewOrderOpen(true);
                }}
                className="cb-dock-btn"
              >
                <Plus size={18} aria-hidden="true" />
                <span className="cb-tipr">Nuevo pedido</span>
              </button>
              <button
                type="button"
                aria-label="Notificaciones de pedidos"
                aria-expanded={bell}
                onClick={() => setBell((b) => !b)}
                className="cb-dock-btn"
              >
                <Bell size={18} aria-hidden="true" />
                {openOrdersCount > 0 && <span className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-[var(--cb-down)]" />}
                <span className="cb-tipr">Pendientes</span>
              </button>
              <button
                type="button"
                aria-label={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
                onClick={(e) => setThemeTo(theme === "dark" ? "light" : "dark", e.currentTarget)}
                className="cb-dock-btn"
              >
                {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                <span className="cb-tipr">Tema</span>
              </button>
              <button
                type="button"
                aria-label="Cerrar sesión"
                onClick={handleLogout}
                className="cb-dock-btn"
              >
                <LogOut size={17} />
                <span className="cb-tipr">Cerrar sesión</span>
              </button>

              {/* Pending orders popover */}
              <AnimatePresence>
                {bell && (
                  <div className="absolute bottom-[calc(100%+10px)] left-1/2 w-[min(340px,calc(100vw-24px))] -translate-x-1/2 lg:bottom-auto lg:left-[calc(100%+14px)] lg:top-1/2 lg:translate-x-0 lg:-translate-y-1/2">
                    <motion.div
                      role="dialog"
                      aria-label="Pedidos por atender"
                      className="cb-float overflow-hidden rounded-[22px] text-[var(--cb-text)]"
                      initial={{ opacity: 0, scale: 0.95, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97, y: 4 }}
                    >
                      <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-3">
                        <b className="text-sm font-bold">Cola activa ({openOrdersCount})</b>
                        <button type="button" className="text-xs font-semibold text-[var(--cb-primary-ink)]" onClick={() => setBell(false)}>
                          Cerrar
                        </button>
                      </div>
                      <ul className="m-0 list-none p-0">
                        {orders.filter(isOpenOrder).slice(0, 4).map((o) => (
                          <li key={o.id} className="border-b border-[var(--cb-line)] last:border-b-0">
                            <button
                              type="button"
                              onClick={() => {
                                setBell(false);
                                setOpenOrderId(o.id);
                              }}
                              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[var(--cb-well)]"
                            >
                              <Avatar initials={initialsOf(o.customerName)} hue={o.hue} size={30} />
                              <span className="min-w-0 flex-1">
                                <b className="block truncate text-[13px]">{o.id} · {o.customerName}</b>
                                <small className="cb-faint text-xs">{STATUS_LABEL[o.status]} · {cop(orderTotal(o))}</small>
                              </span>
                            </button>
                          </li>
                        ))}
                        {openOrdersCount === 0 && (
                          <li className="cb-faint px-4 py-4 text-center text-xs">
                            No hay pedidos pendientes en este momento.
                          </li>
                        )}
                      </ul>
                      <div className="flex items-center justify-between gap-2 border-t border-[var(--cb-line)] bg-[var(--cb-surface-2)] px-4 py-2.5 text-xs">
                        {pushPermission === "granted" && (pushEndpoint || !isSupabaseConfigured()) ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--cb-up)]">
                              <BellRing size={13} /> Push activo aquí
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setBell(false);
                                go("settings");
                              }}
                              className="font-semibold text-[var(--cb-primary-ink)] underline underline-offset-2"
                            >
                              Gestionar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={pushBusy}
                            onClick={() => void handleEnablePush()}
                            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--cb-pill)] px-3 py-1.5 text-xs font-bold text-[var(--cb-on-pill)]"
                          >
                            <BellRing size={13} />
                            {pushBusy ? "Activando..." : "Activar alertas en celular / PC"}
                          </button>
                        )}
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </motion.nav>
          </div>

          {/* Top Bar */}
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-5 lg:pl-[104px] lg:pr-7 lg:pt-[22px]">
            <button type="button" onClick={() => go("dashboard")} className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] text-left">
              <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[#151515] p-1.5 shadow-sm">
                <img src="/images/logo_pixel_cnc.svg" alt="PIXEL CNC" className="h-full w-full object-contain" />
              </span>
              <span className="grid min-w-0 leading-[1.2]">
                <b className="truncate text-[17px] font-bold tracking-[-0.02em] max-md:text-[15px]">{sender.storeName}</b>
                <small className="cb-muted whitespace-nowrap text-xs max-xl:hidden">Panel de pedidos y envíos</small>
              </span>
            </button>

            <div className="hidden min-w-0 justify-self-center lg:block">
              <PillTabs<View>
                label="Secciones"
                value={view}
                onSelect={go}
                items={[
                  { id: "dashboard", label: "Resumen" },
                  { id: "orders", label: "Pedidos", count: openOrdersCount },
                  { id: "products", label: "Productos", count: products.length },
                  { id: "quote", label: "Cotizador" },
                  { id: "customers", label: "Clientes", count: customers.length },
                  { id: "settings", label: "Ajustes" },
                ]}
              />
            </div>

            <div className="flex items-center gap-2 justify-self-end">
              <AdminUpdatesTourButton
                open={tourOpen}
                stepIndex={tourStep}
                hasUnseen={hasUnseenUpdate}
                portalContainer={portalEl}
                onToggleOpen={() => {
                  if (tourOpen) {
                    setTourOpen(false);
                    markCurrentAdminReleaseSeen();
                    setHasUnseenUpdate(false);
                  } else {
                    setTourStep(0);
                    go(ADMIN_UPDATE_TOUR[0]?.targetView ?? "dashboard");
                    setTourOpen(true);
                  }
                }}
                onStepChange={(idx, targetView) => {
                  setTourStep(idx);
                  go(targetView);
                }}
                onDismiss={() => {
                  setTourOpen(false);
                  markCurrentAdminReleaseSeen();
                  setHasUnseenUpdate(false);
                }}
              />
              {isSupabaseConfigured() && (
                <button
                  type="button"
                  onClick={() => void loadFromCloud(true)}
                  title={
                    cloudStatus === "connected"
                      ? "Conectado a Supabase en vivo — clic para sincronizar"
                      : "Falta ejecutar supabase/schema.sql en Supabase"
                  }
                  className={`cb-btn cb-btn-sm ${
                    cloudStatus === "schema-missing"
                      ? "!bg-[var(--cb-warn-soft)] !text-[var(--cb-warn)]"
                      : ""
                  }`}
                >
                  {cloudSyncing ? (
                    <RefreshCw size={13} className="animate-spin" />
                  ) : (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        cloudStatus === "connected" ? "bg-[var(--cb-up)]" : "bg-[var(--cb-warn)]"
                      }`}
                    />
                  )}
                  <span className="max-md:hidden">
                    {cloudStatus === "connected" ? "Supabase" : "Falta SQL"}
                  </span>
                </button>
              )}
              <a href="/" className="cb-btn cb-btn-sm no-underline">
                <ExternalLink size={14} />
                <span className="max-sm:hidden">Ver tienda</span>
              </a>
              <span
                className="grid h-10 w-10 place-items-center rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)]"
                title={adminEmail ? `${sender.ownerName} (${adminEmail})` : sender.ownerName}
              >
                <Avatar initials={initialsOf(sender.ownerName)} hue={24} size={34} />
              </span>
            </div>
          </header>

          {/* Main scrollable content */}
          <main ref={mainRef} className="cb-scroll min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:overflow-y-auto lg:pb-10 lg:pl-[104px] lg:pr-7">
            <div className="mb-5 flex min-h-12 flex-wrap items-center gap-x-6 gap-y-3 max-md:mb-4">
              <RiseTitle key={view} text={TITLES[view]} />
              <div
                className="ml-auto inline-flex h-[34px] items-center gap-[7px] rounded-full bg-[var(--cb-mint)] pl-3 pr-[13px] text-[13px] font-semibold text-[#14202a] [.cb[data-palette=mono][data-theme=dark]_&]:bg-[var(--cb-glass-2)] [.cb[data-palette=mono][data-theme=dark]_&]:text-[var(--cb-text)] [.cb[data-palette=mono]:not([data-theme=dark])_&]:shadow-[inset_0_0_0_1px_var(--cb-line)]"
                title="Pedidos pendientes, en corte o listos por entregar"
              >
                <span className="cb-ping relative h-[7px] w-[7px] rounded-full bg-current" aria-hidden="true" />
                <Odometer value={openOrdersCount} />
                <span className="font-medium max-sm:hidden">abiertos</span>
              </div>
            </div>

            {cloudStatus === "schema-missing" && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-[var(--cb-warn-soft)] px-4 py-3.5 text-[var(--cb-warn)] ring-1 ring-current/20">
                <div className="flex min-w-0 items-start gap-2.5">
                  <Database size={18} className="mt-0.5 flex-none" />
                  <div className="min-w-0 text-[13px] leading-snug">
                    <b className="block font-bold">Solo falta 1 paso en Supabase: crear las tablas</b>
                    <span className="opacity-90">
                      Abre <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11.5px]">supabase/schema.sql</code>, copia todo el código, pégalo en <b>Supabase → SQL Editor → Run</b> y luego pulsa reintentar.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void loadFromCloud(true)}
                  disabled={cloudSyncing}
                  className="cb-btn cb-btn-sm cb-btn-ink"
                >
                  <RefreshCw size={13} className={cloudSyncing ? "animate-spin" : ""} /> Reintentar conexión
                </button>
              </div>
            )}

            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={view} exit={{ opacity: 0, y: -6, transition: { duration: 0.16 } }}>
                {view === "dashboard" && (
                  <DashboardView
                    orders={orders}
                    storeName={sender.storeName}
                    onGo={go}
                    onNewOrder={() => {
                      setPrefillCust(null);
                      setPrefillQuote(null);
                      setNewOrderOpen(true);
                    }}
                    toast={toast}
                  />
                )}
                {view === "orders" && (
                  <OrdersView
                    orders={orders}
                    onOpen={(id) => {
                      setOpenOrderEditMode(false);
                      setOpenOrderId(id);
                    }}
                    onEdit={(id) => {
                      setOpenOrderEditMode(true);
                      setOpenOrderId(id);
                    }}
                    onLabel={setLabelOrderId}
                    onAskDelete={setConfirmDeleteOrder}
                    onNewOrder={() => {
                      setPrefillCust(null);
                      setPrefillQuote(null);
                      setNewOrderOpen(true);
                    }}
                  />
                )}
                {view === "products" && (
                  <ProductsManager
                    products={products}
                    categories={categories}
                    shippingRules={productShippingRules}
                    defaultOriginCity={sender.city}
                    defaultOriginDepartment={sender.department}
                    prefillProduct={prefillProduct}
                    onClearPrefillProduct={() => setPrefillProduct(null)}
                    onSaveProduct={handleSaveProduct}
                    onDeleteProduct={handleDeleteProduct}
                    onToggleActive={handleToggleProductActive}
                    onAddCategory={handleAddCategory}
                    onRemoveCategory={handleRemoveCategory}
                    toast={toast}
                  />
                )}
                {view === "quote" && (
                  <QuoteCalculatorView
                    config={quoteConfig}
                    storeName={sender.storeName}
                    onChangeConfig={handleQuoteConfigChange}
                    onCreateOrderFromQuote={(quoteLine) => {
                      setPrefillCust(null);
                      setPrefillQuote(quoteLine);
                      setNewOrderOpen(true);
                    }}
                    onCreateProductFromQuote={(productDraft) => {
                      setPrefillProduct(productDraft);
                      go("products");
                    }}
                    toast={toast}
                  />
                )}
                {view === "customers" && (
                  <CustomersView
                    customers={customers}
                    orders={orders}
                    onSelectCustomer={(c) => setEditCust({ data: c, isNew: false })}
                    onNewCustomer={() =>
                      setEditCust({
                        isNew: true,
                        data: {
                          id: `c-${Date.now().toString(36)}`,
                          fullName: "",
                          phone: "",
                          documentId: "",
                          address: "",
                          neighborhood: "",
                          city: "Bucaramanga",
                          department: "Santander",
                          segment: "Detal",
                          hue: Math.floor(Math.random() * 340),
                        },
                      })
                    }
                    onNewOrderFor={(c) => {
                      setPrefillCust(c);
                      setPrefillQuote(null);
                      setNewOrderOpen(true);
                    }}
                  />
                )}
                {view === "settings" && (
                  <SettingsView
                    sender={sender}
                    onSaveSender={handleSaveSender}
                    adminAuth={adminAuth}
                    onSaveAuth={setAdminAuth}
                    products={products}
                    onUpdatePrice={handleUpdatePrice}
                    theme={theme}
                    palette={palette}
                    onTheme={setThemeTo}
                    onPalette={handlePaletteChange}
                    onResetDemo={handleResetDemo}
                    cloudStatus={cloudStatus}
                    adminEmail={adminEmail}
                    ordersCount={orders.length}
                    cloudSyncing={cloudSyncing}
                    onSyncCloud={() => void loadFromCloud(true)}
                    onSeedDemoOrdersCloud={() => void handleSeedDemoOrdersCloud()}
                    pushPermission={pushPermission}
                    pushEndpoint={pushEndpoint}
                    pushDevices={pushDevices}
                    pushTableMissing={pushTableMissing}
                    pushServerConfig={pushServerConfig}
                    pushBusy={pushBusy}
                    soundEnabled={soundEnabled}
                    onEnablePush={() => void handleEnablePush()}
                    onDisablePush={() => void handleDisablePush()}
                    onTestPush={() => void handleTestPush()}
                    onRemovePushDevice={(ep) => void handleRemovePushDevice(ep)}
                    onToggleSound={handleToggleSound}
                    toast={toast}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Sheets & Shipping Label Modal */}
        <OrderSheet
          order={orders.find((o) => o.id === openOrderId) ?? null}
          products={products}
          categories={categories}
          originCity={sender.city}
          originDepartment={sender.department}
          initialEditing={openOrderEditMode}
          onClose={() => {
            setOpenOrderId(null);
            setOpenOrderEditMode(false);
          }}
          onAdvance={advanceOrder}
          onTogglePaid={toggleOrderPaid}
          onSaveOrder={handleUpdateOrder}
          onOpenLabel={(id) => {
            setOpenOrderId(null);
            setOpenOrderEditMode(false);
            setLabelOrderId(id);
          }}
          onAskDelete={setConfirmDeleteOrder}
        />

        {/* Confirmation Popup for Deleting an Order */}
        <AnimatePresence>
          {confirmDeleteOrder && (
            <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
              <motion.div
                className="absolute inset-0 bg-black/50 backdrop-blur-[5px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setConfirmDeleteOrder(null)}
              />
              <motion.div
                role="alertdialog"
                aria-modal="true"
                aria-label={`Confirmar eliminación de orden ${confirmDeleteOrder.id}`}
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                transition={{ duration: 0.25, ease: EXPO }}
                className="cb-float relative z-10 grid w-full max-w-[400px] gap-4 rounded-[26px] p-6"
              >
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-[var(--cb-down-soft)] text-[var(--cb-down)]">
                    <AlertTriangle size={20} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[18px] font-bold leading-snug">
                      ¿Eliminar pedido {confirmDeleteOrder.id}?
                    </h2>
                    <p className="cb-muted mt-1 text-[13px] leading-relaxed">
                      Esta acción quitará el pedido de la cola y de las métricas del panel. Si el cliente canceló,
                      puedes eliminarlo sin problema.
                    </p>
                  </div>
                </div>

                <div className="cb-well rounded-2xl p-3 text-xs">
                  <b className="block font-bold">{confirmDeleteOrder.customerName}</b>
                  <span className="cb-muted">
                    {orderUnits(confirmDeleteOrder)} pieza(s) · {cop(orderTotal(confirmDeleteOrder))} COP ·{" "}
                    {STATUS_LABEL[confirmDeleteOrder.status]}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    className="cb-btn cb-btn-ghost"
                    onClick={() => setConfirmDeleteOrder(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#dc2626] px-4 text-[13.5px] font-bold text-white shadow-sm transition hover:bg-[#b91c1c] cursor-pointer"
                    onClick={() => handleConfirmDeleteOrder(confirmDeleteOrder)}
                  >
                    <Trash2 size={15} /> Sí, eliminar pedido
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <CustomerSheet
          customer={editCust?.data ?? null}
          isNew={editCust?.isNew ?? false}
          orders={orders}
          onClose={() => setEditCust(null)}
          onSave={handleSaveCustomer}
          onNewOrder={(c) => {
            setEditCust(null);
            setPrefillCust(c);
            setPrefillQuote(null);
            setNewOrderOpen(true);
          }}
          onOpenLabel={(id) => {
            setEditCust(null);
            setLabelOrderId(id);
          }}
        />

        <NewOrderSheet
          open={newOrderOpen}
          onClose={() => {
            setNewOrderOpen(false);
            setPrefillQuote(null);
          }}
          products={products}
          categories={categories}
          customers={customers}
          prefillCustomer={prefillCust}
          prefillQuote={prefillQuote}
          nextOrderNumber={nextOrderNumber}
          defaultCarrier={sender.defaultCarrier}
          originCity={sender.city}
          originDepartment={sender.department}
          onCreate={handleCreateOrder}
        />

        <ShippingLabelModal
          order={orders.find((o) => o.id === labelOrderId) ?? null}
          sender={sender}
          onClose={() => setLabelOrderId(null)}
          onUpdateShipping={updateShipping}
          toast={toast}
        />

        {/* Toasts */}
        <div className="pointer-events-none fixed inset-x-3 bottom-[92px] z-[90] grid justify-items-center gap-2 lg:bottom-[18px]" role="status" aria-live="polite">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                layout
                className="pointer-events-auto flex max-w-[min(400px,calc(100vw-36px))] items-center gap-2.5 rounded-full bg-[var(--cb-pill)] py-2.5 pl-2.5 pr-4 text-[13.5px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
              >
                <span className="grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-[var(--cb-mint)] text-[#14202a]">
                  <Check size={14} strokeWidth={2.4} />
                </span>
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
