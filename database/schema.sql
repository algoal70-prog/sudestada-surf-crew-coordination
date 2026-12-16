-- Sudestada Escuela de Surf
-- Ejecutar completo en el SQL Editor de un proyecto gratuito propio de Supabase.
-- La clave service_role nunca se usa en el navegador.
--
-- Las reglas viven en dos lugares que dicen lo mismo: src/lib/business.ts (modo demo y pruebas)
-- y los procedimientos de este archivo (datos reales). Las tablas con reglas solo se escriben
-- por procedimiento: el navegador las lee y RLS decide qué filas ve cada rol.

create extension if not exists pgcrypto;

create type public.app_role as enum ('coordinacion', 'responsable', 'profe', 'equipo');

-- ───────────────────────── Tablas ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null default '',
  specialty text,
  created_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now()
);

-- Catálogo de disciplinas. Precios, proporciones y mínimos son de ejemplo y se editan acá.
create table public.activity_rules (
  activity text primary key,
  ratio integer not null,
  price_per_block numeric(14,2) not null,
  min_participants integer not null,
  min_age integer,
  max_age integer,
  board_category text check (board_category in ('Tabla', 'SUP')),
  needs_buoy boolean not null default false,
  block_minutes integer not null default 50
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('Colegio', 'Universidad', 'Egresados', 'Cumpleaños de 15', 'Despedida', 'Equipo de trabajo', 'Gimnasio o club deportivo', 'Familia')),
  contact_name text not null,
  email text not null default '',
  phone text not null default '',
  responsible_id uuid not null references public.profiles(id) on delete restrict,
  age_range text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- Cada versión de un presupuesto es una fila; root_id une las versiones de una misma solicitud.
create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  root_id uuid not null,
  version integer not null default 1,
  group_id uuid not null references public.groups(id) on delete restrict,
  activity text not null references public.activity_rules(activity),
  requested_date date not null,
  shift text not null check (shift in ('Mañana', 'Mediodía', 'Tarde')),
  participants integer not null check (participants > 0),
  blocks integer not null check (blocks between 1 and 3),
  min_age integer not null,
  max_age integer not null,
  extra_lifeguards integer not null default 0 check (extra_lifeguards >= 0),
  snack boolean not null default false,
  unit_price numeric(14,2) not null,
  lifeguard_extra_total numeric(14,2) not null default 0,
  snack_total numeric(14,2) not null default 0,
  total numeric(14,2) not null,
  internal_cost numeric(14,2) not null,
  deposit_amount numeric(14,2) not null,
  status text not null default 'solicitud' check (status in ('solicitud', 'presupuestada', 'cambios_pedidos', 'aprobada_sin_sena', 'confirmada', 'reemplazada', 'vencida')),
  valid_until timestamptz,
  approved_at timestamptz,
  change_note text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (root_id, version)
);

create table public.work_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null default 'grupo' check (kind in ('grupo', 'individual')),
  proposal_id uuid unique references public.proposals(id) on delete restrict,
  group_id uuid references public.groups(id) on delete restrict,
  student_name text,
  activity text not null references public.activity_rules(activity),
  date date not null,
  shift text not null check (shift in ('Mañana', 'Mediodía', 'Tarde')),
  start_time text not null,
  end_time text not null,
  participants integer not null check (participants > 0),
  blocks integer not null check (blocks between 1 and 3),
  extra_lifeguards integer not null default 0,
  snack boolean not null default false,
  unit_price numeric(14,2) not null,
  total numeric(14,2) not null,
  deposit_amount numeric(14,2) not null default 0,
  status text not null default 'confirmada' check (status in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada', 'cerrada', 'cancelada')),
  shortages jsonb not null default '[]',
  reschedule_count integer not null default 0,
  original_date date,
  alert_since timestamptz,
  return_checked boolean not null default false,
  closed_at timestamptz,
  cancelled_at timestamptz,
  meeting_point text not null default 'Puesto Sudestada · Playa Grande',
  created_at timestamptz not null default now()
);

-- La lista se puede cargar desde la solicitud (request_id) y pasa a la orden al registrar la seña.
create table public.order_members (
  id uuid primary key default gen_random_uuid(),
  request_id uuid,
  order_id uuid references public.work_orders(id) on delete cascade,
  full_name text not null,
  age integer not null check (age between 4 and 99),
  weight_kg numeric(5,1) not null check (weight_kg > 0),
  wetsuit_size text not null check (wetsuit_size in ('XS', 'S', 'M', 'L', 'XL')),
  experience text not null check (experience in ('Primera vez', 'Principiante', 'Intermedio', 'Avanzado')),
  medical_notes text not null default '',
  present boolean,
  created_at timestamptz not null default now()
);

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  asset_code text not null unique,
  name text not null,
  category text not null check (category in ('Tabla', 'SUP', 'Traje', 'Boya', 'Chaleco', 'Material')),
  size text not null default '',
  status text not null default 'disponible' check (status in ('disponible', 'secando', 'en_reparacion', 'baja')),
  condition text not null default 'Bueno' check (condition in ('Nuevo', 'Bueno', 'Regular')),
  purchase_date date
);

-- Cada turno de cada fecha es un registro nuevo: la clave única impide reservar dos veces la misma unidad.
create table public.equipment_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.work_orders(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete restrict,
  member_id uuid references public.order_members(id) on delete set null,
  date date not null,
  shift text not null,
  created_at timestamptz not null default now(),
  unique (item_id, date, shift)
);

create table public.crew_members (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  full_name text not null,
  phone text not null default '',
  specialties text[] not null default '{}',
  active boolean not null default true
);

create table public.crew_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.work_orders(id) on delete cascade,
  crew_member_id uuid not null references public.crew_members(id) on delete restrict,
  role text not null check (role in ('profe', 'guardavida')),
  date date not null,
  shift text not null,
  hourly_rate numeric(14,2) not null,
  planned_hours numeric(5,2) not null,
  actual_hours numeric(5,2) check (actual_hours between 0 and 12),
  settlement_id uuid,
  unique (crew_member_id, date, shift)
);

create table public.sea_reports (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  shift text not null check (shift in ('Mañana', 'Mediodía', 'Tarde')),
  status text not null check (status in ('apto', 'restringido', 'no_apto')),
  notes text not null default '',
  updated_at timestamptz not null default now(),
  unique (date, shift)
);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  crew_member_id uuid not null references public.crew_members(id) on delete restrict,
  period text not null,
  status text not null default 'emitida' check (status in ('emitida', 'pagada')),
  lines jsonb not null default '[]',
  hours numeric(7,2) not null,
  amount numeric(14,2) not null,
  adjustment_total numeric(14,2) not null default 0,
  total numeric(14,2) not null,
  issued_at timestamptz not null default now(),
  paid_at timestamptz
);
alter table public.crew_assignments add constraint crew_assignments_settlement_fk foreign key (settlement_id) references public.settlements(id);

create table public.settlement_adjustments (
  id uuid primary key default gen_random_uuid(),
  crew_member_id uuid not null references public.crew_members(id) on delete restrict,
  amount numeric(14,2) not null check (amount <> 0),
  reason text not null,
  source_settlement_id uuid not null references public.settlements(id),
  applied_settlement_id uuid references public.settlements(id),
  created_at timestamptz not null default now()
);

create table public.movements (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.work_orders(id) on delete restrict,
  type text not null check (type in ('cobro', 'devolucion', 'ajuste', 'costo_cuadrilla', 'desgaste', 'liquidacion')),
  concept text not null,
  amount numeric(14,2) not null check (amount > 0),
  direction text not null check (direction in ('entrada', 'salida', 'interno')),
  method text not null check (method in ('Transferencia', 'Efectivo', 'Interno')),
  activity text,
  recipient_id uuid references public.profiles(id) on delete restrict,
  settlement_id uuid references public.settlements(id),
  date date not null default current_date,
  created_at timestamptz not null default now()
);

create table public.damage_reports (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id) on delete restrict,
  order_id uuid references public.work_orders(id) on delete restrict,
  description text not null,
  repair_cost numeric(14,2) not null default 0 check (repair_cost >= 0),
  status text not null default 'en_reparacion' check (status in ('en_reparacion', 'reparado')),
  reported_at timestamptz not null default now(),
  repaired_at timestamptz
);

-- Bitácora: un comando por acción. Solo los aplicados tienen revisión (consecutiva) y evento.
create table public.commands (
  id uuid primary key,
  type text not null,
  label text not null,
  target_id uuid,
  actor_id uuid not null,
  actor_name text not null,
  status text not null check (status in ('aplicado', 'rechazado')),
  revision integer unique,
  event text,
  reason text,
  payload jsonb,
  result jsonb,
  created_at timestamptz not null default now(),
  check ((status = 'aplicado') = (revision is not null and event is not null))
);

-- Cambio propuesto sobre un registro existente: lo crea una persona y lo revisa otra.
create table public.change_proposals (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('cambiar_talle', 'mover_turno')),
  order_id uuid not null references public.work_orders(id) on delete cascade,
  member_id uuid references public.order_members(id) on delete cascade,
  wetsuit_size text,
  date date,
  shift text,
  reason text not null,
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  revision integer not null default 1,
  created_by uuid not null,
  created_by_name text not null,
  reviewed_by uuid,
  reviewed_by_name text,
  review_note text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  check (reviewed_by is null or reviewed_by <> created_by)
);

