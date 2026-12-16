-- ============================================================================
-- PIXEL CNC — Notificaciones Push (Celular Android/iPhone y PC Barra de Tareas)
-- Ejecuta este script UNA SOLA VEZ en: Supabase -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Marca en orders para garantizar máximo 1 push por pedido nuevo (anti-duplicados)
alter table public.orders
  add column if not exists push_notified boolean not null default false;

-- 2. Suscripciones Web Push (dispositivos del Admin y clientes que activen aviso)
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  role text not null default 'admin' check (role in ('admin', 'customer')),
  order_id text,
  device_label text not null default 'Dispositivo',
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_role
  on public.push_subscriptions (role);

create index if not exists idx_push_subscriptions_order
  on public.push_subscriptions (order_id)
  where order_id is not null;

-- 3. Seguridad RLS: nadie anónimo puede leer endpoints ni llaves de suscripción
alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_admin_all" on public.push_subscriptions;
create policy "push_subscriptions_admin_all" on public.push_subscriptions
  for all to authenticated using (true) with check (true);

-- 4. RPC segura para que un cliente recién confirmado active aviso de estado de SU orden
create or replace function public.register_customer_push(
  p_order_id text,
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_device_label text default 'Celular cliente',
  p_user_agent text default ''
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
begin
  if p_order_id is null or length(trim(p_order_id)) < 3 then
    return false;
  end if;
  if p_endpoint is null or left(trim(p_endpoint), 8) <> 'https://' then
    return false;
  end if;

  -- Solo permite suscribirse a una orden real creada en las últimas 2 horas
  select exists (
    select 1
    from public.orders
    where id = trim(p_order_id)
      and created_at >= now() - interval '2 hours'
  ) into v_valid;

  if not v_valid then
    return false;
  end if;

  insert into public.push_subscriptions (
    endpoint, p256dh, auth, role, order_id, device_label, user_agent, updated_at
  ) values (
    trim(p_endpoint),
    trim(p_p256dh),
    trim(p_auth),
    'customer',
    trim(p_order_id),
    coalesce(nullif(trim(p_device_label), ''), 'Cliente'),
    coalesce(left(p_user_agent, 200), ''),
    now()
  )
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    role = 'customer',
    order_id = excluded.order_id,
    device_label = excluded.device_label,
    user_agent = excluded.user_agent,
    updated_at = now();

  return true;
end;
$$;

grant execute on function public.register_customer_push(text, text, text, text, text, text) to anon, authenticated;
