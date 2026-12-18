-- ============================================================================
-- PIXEL CNC — Constantes privadas del Cotizador Láser (Solo Admin autenticado)
-- Opcional: ejecútalo en Supabase -> SQL Editor -> Run si deseas sincronizar
-- tus constantes de materiales/láminas entre tu PC y tu celular.
-- ============================================================================

create table if not exists public.admin_quote_config (
  id text primary key default 'default',
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.admin_quote_config enable row level security;

-- 100% PRIVADO: ningún visitante anónimo puede leer costos de láminas ni márgenes
drop policy if exists "admin_quote_config_admin_all" on public.admin_quote_config;
create policy "admin_quote_config_admin_all" on public.admin_quote_config
  for all to authenticated using (true) with check (true);