create index groups_responsible_id_idx on public.groups(responsible_id);
create index proposals_group_id_idx on public.proposals(group_id);
create index proposals_root_id_idx on public.proposals(root_id);
create index work_orders_group_id_idx on public.work_orders(group_id);
create index work_orders_date_shift_idx on public.work_orders(date, shift);
create index order_members_order_id_idx on public.order_members(order_id);
create index order_members_request_id_idx on public.order_members(request_id);
create index equipment_reservations_order_id_idx on public.equipment_reservations(order_id);
create index crew_members_profile_id_idx on public.crew_members(profile_id);
create index crew_assignments_order_id_idx on public.crew_assignments(order_id);
create index movements_order_id_idx on public.movements(order_id);
create index movements_recipient_id_idx on public.movements(recipient_id);
create index damage_reports_item_id_idx on public.damage_reports(item_id);
create index settlements_crew_member_id_idx on public.settlements(crew_member_id);
create index change_proposals_order_id_idx on public.change_proposals(order_id);

-- ───────────────────────── Permisos de tabla ─────────────────────────
-- El navegador solo lee. Las excepciones: su propio perfil y el alta de grupos por coordinación.
grant select on all tables in schema public to authenticated;
grant update (full_name, phone, specialty) on public.profiles to authenticated;
grant insert, update on public.groups to authenticated;
grant all on all tables in schema public to service_role;

-- ───────────────────────── Alta de usuarios y roles ─────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, specialty)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'specialty', '')
  );
  insert into public.user_roles (user_id, role) values (new.id, 'responsable');
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.can_access_group(_group_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.groups g where g.id = _group_id and g.responsible_id = (select auth.uid()))
  or exists (
    select 1 from public.work_orders o
    join public.crew_assignments a on a.order_id = o.id
    join public.crew_members c on c.id = a.crew_member_id
    where o.group_id = _group_id and c.profile_id = (select auth.uid())
  )
$$;

create or replace function public.can_access_order(_order_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.work_orders o join public.groups g on g.id = o.group_id
    where o.id = _order_id and g.responsible_id = (select auth.uid())
  ) or exists (
    select 1 from public.crew_assignments a join public.crew_members c on c.id = a.crew_member_id
    where a.order_id = _order_id and c.profile_id = (select auth.uid())
  )
$$;

create or replace function public.owns_request(_root_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.proposals p join public.groups g on g.id = p.group_id
    where p.root_id = _root_id and g.responsible_id = (select auth.uid())
  )
$$;

create or replace function public.is_coordination()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role((select auth.uid()), 'coordinacion')
$$;

create or replace function public.is_equipment()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role((select auth.uid()), 'equipo')
$$;

-- ───────────────────────── RLS: qué filas lee cada rol ─────────────────────────
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.activity_rules enable row level security;
alter table public.groups enable row level security;
alter table public.proposals enable row level security;
alter table public.work_orders enable row level security;
alter table public.order_members enable row level security;
alter table public.inventory_items enable row level security;
alter table public.equipment_reservations enable row level security;
alter table public.crew_members enable row level security;
alter table public.crew_assignments enable row level security;
alter table public.sea_reports enable row level security;
alter table public.settlements enable row level security;
alter table public.settlement_adjustments enable row level security;
alter table public.movements enable row level security;
alter table public.damage_reports enable row level security;
alter table public.commands enable row level security;
alter table public.change_proposals enable row level security;

create policy "Perfil propio o coordinación" on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.is_coordination()));
create policy "Actualizar perfil propio" on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Rol propio o coordinación" on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_coordination()));
create policy "Catálogo visible" on public.activity_rules for select to authenticated using (true);
create policy "Mar visible" on public.sea_reports for select to authenticated using (true);

create policy "Grupos por rol" on public.groups for select to authenticated
using ((select public.is_coordination()) or (select public.is_equipment()) or (select public.can_access_group(id)));
create policy "Coordinación crea grupos" on public.groups for insert to authenticated with check ((select public.is_coordination()));
create policy "Responsable crea su grupo" on public.groups for insert to authenticated
  with check (responsible_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'responsable')));
create policy "Coordinación actualiza grupos" on public.groups for update to authenticated
using ((select public.is_coordination())) with check ((select public.is_coordination()));

-- El responsable de grupo solo ve su propuesta, su orden y su lista de integrantes.
create policy "Solicitudes de coordinación o del responsable" on public.proposals for select to authenticated
using ((select public.is_coordination()) or exists (select 1 from public.groups g where g.id = group_id and g.responsible_id = (select auth.uid())));
create policy "Órdenes por rol" on public.work_orders for select to authenticated
using ((select public.is_coordination()) or (select public.is_equipment()) or (select public.can_access_order(id)));
create policy "Integrantes por rol" on public.order_members for select to authenticated
using (
  (select public.is_coordination()) or (select public.is_equipment())
  or (order_id is not null and (select public.can_access_order(order_id)))
  or (request_id is not null and (select public.owns_request(request_id)))
);

-- El encargado de equipo ve inventario, reservas y daños.
create policy "Inventario de equipo y coordinación" on public.inventory_items for select to authenticated
using ((select public.is_coordination()) or (select public.is_equipment()));
create policy "Reservas de equipo y coordinación" on public.equipment_reservations for select to authenticated
using ((select public.is_coordination()) or (select public.is_equipment()));
create policy "Daños de equipo y coordinación" on public.damage_reports for select to authenticated
using ((select public.is_coordination()) or (select public.is_equipment()));

-- El profe ve sus jornadas y su liquidación.
create policy "Cuadrilla propia o coordinación" on public.crew_members for select to authenticated
using (profile_id = (select auth.uid()) or (select public.is_coordination()));
create policy "Asignaciones propias o coordinación" on public.crew_assignments for select to authenticated
using ((select public.is_coordination()) or exists (select 1 from public.crew_members c where c.id = crew_member_id and c.profile_id = (select auth.uid())));
create policy "Liquidaciones propias o coordinación" on public.settlements for select to authenticated
using ((select public.is_coordination()) or exists (select 1 from public.crew_members c where c.id = crew_member_id and c.profile_id = (select auth.uid())));
create policy "Ajustes propios o coordinación" on public.settlement_adjustments for select to authenticated
using ((select public.is_coordination()) or exists (select 1 from public.crew_members c where c.id = crew_member_id and c.profile_id = (select auth.uid())));
create policy "Movimientos de coordinación o destinatario" on public.movements for select to authenticated
using ((select public.is_coordination()) or recipient_id = (select auth.uid()));

create policy "Bitácora de coordinación" on public.commands for select to authenticated using ((select public.is_coordination()));
create policy "Cambios propios o coordinación" on public.change_proposals for select to authenticated
using ((select public.is_coordination()) or created_by = (select auth.uid()));

-- Los movimientos no se cambian ni se borran, ni siquiera por error administrativo.
create or replace function public.prevent_movement_mutation()
returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'Los movimientos son inmutables; registrá un ajuste';
end;
$$;
create trigger movements_are_immutable before update or delete on public.movements
for each row execute function public.prevent_movement_mutation();

-- Una liquidación emitida no se edita: solo puede pasar a pagada.
create or replace function public.protect_settlement()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then raise exception 'Una liquidación emitida no se borra'; end if;
  if new.lines is distinct from old.lines or new.hours <> old.hours or new.amount <> old.amount
     or new.adjustment_total <> old.adjustment_total or new.total <> old.total or new.period <> old.period
     or new.crew_member_id <> old.crew_member_id then
    raise exception 'Una liquidación emitida no se edita; corregí con un ajuste en la siguiente';
  end if;
  return new;
end;
$$;
create trigger settlements_are_frozen before update or delete on public.settlements
for each row execute function public.protect_settlement();

-- ───────────────────────── Funciones de regla (internas) ─────────────────────────
create or replace function public._require(variadic p_roles public.app_role[])
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = any(p_roles)) then
    raise exception 'Tu rol no permite esta acción';
  end if;
end;
$$;

create or replace function public._shift_hour(p_shift text, p_end boolean default false)
returns integer language sql immutable as $$
  select case p_shift
    when 'Mañana' then case when p_end then 12 else 9 end
    when 'Mediodía' then case when p_end then 15 else 12 end
    else case when p_end then 19 else 15 end end
$$;

create or replace function public._shift_start(p_date date, p_shift text)
returns timestamptz language sql immutable as $$
  select (p_date + make_interval(hours => public._shift_hour(p_shift))) at time zone 'America/Argentina/Buenos_Aires'
$$;

-- Bloques de 50 minutos (40 en Peque Surf) más 10 de cambio.
create or replace function public._end_time(p_shift text, p_blocks integer, p_activity text)
returns text language sql stable set search_path = public as $$
  select to_char(make_interval(mins => public._shift_hour(p_shift) * 60 + (p_blocks - 1) * 60
    + (select block_minutes from public.activity_rules where activity = p_activity)), 'HH24:MI')
$$;

-- Medida de tabla según el peso declarado (tabla de ejemplo).
create or replace function public._board_size(p_activity text, p_weight numeric)
returns text language sql stable set search_path = public as $$
  select case (select board_category from public.activity_rules where activity = p_activity)
    when 'Tabla' then case when p_weight <= 30 then '6 pies' when p_weight <= 55 then '7 pies' when p_weight <= 80 then '8 pies' else '9 pies' end
    when 'SUP' then case when p_weight <= 75 then '10''6"' else '11''6"' end
    else null end
$$;

create or replace function public._fortnight(p_date date)
returns text language sql immutable as $$
  select to_char(p_date, 'YYYY-MM') || '-' || case when extract(day from p_date) <= 15 then '1' else '2' end
$$;

create or replace function public._next_fortnight(p_period text)
returns text language sql immutable as $$
  select case when right(p_period, 1) = '1' then left(p_period, 7) || '-2'
    else to_char((left(p_period, 7) || '-01')::date + interval '1 month', 'YYYY-MM') || '-1' end
$$;

-- Mínimos reales y de prueba, edades y tope de 3 bloques por orden.
create or replace function public._validate_request(p_activity text, p_participants integer, p_blocks integer, p_min_age integer, p_max_age integer)
returns void language plpgsql stable set search_path = public as $$
declare r public.activity_rules%rowtype;
begin
  select * into r from public.activity_rules where activity = p_activity;
  if not found then raise exception 'Disciplina inexistente'; end if;
  if p_participants < r.min_participants then raise exception '% se arma desde % integrantes', p_activity, r.min_participants; end if;
  if p_blocks not between 1 and 3 then raise exception 'Un turno admite hasta 3 bloques por orden'; end if;
  if p_min_age > p_max_age then raise exception 'La edad mínima no puede superar a la máxima'; end if;
  if r.min_age is not null and p_min_age < r.min_age then raise exception '% tiene edad mínima de % años', p_activity, r.min_age; end if;
  if r.max_age is not null and p_max_age > r.max_age then raise exception '% es de % a % años', p_activity, r.min_age, r.max_age; end if;
end;
$$;

-- Reserva una unidad libre en el turno. Devuelve null si no hay: eso es un faltante.
create or replace function public._take_item(p_order uuid, p_member uuid, p_date date, p_shift text, p_category text, p_size text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_item uuid;
begin
  select i.id into v_item from public.inventory_items i
  where i.category = p_category and i.status = 'disponible' and (p_size is null or i.size = p_size)
    and not exists (select 1 from public.equipment_reservations er where er.item_id = i.id and er.date = p_date and er.shift = p_shift)
  order by i.asset_code limit 1;
  if v_item is not null then
    insert into public.equipment_reservations (order_id, item_id, member_id, date, shift) values (p_order, v_item, p_member, p_date, p_shift);
  end if;
  return v_item;
end;
$$;

-- Para los cupos sin datos se toma la medida con más unidades libres, así las escasas quedan para quien las necesita.
create or replace function public._largest_size(p_date date, p_shift text, p_category text)
returns text language sql stable security definer set search_path = public as $$
  select i.size from public.inventory_items i
  where i.category = p_category and i.status = 'disponible'
    and not exists (select 1 from public.equipment_reservations er where er.item_id = i.id and er.date = p_date and er.shift = p_shift)
  group by i.size order by count(*) desc, i.size limit 1
$$;

create or replace function public._missing(p_missing jsonb, p_category text, p_size text)
returns jsonb language sql immutable as $$
  select jsonb_set(p_missing, array[p_category || '|' || coalesce(p_size, '')],
    to_jsonb(coalesce((p_missing ->> (p_category || '|' || coalesce(p_size, '')))::integer, 0) + 1))
$$;

-- Reserva equipo por medida y talle, arma la cuadrilla y deja la orden en
-- Confirmada, Confirmada con faltantes, Reprogramada o En alerta. Devuelve los faltantes.
create or replace function public._refresh_order(p_order_id uuid)
returns text[] language plpgsql security definer set search_path = public as $$
declare
  o public.work_orders%rowtype;
  r public.activity_rules%rowtype;
  m record;
  c record;
  k record;
  v_missing jsonb := '{}';
  v_short text[] := '{}';
  v_size text;
  v_listed integer;
  v_instructors integer;
  v_lifeguards integer;
  v_have integer;
  v_sea text;
  v_blocked boolean;
  v_noun text;
begin
  select * into o from public.work_orders where id = p_order_id for update;
  if not found or o.status not in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada') then return v_short; end if;
  -- Un turno se reserva de a una orden por vez.
  perform pg_advisory_xact_lock(hashtext(o.date::text || o.shift));
  select * into r from public.activity_rules where activity = o.activity;

  delete from public.equipment_reservations where order_id = o.id;
  for m in select * from public.order_members where order_id = o.id order by created_at, id limit o.participants loop
    if r.board_category is not null then
      v_size := public._board_size(o.activity, m.weight_kg);
      if public._take_item(o.id, m.id, o.date, o.shift, r.board_category, v_size) is null then v_missing := public._missing(v_missing, r.board_category, v_size); end if;
    end if;
    if public._take_item(o.id, m.id, o.date, o.shift, 'Traje', m.wetsuit_size) is null then v_missing := public._missing(v_missing, 'Traje', m.wetsuit_size); end if;
    if r.needs_buoy and public._take_item(o.id, m.id, o.date, o.shift, 'Boya', null) is null then v_missing := public._missing(v_missing, 'Boya', null); end if;
  end loop;
  select least(count(*), o.participants) into v_listed from public.order_members where order_id = o.id;
  for i in 1..(o.participants - v_listed) loop
    if r.board_category is not null then
      v_size := public._largest_size(o.date, o.shift, r.board_category);
      if v_size is null or public._take_item(o.id, null, o.date, o.shift, r.board_category, v_size) is null then v_missing := public._missing(v_missing, r.board_category, null); end if;
    end if;
    v_size := public._largest_size(o.date, o.shift, 'Traje');
    if v_size is null or public._take_item(o.id, null, o.date, o.shift, 'Traje', v_size) is null then v_missing := public._missing(v_missing, 'Traje', null); end if;
    if r.needs_buoy and public._take_item(o.id, null, o.date, o.shift, 'Boya', null) is null then v_missing := public._missing(v_missing, 'Boya', null); end if;
  end loop;
  for k in select key, value::integer as n from jsonb_each_text(v_missing) loop
    v_noun := case split_part(k.key, '|', 1)
      when 'Tabla' then case when k.n = 1 then 'tabla' else 'tablas' end
      when 'SUP' then case when k.n = 1 then 'tabla SUP' else 'tablas SUP' end
      when 'Traje' then case when k.n = 1 then 'traje' else 'trajes' end
      else case when k.n = 1 then 'boya' else 'boyas' end end;
    v_short := array_append(v_short, case when k.n = 1 then 'Falta ' else 'Faltan ' end || k.n || ' ' || v_noun
      || case when split_part(k.key, '|', 2) = '' then '' when split_part(k.key, '|', 1) = 'Traje' then ' talle ' || split_part(k.key, '|', 2) else ' de ' || split_part(k.key, '|', 2) end);
  end loop;

  -- Cuadrilla: se conserva la que sigue siendo válida y se completa con quien está libre en el turno.
  delete from public.crew_assignments a using public.crew_members cm
  where a.order_id = o.id and cm.id = a.crew_member_id and (
    not cm.active
    or (a.role = 'guardavida' and not ('guardavidas' = any(cm.specialties)))
    or (a.role = 'profe' and o.activity = 'Aguas abiertas' and not (cm.specialties && array['natación', 'guardavidas']))
  );
  if o.kind = 'individual' then
    v_instructors := 1; v_lifeguards := 0;
  else
    v_instructors := ceil(o.participants::numeric / r.ratio);
    v_lifeguards := greatest(1, ceil(o.participants::numeric / 20)) + o.extra_lifeguards;
  end if;
  select count(*) into v_have from public.crew_assignments where order_id = o.id and role = 'profe';
  for c in
    select cm.id from public.crew_members cm
    where cm.active and (o.activity <> 'Aguas abiertas' or cm.specialties && array['natación', 'guardavidas'])
      and not exists (select 1 from public.crew_assignments a where a.crew_member_id = cm.id and a.date = o.date and a.shift = o.shift)
    -- Quien también es guardavidas se guarda para cuidar el agua.
    order by ('guardavidas' = any(cm.specialties))::integer, cm.full_name
    limit greatest(0, v_instructors - v_have)
  loop
    insert into public.crew_assignments (order_id, crew_member_id, role, date, shift, hourly_rate, planned_hours) values (o.id, c.id, 'profe', o.date, o.shift, 18000, o.blocks);
    v_have := v_have + 1;
  end loop;
  if v_have < v_instructors then
    v_short := array_append(v_short, case when v_instructors - v_have = 1 then 'Falta 1 profe' else 'Faltan ' || (v_instructors - v_have) || ' profes' end
      || case when o.activity = 'Aguas abiertas' then ' con natación o guardavidas' else '' end);
  end if;
  select count(*) into v_have from public.crew_assignments where order_id = o.id and role = 'guardavida';
  for c in
    select cm.id from public.crew_members cm
    where cm.active and 'guardavidas' = any(cm.specialties)
      and not exists (select 1 from public.crew_assignments a where a.crew_member_id = cm.id and a.date = o.date and a.shift = o.shift)
    order by cm.full_name limit greatest(0, v_lifeguards - v_have)
  loop
    insert into public.crew_assignments (order_id, crew_member_id, role, date, shift, hourly_rate, planned_hours) values (o.id, c.id, 'guardavida', o.date, o.shift, 20000, o.blocks);
    v_have := v_have + 1;
  end loop;
  if v_have < v_lifeguards then
    v_short := array_append(v_short, case when v_lifeguards - v_have = 1 then 'Falta 1 guardavidas' else 'Faltan ' || (v_lifeguards - v_have) || ' guardavidas' end);
  end if;

  -- Si falta cualquier cosa no queda una reserva parcial: el faltante se guarda en la orden
  -- y el reintento posterior asigna equipo y cuadrilla completos una sola vez.
  if cardinality(v_short) > 0 then
    delete from public.equipment_reservations where order_id = o.id;
    delete from public.crew_assignments where order_id = o.id and settlement_id is null;
  end if;

  -- Mar: no apto frena todo; apto con restricciones solo habilita Peque Surf y orilla.
  select status into v_sea from public.sea_reports where date = o.date and shift = o.shift;
  v_blocked := coalesce(v_sea = 'no_apto' or (v_sea = 'restringido' and o.activity <> 'Peque Surf'), false);
  update public.work_orders set
    status = case when v_blocked then 'en_alerta' when cardinality(v_short) > 0 then 'confirmada_faltantes' when original_date is not null then 'reprogramada' else 'confirmada' end,
    shortages = to_jsonb(v_short),
    alert_since = case when v_blocked then coalesce(alert_since, now()) else null end
  where id = o.id;
  return v_short;
end;
$$;

create or replace function public._release_order(p_order_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.equipment_reservations where order_id = p_order_id;
  delete from public.crew_assignments where order_id = p_order_id and settlement_id is null;
$$;

create or replace function public._paid(p_order_id uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(case type when 'cobro' then amount when 'devolucion' then -amount else 0 end), 0)
  from public.movements where order_id = p_order_id
$$;

create or replace function public._next_code(p_prefix text, p_date date)
returns text language plpgsql volatile security definer set search_path = public as $$
declare v_code text;
begin
  -- Dos sesiones no pueden calcular el mismo correlativo antes de insertar.
  perform pg_advisory_xact_lock(815503);
  select p_prefix || '-' || to_char(p_date, 'YYYY') || '-' || lpad(((select count(*) from public.work_orders) + 41)::text, 3, '0') into v_code;
  return v_code;
end;
$$;

-- ───────────────────────── Procedimientos: solicitudes y presupuestos ─────────────────────────
-- Precio por integrante y por bloque, más guardavidas extra ($60.000 por turno) y refrigerio ($6.500 por integrante).
-- Costo interno: horas de profes ($18.000) y guardavidas ($20.000) más desgaste ($1.500 por tabla, $1.000 por traje).
create or replace function public.create_proposal(
  p_group_id uuid, p_activity text, p_date date, p_shift text, p_participants integer, p_blocks integer,
  p_min_age integer, p_max_age integer, p_extra_lifeguards integer, p_snack boolean, p_notes text, p_previous_id uuid
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  r public.activity_rules%rowtype;
  prev public.proposals%rowtype;
  v_id uuid := gen_random_uuid();
  v_total numeric;
  v_instructors integer;
  v_lifeguards integer;
begin
  perform public._require('coordinacion', 'responsable');
  -- El responsable carga la solicitud de su propio grupo; presupuestar y versionar es de coordinación.
  if not (select public.is_coordination()) then
    if p_previous_id is not null then raise exception 'Las nuevas versiones del presupuesto las emite coordinación'; end if;
    if not exists (select 1 from public.groups where id = p_group_id and responsible_id = (select auth.uid())) then
      raise exception 'Solo podés cargar solicitudes para tu propio grupo';
    end if;
  end if;
  perform public._validate_request(p_activity, p_participants, p_blocks, p_min_age, p_max_age);
  if public._shift_start(p_date, p_shift) <= now() then raise exception 'La fecha solicitada tiene que ser futura'; end if;
  select * into r from public.activity_rules where activity = p_activity;
  v_total := p_participants * p_blocks * r.price_per_block + p_extra_lifeguards * 60000 + case when p_snack then p_participants * 6500 else 0 end;
  v_instructors := ceil(p_participants::numeric / r.ratio);
  v_lifeguards := greatest(1, ceil(p_participants::numeric / 20)) + p_extra_lifeguards;
  if p_previous_id is not null then
    select * into prev from public.proposals where id = p_previous_id for update;
    if not found then raise exception 'No se encontró el presupuesto'; end if;
    if exists (select 1 from public.proposals where root_id = prev.root_id and status = 'confirmada') then
      raise exception 'El precio quedó congelado con la seña; no admite nuevas versiones';
    end if;
    update public.proposals set status = 'reemplazada' where root_id = prev.root_id;
  end if;
  insert into public.proposals (
    id, code, root_id, version, group_id, activity, requested_date, shift, participants, blocks, min_age, max_age,
    extra_lifeguards, snack, unit_price, lifeguard_extra_total, snack_total, total, internal_cost, deposit_amount,
    status, valid_until, notes
  ) values (
    v_id,
    coalesce(prev.code, 'PRE-' || lpad((1030 + (select count(distinct root_id) from public.proposals))::text, 5, '0')),
    coalesce(prev.root_id, v_id),
    coalesce((select max(version) + 1 from public.proposals where root_id = prev.root_id), 1),
    coalesce(prev.group_id, p_group_id), p_activity, p_date, p_shift, p_participants, p_blocks, p_min_age, p_max_age,
    p_extra_lifeguards, p_snack, r.price_per_block, p_extra_lifeguards * 60000,
    case when p_snack then p_participants * 6500 else 0 end, v_total,
    (v_instructors * 18000 + v_lifeguards * 20000) * p_blocks
      + p_participants * (case when r.board_category is not null then 1500 else 0 end + 1000),
    round(v_total * 0.4),
    -- Una nueva versión ya sale presupuestada y vence a los 7 días.
    case when p_previous_id is null then 'solicitud' else 'presupuestada' end,
    case when p_previous_id is null then null else now() + interval '7 days' end,
    coalesce(p_notes, '')
  );
  return v_id;
end;
$$;

create or replace function public.send_budget(p_proposal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require('coordinacion');
  update public.proposals set status = 'presupuestada', valid_until = now() + interval '7 days'
  where id = p_proposal_id and status = 'solicitud';
  if not found then raise exception 'La solicitud ya fue presupuestada'; end if;
end;
$$;

create or replace function public._open_proposal(p_proposal_id uuid)
returns public.proposals language plpgsql security definer set search_path = public as $$
declare p public.proposals%rowtype;
begin
  select * into p from public.proposals where id = p_proposal_id for update;
  if not found then raise exception 'No se encontró el presupuesto'; end if;
  if not (public.is_coordination() or public.owns_request(p.root_id)) then raise exception 'Tu rol no permite esta acción'; end if;
  if exists (select 1 from public.proposals where root_id = p.root_id and version > p.version) then
    raise exception 'Solo se aprueba la última versión del presupuesto';
  end if;
  if p.status in ('presupuestada', 'cambios_pedidos', 'aprobada_sin_sena') and p.valid_until < now() then
    update public.proposals set status = 'vencida' where id = p.id;
    raise exception 'El presupuesto venció a los 7 días; emití una nueva versión';
  end if;
  return p;
end;
$$;

create or replace function public.approve_proposal(p_proposal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p public.proposals%rowtype;
begin
  p := public._open_proposal(p_proposal_id);
  if p.status <> 'presupuestada' then raise exception 'Solo se aprueba un presupuesto enviado y sin cambios pendientes'; end if;
  -- Aprobada sin seña: no reserva nada. La seña se espera 72 horas desde approved_at.
  update public.proposals set status = 'aprobada_sin_sena', approved_at = now() where id = p.id;
end;
$$;

create or replace function public.request_changes(p_proposal_id uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare p public.proposals%rowtype;
begin
  p := public._open_proposal(p_proposal_id);
  if p.status not in ('presupuestada', 'aprobada_sin_sena') then raise exception 'Este presupuesto no admite pedidos de cambio'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Contá qué cambio pide el grupo'; end if;
  update public.proposals set status = 'cambios_pedidos', approved_at = null, change_note = trim(p_note) where id = p.id;
end;
$$;

-- ───────────────────────── Seña y confirmación en una sola operación ─────────────────────────
create or replace function public.register_deposit(p_proposal_id uuid, p_method text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  p public.proposals%rowtype;
  v_order uuid := gen_random_uuid();
begin
  perform public._require('coordinacion');
  p := public._open_proposal(p_proposal_id);
  if p.status <> 'aprobada_sin_sena' then raise exception 'El presupuesto tiene que estar aprobado'; end if;
  if public._shift_start(p.requested_date, p.shift) <= now() then raise exception 'La fecha solicitada ya pasó; emití una nueva versión'; end if;
  insert into public.work_orders (id, code, kind, proposal_id, group_id, activity, date, shift, start_time, end_time,
    participants, blocks, extra_lifeguards, snack, unit_price, total, deposit_amount)
  values (v_order, public._next_code('JOR', p.requested_date), 'grupo', p.id, p.group_id, p.activity, p.requested_date, p.shift,
    lpad(public._shift_hour(p.shift)::text, 2, '0') || ':00', public._end_time(p.shift, p.blocks, p.activity),
    p.participants, p.blocks, p.extra_lifeguards, p.snack, p.unit_price, p.total, p.deposit_amount);
  -- El precio queda congelado: la orden copia el total y la versión pasa a Confirmada.
  update public.proposals set status = 'confirmada' where id = p.id;
  update public.order_members set order_id = v_order where request_id = p.root_id;
  insert into public.movements (order_id, type, concept, amount, direction, method, activity)
  values (v_order, 'cobro', 'Seña 40 % · ' || p.code, p.deposit_amount, 'entrada', p_method, p.activity);
  perform public._refresh_order(v_order);
  return v_order;
end;
$$;

-- Las clases individuales también reservan equipo y profe: un profe por alumno, 50 minutos, desde los 4 años.
create or replace function public.create_individual_class(
  p_student_name text, p_activity text, p_date date, p_shift text, p_age integer, p_weight_kg numeric, p_wetsuit_size text
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_order uuid := gen_random_uuid();
begin
  perform public._require('coordinacion');
  if p_activity not in ('Surf en grupo', 'SUP') then raise exception 'Las clases individuales son de surf o de SUP'; end if;
  if p_age < 4 then raise exception 'Las clases individuales son desde los 4 años'; end if;
  if public._shift_start(p_date, p_shift) <= now() then raise exception 'Elegí un turno futuro'; end if;
  insert into public.work_orders (id, code, kind, student_name, activity, date, shift, start_time, end_time, participants, blocks, unit_price, total)
  values (v_order, public._next_code('IND', p_date), 'individual', p_student_name, p_activity, p_date, p_shift,
    lpad(public._shift_hour(p_shift)::text, 2, '0') || ':00', public._end_time(p_shift, 1, p_activity), 1, 1, 45000, 45000);
  insert into public.order_members (order_id, full_name, age, weight_kg, wetsuit_size, experience)
  values (v_order, p_student_name, p_age, p_weight_kg, p_wetsuit_size, 'Principiante');
  perform public._refresh_order(v_order);
  return v_order;
end;
$$;

-- ───────────────────────── Integrantes ─────────────────────────
create or replace function public.add_order_member(
  p_order_id uuid, p_proposal_id uuid, p_full_name text, p_age integer, p_weight_kg numeric,
  p_wetsuit_size text, p_experience text, p_medical_notes text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  o public.work_orders%rowtype;
  p public.proposals%rowtype;
  r public.activity_rules%rowtype;
  v_root uuid;
  v_limit integer;
  v_count integer;
  v_id uuid := gen_random_uuid();
begin
  if p_proposal_id is not null then
    select * into p from public.proposals where id = p_proposal_id;
    v_root := p.root_id;
    select wo.* into o from public.work_orders wo join public.proposals pp on pp.id = wo.proposal_id
    where pp.root_id = v_root and wo.status in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada');
  else
    select * into o from public.work_orders where id = p_order_id;
    select root_id into v_root from public.proposals where id = o.proposal_id;
  end if;
  if o.id is null and p.id is null then raise exception 'La lista ya no admite cambios'; end if;
  if o.id is not null and o.status not in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada') then raise exception 'La lista ya no admite cambios'; end if;
  if not (public.is_coordination() or (v_root is not null and public.owns_request(v_root))) then raise exception 'Tu rol no permite esta acción'; end if;
  v_limit := coalesce(o.participants, p.participants);
  select count(*) into v_count from public.order_members where (o.id is not null and order_id = o.id) or (o.id is null and request_id = v_root);
  if v_count >= v_limit then raise exception 'Está presupuestado para % integrantes', v_limit; end if;
  select * into r from public.activity_rules where activity = coalesce(o.activity, p.activity);
  if coalesce(o.kind, 'grupo') = 'grupo' then
    if r.min_age is not null and p_age < r.min_age then raise exception '% tiene edad mínima de % años', r.activity, r.min_age; end if;
    if r.max_age is not null and p_age > r.max_age then raise exception '% es de % a % años', r.activity, r.min_age, r.max_age; end if;
  end if;
  insert into public.order_members (id, request_id, order_id, full_name, age, weight_kg, wetsuit_size, experience, medical_notes)
  values (v_id, v_root, o.id, p_full_name, p_age, p_weight_kg, p_wetsuit_size, p_experience, coalesce(p_medical_notes, ''));
  if o.id is not null then perform public._refresh_order(o.id); end if;
  return v_id;
end;
$$;

-- Alternativa ante un faltante: pasar a un integrante a otro talle con cupo.
create or replace function public._set_member_size(p_member_id uuid, p_wetsuit_size text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order uuid;
begin
  update public.order_members set wetsuit_size = p_wetsuit_size where id = p_member_id returning order_id into v_order;
  if not found then raise exception 'No se encontró al integrante'; end if;
  if v_order is not null then perform public._refresh_order(v_order); end if;
end;
$$;

create or replace function public.update_member_size(p_member_id uuid, p_wetsuit_size text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require('coordinacion');
  perform public._set_member_size(p_member_id, p_wetsuit_size);
end;
$$;

create or replace function public.refresh_order(p_order_id uuid)
returns text[] language plpgsql security definer set search_path = public as $$
begin
  perform public._require('coordinacion');
  return public._refresh_order(p_order_id);
end;
$$;

-- ───────────────────────── Mar, reprogramación, devolución y cancelación ─────────────────────────
create or replace function public.set_sea_report(p_date date, p_shift text, p_status text, p_notes text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order uuid;
begin
  perform public._require('coordinacion');
  insert into public.sea_reports (date, shift, status, notes) values (p_date, p_shift, p_status, coalesce(p_notes, ''))
  on conflict (date, shift) do update set status = excluded.status, notes = excluded.notes, updated_at = now();
  -- Las órdenes del turno que no pueden salir pasan a En alerta y conservan la seña.
  for v_order in select id from public.work_orders where date = p_date and shift = p_shift and status in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada') loop
    perform public._refresh_order(v_order);
  end loop;
end;
$$;

-- Por el mar se reprograma una sola vez sin costo; con faltantes coordinación puede mover el turno.
-- En los dos casos el turno nuevo tiene que tener equipo y cuadrilla completos, o no se mueve nada.
create or replace function public._move_order(p_order_id uuid, p_date date, p_shift text)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.work_orders%rowtype;
  v_sea text;
  v_short text[];
begin
  select * into o from public.work_orders where id = p_order_id for update;
  if not found then raise exception 'No se encontró la orden'; end if;
  if o.status not in ('en_alerta', 'confirmada_faltantes') then raise exception 'Solo se mueve una orden en alerta por el mar o con faltantes'; end if;
  if o.status = 'en_alerta' and o.reschedule_count >= 1 then raise exception 'Esta orden ya usó su reprogramación sin costo'; end if;
  if p_date = o.date and p_shift = o.shift then raise exception 'Elegí otra fecha o turno'; end if;
  if public._shift_start(p_date, p_shift) <= now() then raise exception 'Elegí una fecha futura'; end if;
  select status into v_sea from public.sea_reports where date = p_date and shift = p_shift;
  if v_sea = 'no_apto' or (v_sea = 'restringido' and o.activity <> 'Peque Surf') then raise exception 'El mar de ese turno no habilita esta actividad'; end if;
  -- Libera equipo y cuadrilla del turno anterior.
  perform public._release_order(o.id);
  update public.work_orders set
    date = p_date, shift = p_shift,
    start_time = lpad(public._shift_hour(p_shift)::text, 2, '0') || ':00', end_time = public._end_time(p_shift, o.blocks, o.activity),
    status = 'reprogramada', alert_since = null, original_date = coalesce(o.original_date, o.date),
    reschedule_count = o.reschedule_count + case when o.status = 'en_alerta' then 1 else 0 end
  where id = o.id;
  v_short := public._refresh_order(o.id);
  if cardinality(v_short) > 0 then
    raise exception 'No hay equipo y cuadrilla disponibles en ese turno: %', array_to_string(v_short, ', ');
  end if;
end;
$$;

create or replace function public.reschedule_order(p_order_id uuid, p_date date, p_shift text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require('coordinacion');
  perform public._move_order(p_order_id, p_date, p_shift);
end;
$$;

-- Sin acuerdo de reprogramación en 15 días se devuelve el 100 % de lo pagado.
create or replace function public.refund_alert_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o public.work_orders%rowtype; v_paid numeric;
begin
  perform public._require('coordinacion');
  select * into o from public.work_orders where id = p_order_id for update;
  if not found or o.status <> 'en_alerta' then raise exception 'La orden no está en alerta por el mar'; end if;
  if now() < o.alert_since + interval '15 days' then raise exception 'La devolución total corresponde recién a los 15 días sin acuerdo'; end if;
  v_paid := public._paid(o.id);
  if v_paid > 0 then
    insert into public.movements (order_id, type, concept, amount, direction, method, activity)
    values (o.id, 'devolucion', 'Devolución 100 % · sin acuerdo de reprogramación', v_paid, 'salida', 'Transferencia', o.activity);
  end if;
  perform public._release_order(o.id);
  update public.work_orders set status = 'cancelada', cancelled_at = now(), alert_since = null where id = o.id;
end;
$$;

-- Cancelación del grupo: más de 7 días 100 % de la seña, entre 7 y 2 días 50 %, menos de 48 horas nada.
create or replace function public.cancel_order(p_order_id uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare o public.work_orders%rowtype; v_hours numeric; v_rate numeric; v_refund numeric;
begin
  perform public._require('coordinacion');
  select * into o from public.work_orders where id = p_order_id for update;
  if not found or o.status not in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada') then raise exception 'La orden ya no se puede cancelar'; end if;
  v_hours := extract(epoch from (public._shift_start(o.date, o.shift) - now())) / 3600;
  v_rate := case when v_hours > 168 then 1 when v_hours >= 48 then 0.5 else 0 end;
  v_refund := round(greatest(0, least(o.deposit_amount, public._paid(o.id))) * v_rate);
  if v_refund > 0 then
    insert into public.movements (order_id, type, concept, amount, direction, method, activity)
    values (o.id, 'devolucion', 'Devolución ' || round(v_rate * 100) || ' % de la seña · cancelación del grupo', v_refund, 'salida', 'Transferencia', o.activity);
  end if;
  perform public._release_order(o.id);
  update public.work_orders set status = 'cancelada', cancelled_at = now(), alert_since = null where id = o.id;
  return v_refund;
end;
$$;

-- ───────────────────────── Cierre de jornada ─────────────────────────
create or replace function public.set_attendance(p_member_id uuid, p_present boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_order uuid;
begin
  select m.order_id into v_order from public.order_members m join public.work_orders o on o.id = m.order_id
  where m.id = p_member_id and o.status in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada');
  if v_order is null then raise exception 'La jornada ya está cerrada'; end if;
  -- Coordinación o un profe asignado a esa jornada.
  if not (public.is_coordination() or exists (
    select 1 from public.crew_assignments a join public.crew_members c on c.id = a.crew_member_id
    where a.order_id = v_order and c.profile_id = (select auth.uid()))) then
    raise exception 'Tu rol no permite esta acción';
  end if;
  update public.order_members set present = p_present where id = p_member_id;
end;
$$;

create or replace function public.save_crew_hours(p_assignment_id uuid, p_hours numeric)
returns void language plpgsql security definer set search_path = public as $$
declare a public.crew_assignments%rowtype;
begin
  select * into a from public.crew_assignments where id = p_assignment_id for update;
  if not found then raise exception 'No se encontró la asignación'; end if;
  -- Cada profe carga sus propias horas; coordinación puede corregirlas antes del cierre.
  if not (public.is_coordination() or exists (select 1 from public.crew_members c where c.id = a.crew_member_id and c.profile_id = (select auth.uid()))) then
    raise exception 'Cada profe carga sus propias horas';
  end if;
  if a.settlement_id is not null then raise exception 'La liquidación ya fue emitida; corregí con un ajuste en la siguiente'; end if;
  if not exists (select 1 from public.work_orders where id = a.order_id and status in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada')) then
    raise exception 'La jornada ya está cerrada; corregí con un ajuste en la liquidación';
  end if;
  if p_hours is null or p_hours < 0 or p_hours > 12 then raise exception 'Cargá las horas reales, entre 0 y 12'; end if;
  update public.crew_assignments set actual_hours = p_hours where id = a.id;
end;
$$;

create or replace function public.confirm_return(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require('coordinacion', 'equipo');
  update public.work_orders set return_checked = true
  where id = p_order_id and status in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada');
  if not found then raise exception 'La jornada ya está cerrada'; end if;
end;
$$;

-- Al cerrar se imputa a la disciplina el costo de cuadrilla por horas reales y el desgaste:
-- $1.500 por tabla y $1.000 por traje usados. Solo sobre la jornada realizada.
create or replace function public.close_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.work_orders%rowtype;
  v_crew numeric;
  v_used integer;
  v_wear numeric;
begin
  perform public._require('coordinacion');
  select * into o from public.work_orders where id = p_order_id for update;
  if not found or o.status not in ('confirmada', 'confirmada_faltantes', 'reprogramada', 'en_alerta') then raise exception 'La orden ya está cerrada'; end if;
  if o.status = 'en_alerta' then raise exception 'La orden está en alerta por el mar'; end if;
  if public._shift_start(o.date, o.shift) > now() then raise exception 'La jornada todavía no empezó'; end if;
  if not exists (select 1 from public.crew_assignments where order_id = o.id) then raise exception 'No hay cuadrilla asignada'; end if;
  if exists (select 1 from public.crew_assignments where order_id = o.id and actual_hours is null) then raise exception 'Falta que la cuadrilla cargue sus horas reales'; end if;
  if exists (select 1 from public.order_members where order_id = o.id and present is null) then raise exception 'Falta marcar presentes en la lista'; end if;
  if not o.return_checked then raise exception 'Falta el control de devolución del equipo'; end if;
  select coalesce(sum(actual_hours * hourly_rate), 0) into v_crew from public.crew_assignments where order_id = o.id;
  if exists (select 1 from public.order_members where order_id = o.id) then
    select count(*) into v_used from public.order_members where order_id = o.id and present;
  else
    v_used := o.participants;
  end if;
  v_wear := v_used * (case when (select board_category from public.activity_rules where activity = o.activity) is not null then 1500 else 0 end + 1000);
  if v_crew > 0 then
    insert into public.movements (order_id, type, concept, amount, direction, method, activity)
    values (o.id, 'costo_cuadrilla', 'Cuadrilla por horas reales · ' || o.code, v_crew, 'interno', 'Interno', o.activity);
  end if;
  if v_wear > 0 then
    insert into public.movements (order_id, type, concept, amount, direction, method, activity)
    values (o.id, 'desgaste', 'Desgaste de equipo (' || v_used || ' en uso) · ' || o.code, v_wear, 'interno', 'Interno', o.activity);
  end if;
  update public.work_orders set status = 'cerrada', closed_at = now() where id = o.id;
end;
$$;

-- Cobros y ajustes a mano. Nada se borra: una corrección es otro movimiento.
create or replace function public.add_movement(p_order_id uuid, p_type text, p_concept text, p_amount numeric, p_method text, p_direction text, p_date date)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := gen_random_uuid(); v_activity text;
begin
  perform public._require('coordinacion');
  if p_type not in ('cobro', 'ajuste') then raise exception 'A mano solo se cargan cobros y ajustes'; end if;
  select activity into v_activity from public.work_orders where id = p_order_id;
  if not found then raise exception 'No se encontró la orden'; end if;
  insert into public.movements (id, order_id, type, concept, amount, direction, method, activity, date)
  values (v_id, p_order_id, p_type, p_concept, p_amount, case when p_type = 'cobro' then 'entrada' else p_direction end, p_method, v_activity, coalesce(p_date, current_date));
  return v_id;
end;
$$;

-- ───────────────────────── Daños, reparación y baja ─────────────────────────
create or replace function public._requeue_item(p_item_id uuid, p_except uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_order uuid;
begin
  -- Lo reservado a futuro con esa unidad se vuelve a buscar; si no aparece, la orden queda con faltantes.
  for v_order in select distinct order_id from public.equipment_reservations where item_id = p_item_id and date >= current_date and order_id is distinct from p_except loop
    perform public._refresh_order(v_order);
  end loop;
end;
$$;

create or replace function public.report_damage(p_item_id uuid, p_order_id uuid, p_description text, p_repair_cost numeric)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := gen_random_uuid();
begin
  perform public._require('coordinacion', 'equipo');
  insert into public.damage_reports (id, item_id, order_id, description, repair_cost) values (v_id, p_item_id, p_order_id, p_description, p_repair_cost);
  -- En reparación hasta que se repara: deja de reservarse.
  update public.inventory_items set status = 'en_reparacion' where id = p_item_id;
  perform public._requeue_item(p_item_id, p_order_id);
  return v_id;
end;
$$;

create or replace function public.repair_damage(p_damage_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_item uuid;
begin
  perform public._require('coordinacion', 'equipo');
  update public.damage_reports set status = 'reparado', repaired_at = now() where id = p_damage_id and status = 'en_reparacion' returning item_id into v_item;
  if not found then raise exception 'El daño ya figura reparado'; end if;
  update public.inventory_items set status = 'disponible'
  where id = v_item and status = 'en_reparacion' and not exists (select 1 from public.damage_reports where item_id = v_item and status = 'en_reparacion');
end;
$$;

create or replace function public.set_item_drying(p_item_id uuid, p_drying boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require('coordinacion', 'equipo');
  update public.inventory_items set status = case when p_drying then 'secando' else 'disponible' end
    where id = p_item_id and status = case when p_drying then 'disponible' else 'secando' end;
  if not found then raise exception 'El equipo no tiene un estado válido para cambiar su secado'; end if;
  if p_drying then perform public._requeue_item(p_item_id, null); end if;
end;
$$;

create or replace function public.retire_item(p_item_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require('coordinacion', 'equipo');
  update public.inventory_items set status = 'baja' where id = p_item_id;
  perform public._requeue_item(p_item_id, null);
end;
$$;

-- ───────────────────────── Liquidación quincenal ─────────────────────────
-- Borrador: horas de órdenes y clases individuales cerradas que no entraron en una liquidación emitida.
-- El ajuste de una emitida entra en la siguiente quincena con horas del mismo profe, o en la inmediata posterior.
create or replace function public._adjustment_period(p_adjustment_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select min(public._fortnight(o.date)) from public.crew_assignments a join public.work_orders o on o.id = a.order_id
     where a.crew_member_id = adj.crew_member_id and a.settlement_id is null and a.actual_hours is not null
       and o.status = 'cerrada' and public._fortnight(o.date) > s.period),
    public._next_fortnight(s.period))
  from public.settlement_adjustments adj join public.settlements s on s.id = adj.source_settlement_id
  where adj.id = p_adjustment_id
$$;

create or replace function public.issue_settlement(p_crew_member_id uuid, p_period text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := gen_random_uuid();
  v_lines jsonb;
  v_hours numeric;
  v_amount numeric;
  v_adjust numeric;
  v_adjust_ids uuid[];
begin
  perform public._require('coordinacion');
  select coalesce(jsonb_agg(jsonb_build_object(
      'assignmentId', a.id, 'orderId', o.id, 'orderCode', o.code, 'date', o.date,
      'label', case when o.kind = 'individual' then 'Clase individual' else o.activity end,
      'hours', a.actual_hours, 'hourlyRate', a.hourly_rate, 'amount', a.actual_hours * a.hourly_rate) order by o.date), '[]'),
    coalesce(sum(a.actual_hours), 0), coalesce(sum(a.actual_hours * a.hourly_rate), 0)
  into v_lines, v_hours, v_amount
  from public.crew_assignments a join public.work_orders o on o.id = a.order_id
  where a.crew_member_id = p_crew_member_id and a.settlement_id is null and a.actual_hours is not null
    and o.status = 'cerrada' and public._fortnight(o.date) = p_period;
  select coalesce(sum(amount), 0), coalesce(array_agg(id), '{}') into v_adjust, v_adjust_ids
  from public.settlement_adjustments
  where crew_member_id = p_crew_member_id and applied_settlement_id is null and public._adjustment_period(id) = p_period;
  if jsonb_array_length(v_lines) = 0 and cardinality(v_adjust_ids) = 0 then raise exception 'No hay un borrador para esa quincena'; end if;
  insert into public.settlements (id, crew_member_id, period, lines, hours, amount, adjustment_total, total)
  values (v_id, p_crew_member_id, p_period, v_lines, v_hours, v_amount, v_adjust, v_amount + v_adjust);
  update public.crew_assignments a set settlement_id = v_id from public.work_orders o
  where o.id = a.order_id and a.crew_member_id = p_crew_member_id and a.settlement_id is null and a.actual_hours is not null
    and o.status = 'cerrada' and public._fortnight(o.date) = p_period;
  update public.settlement_adjustments set applied_settlement_id = v_id where id = any(v_adjust_ids);
  return v_id;
end;
$$;

create or replace function public.pay_settlement(p_settlement_id uuid, p_method text)
returns void language plpgsql security definer set search_path = public as $$
declare s public.settlements%rowtype; c public.crew_members%rowtype;
begin
  perform public._require('coordinacion');
  select * into s from public.settlements where id = p_settlement_id for update;
  if not found then raise exception 'No se encontró la liquidación'; end if;
  if s.status <> 'emitida' then raise exception 'Solo se paga una liquidación emitida'; end if;
  select * into c from public.crew_members where id = s.crew_member_id;
  update public.settlements set status = 'pagada', paid_at = now() where id = s.id;
  if s.total > 0 then
    insert into public.movements (type, concept, amount, direction, method, recipient_id, settlement_id)
    values ('liquidacion', 'Liquidación ' || c.full_name || ' · quincena ' || s.period, s.total, 'salida', p_method, c.profile_id, s.id);
  end if;
end;
$$;

create or replace function public.add_settlement_adjustment(p_settlement_id uuid, p_amount numeric, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := gen_random_uuid(); v_member uuid;
begin
  perform public._require('coordinacion');
  select crew_member_id into v_member from public.settlements where id = p_settlement_id;
  if not found then raise exception 'Los ajustes corrigen una liquidación ya emitida'; end if;
  if coalesce(p_amount, 0) = 0 then raise exception 'El ajuste necesita un importe distinto de cero'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Contá el motivo del ajuste'; end if;
  insert into public.settlement_adjustments (id, crew_member_id, amount, reason, source_settlement_id)
  values (v_id, v_member, p_amount, trim(p_reason), p_settlement_id);
  return v_id;
end;
$$;

-- ───────────────────────── Bitácora y cambios propuestos ─────────────────────────
-- Un mismo id no se registra dos veces. Aplicado: revisión consecutiva y evento. Rechazado: ninguno de los dos.
create or replace function public.log_command(p_id uuid, p_type text, p_label text, p_target_id uuid, p_event text, p_reason text, p_payload jsonb default null, p_result jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then raise exception 'Sesión requerida'; end if;
  perform pg_advisory_xact_lock(815502);
  insert into public.commands (id, type, label, target_id, actor_id, actor_name, status, revision, event, reason, payload, result)
  select p_id, p_type, p_label, p_target_id, (select auth.uid()),
    coalesce((select full_name from public.profiles where id = (select auth.uid())), 'Usuario'),
    case when p_event is not null then 'aplicado' else 'rechazado' end,
    case when p_event is not null then (select coalesce(max(revision), 0) + 1 from public.commands) end,
    p_event, case when p_event is null then coalesce(p_reason, 'Rechazado') end, p_payload, p_result
  on conflict (id) do nothing;
end;
$$;

create or replace function public.propose_change(p_order_id uuid, p_kind text, p_reason text, p_member_id uuid, p_wetsuit_size text, p_date date, p_shift text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := gen_random_uuid();
begin
  if not (public.is_coordination() or public.is_equipment() or public.can_access_order(p_order_id)) then raise exception 'Tu rol no permite esta acción'; end if;
  if not exists (select 1 from public.work_orders where id = p_order_id and status in ('confirmada', 'confirmada_faltantes', 'en_alerta', 'reprogramada')) then
    raise exception 'Solo se proponen cambios sobre una orden vigente';
  end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Contá el motivo del cambio'; end if;
  if p_kind = 'cambiar_talle' and not exists (select 1 from public.order_members where id = p_member_id and order_id = p_order_id) then
    raise exception 'El integrante no pertenece a esta orden';
  end if;
  insert into public.change_proposals (id, kind, order_id, member_id, wetsuit_size, date, shift, reason, created_by, created_by_name)
  values (v_id, p_kind, p_order_id, case when p_kind = 'cambiar_talle' then p_member_id end, case when p_kind = 'cambiar_talle' then p_wetsuit_size end,
    case when p_kind = 'mover_turno' then p_date end, case when p_kind = 'mover_turno' then p_shift end, trim(p_reason),
    (select auth.uid()), coalesce((select full_name from public.profiles where id = (select auth.uid())), 'Usuario'));
  return v_id;
end;
$$;

-- Quien propone no revisa. Aprobar aplica el cambio con las mismas reglas que una acción directa.
create or replace function public.review_change(p_change_id uuid, p_approve boolean, p_note text, p_expected_revision integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare ch public.change_proposals%rowtype;
begin
  perform public._require('coordinacion');
  select * into ch from public.change_proposals where id = p_change_id for update;
  if not found or ch.status <> 'pendiente' then raise exception 'El cambio ya fue revisado'; end if;
  if p_expected_revision is not null and p_expected_revision <> ch.revision then
    raise exception 'La revisión está desactualizada; recargá el cambio antes de revisarlo';
  end if;
  if ch.created_by = (select auth.uid()) then raise exception 'Quien propone un cambio no puede revisarlo'; end if;
  if not p_approve and coalesce(trim(p_note), '') = '' then raise exception 'Contá por qué se rechaza'; end if;
  if p_approve and ch.kind = 'cambiar_talle' then perform public._set_member_size(ch.member_id, ch.wetsuit_size); end if;
  if p_approve and ch.kind = 'mover_turno' then perform public._move_order(ch.order_id, ch.date, ch.shift); end if;
  update public.change_proposals set status = case when p_approve then 'aprobada' else 'rechazada' end, revision = ch.revision + 1,
    reviewed_by = (select auth.uid()), reviewed_by_name = coalesce((select full_name from public.profiles where id = (select auth.uid())), 'Usuario'),
    review_note = coalesce(trim(p_note), ''), reviewed_at = now()
  where id = ch.id;
end;
$$;

-- Puerta única para comandos: valida id + datos, ejecuta el procedimiento y guarda su resultado
-- en la misma transacción. Una repetición exacta no vuelve a ejecutar; otro payload no escribe nada.
create or replace function public.execute_command(
  p_id uuid, p_type text, p_params jsonb, p_label text, p_target_id uuid
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_existing public.commands%rowtype;
  v_result jsonb := 'null'::jsonb;
begin
  if (select auth.uid()) is null then raise exception 'Sesión requerida'; end if;
  if p_id is null or p_type is null or p_params is null or jsonb_typeof(p_params) <> 'object' then
    raise exception 'El comando necesita id, tipo y un objeto de datos';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_id::text));
  select * into v_existing from public.commands where id = p_id for update;
  if found then
    if v_existing.type <> p_type or v_existing.payload is distinct from p_params then
      raise exception 'El id de comando ya se usó con otros datos; no se escribió ningún cambio';
    end if;
    if v_existing.status = 'rechazado' then raise exception '%', coalesce(v_existing.reason, 'El comando ya fue rechazado'); end if;
    return coalesce(v_existing.result, 'null'::jsonb);
  end if;

  if p_type = 'create_proposal' then
    select to_jsonb(public.create_proposal(
      (p_params->>'p_group_id')::uuid, p_params->>'p_activity', (p_params->>'p_date')::date, p_params->>'p_shift',
      (p_params->>'p_participants')::integer, (p_params->>'p_blocks')::integer, (p_params->>'p_min_age')::integer,
      (p_params->>'p_max_age')::integer, (p_params->>'p_extra_lifeguards')::integer, (p_params->>'p_snack')::boolean,
      p_params->>'p_notes', (p_params->>'p_previous_id')::uuid
    )) into v_result;
  elsif p_type = 'send_budget' then
    perform public.send_budget((p_params->>'p_proposal_id')::uuid);
  elsif p_type = 'request_changes' then
    perform public.request_changes((p_params->>'p_proposal_id')::uuid, p_params->>'p_note');
  elsif p_type = 'approve_proposal' then
    perform public.approve_proposal((p_params->>'p_proposal_id')::uuid);
  elsif p_type = 'register_deposit' then
    select to_jsonb(public.register_deposit((p_params->>'p_proposal_id')::uuid, p_params->>'p_method')) into v_result;
  elsif p_type = 'create_individual_class' then
    select to_jsonb(public.create_individual_class(
      p_params->>'p_student_name', p_params->>'p_activity', (p_params->>'p_date')::date, p_params->>'p_shift',
      (p_params->>'p_age')::integer, (p_params->>'p_weight_kg')::numeric, p_params->>'p_wetsuit_size'
    )) into v_result;
  elsif p_type = 'refresh_order' then
    select to_jsonb(public.refresh_order((p_params->>'p_order_id')::uuid)) into v_result;
  elsif p_type = 'set_sea_report' then
    perform public.set_sea_report((p_params->>'p_date')::date, p_params->>'p_shift', p_params->>'p_status', p_params->>'p_notes');
  elsif p_type = 'reschedule_order' then
    perform public.reschedule_order((p_params->>'p_order_id')::uuid, (p_params->>'p_date')::date, p_params->>'p_shift');
  elsif p_type = 'refund_alert_order' then
    perform public.refund_alert_order((p_params->>'p_order_id')::uuid);
  elsif p_type = 'cancel_order' then
    select to_jsonb(public.cancel_order((p_params->>'p_order_id')::uuid)) into v_result;
  elsif p_type = 'add_order_member' then
    select to_jsonb(public.add_order_member(
      (p_params->>'p_order_id')::uuid, (p_params->>'p_proposal_id')::uuid, p_params->>'p_full_name',
      (p_params->>'p_age')::integer, (p_params->>'p_weight_kg')::numeric, p_params->>'p_wetsuit_size',
      p_params->>'p_experience', p_params->>'p_medical_notes'
    )) into v_result;
  elsif p_type = 'update_member_size' then
    perform public.update_member_size((p_params->>'p_member_id')::uuid, p_params->>'p_wetsuit_size');
  elsif p_type = 'set_attendance' then
    perform public.set_attendance((p_params->>'p_member_id')::uuid, (p_params->>'p_present')::boolean);
  elsif p_type = 'save_crew_hours' then
    perform public.save_crew_hours((p_params->>'p_assignment_id')::uuid, (p_params->>'p_hours')::numeric);
  elsif p_type = 'confirm_return' then
    perform public.confirm_return((p_params->>'p_order_id')::uuid);
  elsif p_type = 'close_order' then
    perform public.close_order((p_params->>'p_order_id')::uuid);
  elsif p_type = 'add_movement' then
    select to_jsonb(public.add_movement(
      (p_params->>'p_order_id')::uuid, p_params->>'p_type', p_params->>'p_concept', (p_params->>'p_amount')::numeric,
      p_params->>'p_method', p_params->>'p_direction', (p_params->>'p_date')::date
    )) into v_result;
  elsif p_type = 'report_damage' then
    select to_jsonb(public.report_damage(
      (p_params->>'p_item_id')::uuid, (p_params->>'p_order_id')::uuid, p_params->>'p_description', (p_params->>'p_repair_cost')::numeric
    )) into v_result;
  elsif p_type = 'repair_damage' then
    perform public.repair_damage((p_params->>'p_damage_id')::uuid);
  elsif p_type = 'set_item_drying' then
    perform public.set_item_drying((p_params->>'p_item_id')::uuid, (p_params->>'p_drying')::boolean);
  elsif p_type = 'retire_item' then
    perform public.retire_item((p_params->>'p_item_id')::uuid);
  elsif p_type = 'issue_settlement' then
    select to_jsonb(public.issue_settlement((p_params->>'p_crew_member_id')::uuid, p_params->>'p_period')) into v_result;
  elsif p_type = 'pay_settlement' then
    perform public.pay_settlement((p_params->>'p_settlement_id')::uuid, p_params->>'p_method');
  elsif p_type = 'add_settlement_adjustment' then
    select to_jsonb(public.add_settlement_adjustment(
      (p_params->>'p_settlement_id')::uuid, (p_params->>'p_amount')::numeric, p_params->>'p_reason'
    )) into v_result;
  elsif p_type = 'propose_change' then
    select to_jsonb(public.propose_change(
      (p_params->>'p_order_id')::uuid, p_params->>'p_kind', p_params->>'p_reason', (p_params->>'p_member_id')::uuid,
      p_params->>'p_wetsuit_size', (p_params->>'p_date')::date, p_params->>'p_shift'
    )) into v_result;
  elsif p_type = 'review_change' then
    perform public.review_change(
      (p_params->>'p_change_id')::uuid, (p_params->>'p_approve')::boolean, p_params->>'p_note',
      (p_params->>'p_expected_revision')::integer
    );
  else
    raise exception 'Tipo de comando no permitido: %', p_type;
  end if;

  perform pg_advisory_xact_lock(815502);
  insert into public.commands (
    id, type, label, target_id, actor_id, actor_name, status, revision, event, reason, payload, result
  ) values (
    p_id, p_type, p_label, p_target_id, (select auth.uid()),
    coalesce((select full_name from public.profiles where id = (select auth.uid())), 'Usuario'),
    'aplicado', (select coalesce(max(revision), 0) + 1 from public.commands), p_type || ':aplicado', null, p_params, v_result
  );
  return v_result;
end;
$$;

-- ───────────────────────── Quién puede ejecutar qué ─────────────────────────
-- Nadie sin sesión ejecuta nada; las funciones internas (con guion bajo) no se llaman desde el navegador.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.has_role(uuid, public.app_role), public.can_access_group(uuid), public.can_access_order(uuid),
  public.owns_request(uuid), public.is_coordination(), public.is_equipment(),
  public.create_proposal(uuid, text, date, text, integer, integer, integer, integer, integer, boolean, text, uuid),
  public.send_budget(uuid), public.approve_proposal(uuid), public.request_changes(uuid, text),
  public.register_deposit(uuid, text),
  public.create_individual_class(text, text, date, text, integer, numeric, text),
  public.add_order_member(uuid, uuid, text, integer, numeric, text, text, text),
  public.update_member_size(uuid, text), public.refresh_order(uuid),
  public.set_sea_report(date, text, text, text), public.reschedule_order(uuid, date, text),
  public.refund_alert_order(uuid), public.cancel_order(uuid),
  public.set_attendance(uuid, boolean), public.save_crew_hours(uuid, numeric), public.confirm_return(uuid),
  public.close_order(uuid), public.add_movement(uuid, text, text, numeric, text, text, date),
  public.report_damage(uuid, uuid, text, numeric), public.repair_damage(uuid), public.retire_item(uuid), public.set_item_drying(uuid, boolean),
  public.issue_settlement(uuid, text), public.pay_settlement(uuid, text), public.add_settlement_adjustment(uuid, numeric, text),
  public.log_command(uuid, text, text, uuid, text, text, jsonb, jsonb),
  public.propose_change(uuid, text, text, uuid, text, date, text), public.review_change(uuid, boolean, text, integer),
  public.execute_command(uuid, text, jsonb, text, uuid)
to authenticated;
grant execute on all functions in schema public to service_role;

-- ───────────────────────── Catálogo inicial (valores de ejemplo, en ARS) ─────────────────────────
insert into public.activity_rules (activity, ratio, price_per_block, min_participants, min_age, max_age, board_category, needs_buoy, block_minutes) values
('Surf en grupo', 6, 22000, 8, null, null, 'Tabla', false, 50),
('Surf en familia', 4, 26000, 4, 6, null, 'Tabla', false, 50),
('Peque Surf', 2, 24000, 1, 4, 7, 'Tabla', false, 40),
('SUP', 4, 25000, 4, 12, null, 'SUP', false, 50),
('Aguas abiertas', 3, 28000, 4, 12, null, null, true, 50);

-- 50 tablas soft, 4 de SUP, 70 trajes largos y 30 cortos, 20 chalecos, 15 boyas y 1 kit didáctico.
-- Los trajes largos llevan los códigos más bajos, así se reservan antes que los cortos.
with sizes(category, name, prefix, size, qty, first_code) as (values
  ('Tabla', 'Tabla soft', 'TAB', '6 pies', 6, 1), ('Tabla', 'Tabla soft', 'TAB', '7 pies', 12, 7),
  ('Tabla', 'Tabla soft', 'TAB', '8 pies', 18, 19), ('Tabla', 'Tabla soft', 'TAB', '9 pies', 14, 37),
  ('SUP', 'Tabla de SUP', 'SUP', '10''6"', 2, 1), ('SUP', 'Tabla de SUP', 'SUP', '11''6"', 2, 3),
  ('Traje', 'Traje largo', 'TRA', 'XS', 10, 1), ('Traje', 'Traje largo', 'TRA', 'S', 16, 11), ('Traje', 'Traje largo', 'TRA', 'M', 20, 27),
  ('Traje', 'Traje largo', 'TRA', 'L', 16, 47), ('Traje', 'Traje largo', 'TRA', 'XL', 8, 63),
  ('Traje', 'Traje corto', 'TRA', 'XS', 4, 71), ('Traje', 'Traje corto', 'TRA', 'S', 7, 75), ('Traje', 'Traje corto', 'TRA', 'M', 8, 82),
  ('Traje', 'Traje corto', 'TRA', 'L', 7, 90), ('Traje', 'Traje corto', 'TRA', 'XL', 4, 97),
  ('Chaleco', 'Chaleco', 'CHA', 'Único', 20, 1), ('Boya', 'Boya de aguas abiertas', 'BOY', 'Única', 15, 1),
  ('Material', 'Kit de material didáctico Peque Surf', 'KIT', 'Único', 1, 1)
)
insert into public.inventory_items (asset_code, name, category, size)
select prefix || '-' || lpad((first_code + n)::text, 3, '0'), name, category, size
from sizes, generate_series(0, qty - 1) as n;

-- 9 profes con especialidades combinadas. Tarifa interna: $18.000 por hora como profe y $20.000 como guardavidas.
insert into public.crew_members (full_name, specialties) values
('Profe A', array['surf', 'natación']), ('Profe B', array['surf', 'educación física']), ('Profe C', array['surf', 'guardavidas']),
('Profe D', array['surf', 'educación física']), ('Profe E', array['natación', 'guardavidas']), ('Profe F', array['surf', 'natación']),
('Profe G', array['surf', 'educación física', 'guardavidas']), ('Profe H', array['surf']), ('Profe I', array['natación', 'guardavidas']);

-- Usuarios de prueba: creá en Authentication → Users uno por rol (coordinación, profe, encargado de equipo y
-- responsable de grupo), más un segundo responsable y un segundo profe para probar RLS. Después:
--   update public.user_roles set role = 'coordinacion' where user_id = 'UUID';
--   update public.crew_members set profile_id = 'UUID-DEL-PROFE' where full_name = 'Profe A';
-- El escenario de ejemplo (órdenes, bitácora y cambios propuestos) vive en el modo demo de la app.
