-- Sudestada Escuela de Surf
-- Ejecutar completo en el SQL Editor de un proyecto gratuito propio de Supabase.
-- La clave service_role nunca se usa en el navegador.

create extension if not exists pgcrypto;

create type public.app_role as enum ('coordinacion', 'responsable', 'profe', 'equipo');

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

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('Colegio', 'Empresa', 'Familias', 'Club')),
  contact_name text not null,
  email text not null default '',
  phone text not null default '',
  responsible_id uuid not null references public.profiles(id) on delete restrict,
  age_range text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  group_id uuid not null references public.groups(id) on delete restrict,
  activity text not null check (activity in ('Surf en grupo', 'Surf en familia', 'Peque Surf', 'SUP', 'Aguas abiertas')),
  requested_date date not null,
  shift text not null check (shift in ('Mañana', 'Tarde')),
  participants integer not null check (participants > 0),
  blocks integer not null check (blocks between 1 and 3),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  total numeric(14,2) not null check (total >= 0),
  status text not null default 'consulta' check (status in ('consulta', 'cotizada', 'aceptada', 'convertida')),
  valid_until date not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table public.work_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  proposal_id uuid not null unique references public.proposals(id) on delete restrict,
  group_id uuid not null references public.groups(id) on delete restrict,
  activity text not null check (activity in ('Surf en grupo', 'Surf en familia', 'Peque Surf', 'SUP', 'Aguas abiertas')),
  date date not null,
  shift text not null check (shift in ('Mañana', 'Tarde')),
  start_time text not null,
  end_time text not null,
  participants integer not null check (participants > 0),
  blocks integer not null check (blocks between 1 and 3),
  status text not null default 'borrador' check (status in ('borrador', 'confirmada', 'lista', 'realizada', 'rendida', 'liquidada', 'suspendida')),
  sea_status text not null default 'pendiente' check (sea_status in ('pendiente', 'apto', 'restringido', 'suspendido')),
  sea_notes text not null default '',
  meeting_point text not null default 'Puesto Sudestada · Playa Grande',
  total numeric(14,2) not null check (total >= 0),
  created_at timestamptz not null default now()
);

create table public.order_members (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.work_orders(id) on delete cascade,
  full_name text not null,
  age integer not null check (age between 4 and 99),
  wetsuit_size text not null,
  experience text not null check (experience in ('Primera vez', 'Principiante', 'Intermedio', 'Avanzado')),
  medical_notes text not null default ''
);

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  asset_code text not null unique,
  name text not null,
  category text not null check (category in ('Tabla', 'Traje', 'SUP', 'Accesorio')),
  size text not null default '',
  status text not null default 'disponible' check (status in ('disponible', 'mantenimiento', 'dañado')),
  condition text not null default 'Bueno' check (condition in ('Nuevo', 'Bueno', 'Regular')),
  purchase_date date
);

create table public.equipment_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.work_orders(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique(order_id, item_id)
);

create table public.crew_members (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  full_name text not null,
  phone text not null default '',
  role text not null check (role in ('profe', 'guardavida')),
  specialties text[] not null default '{}',
  day_rate numeric(14,2) not null default 0 check (day_rate >= 0),
  active boolean not null default true
);

create table public.crew_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.work_orders(id) on delete cascade,
  crew_member_id uuid not null references public.crew_members(id) on delete restrict,
  role text not null check (role in ('profe', 'guardavida')),
  amount numeric(14,2) not null check (amount >= 0),
  settled boolean not null default false,
  unique(order_id, crew_member_id)
);

create table public.movements (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.work_orders(id) on delete restrict,
  type text not null check (type in ('factura', 'cobro', 'liquidacion', 'ajuste')),
  concept text not null,
  amount numeric(14,2) not null check (amount > 0),
  direction text not null check (direction in ('entrada', 'salida', 'informativo')),
  method text not null check (method in ('Transferencia', 'Efectivo', 'Interno')),
  recipient_id uuid references public.profiles(id) on delete restrict,
  date date not null,
  created_at timestamptz not null default now()
);

create table public.damage_reports (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id) on delete restrict,
  order_id uuid references public.work_orders(id) on delete restrict,
  description text not null,
  status text not null default 'abierto' check (status in ('abierto', 'en_reparacion', 'resuelto')),
  estimated_cost numeric(14,2) not null default 0 check (estimated_cost >= 0),
  reported_at timestamptz not null default now()
);

-- Grants de Data API: RLS limita las filas; los movimientos no reciben UPDATE ni DELETE.
grant select, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select, insert, update on public.groups to authenticated;
grant select, insert, update on public.proposals to authenticated;
grant select, insert, update on public.work_orders to authenticated;
grant select, insert, update on public.order_members to authenticated;
grant select, insert, update on public.inventory_items to authenticated;
grant select, insert on public.equipment_reservations to authenticated;
grant select, insert, update on public.crew_members to authenticated;
grant select, insert, update on public.crew_assignments to authenticated;
grant select, insert on public.movements to authenticated;
grant select, insert, update on public.damage_reports to authenticated;
grant all on public.profiles to service_role;
grant all on public.user_roles to service_role;
grant all on public.groups to service_role;
grant all on public.proposals to service_role;
grant all on public.work_orders to service_role;
grant all on public.order_members to service_role;
grant all on public.inventory_items to service_role;
grant all on public.equipment_reservations to service_role;
grant all on public.crew_members to service_role;
grant all on public.crew_assignments to service_role;
grant all on public.movements to service_role;
grant all on public.damage_reports to service_role;

create index groups_responsible_id_idx on public.groups(responsible_id);
create index proposals_group_id_idx on public.proposals(group_id);
create index work_orders_group_id_idx on public.work_orders(group_id);
create index work_orders_date_shift_idx on public.work_orders(date, shift);
create index order_members_order_id_idx on public.order_members(order_id);
create index equipment_reservations_order_id_idx on public.equipment_reservations(order_id);
create index equipment_reservations_item_id_idx on public.equipment_reservations(item_id);
create index crew_members_profile_id_idx on public.crew_members(profile_id);
create index crew_assignments_order_id_idx on public.crew_assignments(order_id);
create index crew_assignments_crew_member_id_idx on public.crew_assignments(crew_member_id);
create index movements_order_id_idx on public.movements(order_id);
create index movements_recipient_id_idx on public.movements(recipient_id);
create index damage_reports_item_id_idx on public.damage_reports(item_id);

-- El alta crea perfil y un rol seguro por defecto. Coordinación cambia el rol desde SQL.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.can_access_group(_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.groups g where g.id = _group_id and g.responsible_id = (select auth.uid())
  ) or exists (
    select 1
    from public.work_orders o
    join public.crew_assignments a on a.order_id = o.id
    join public.crew_members c on c.id = a.crew_member_id
    where o.group_id = _group_id and c.profile_id = (select auth.uid())
  )
$$;

create or replace function public.can_access_order(_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.work_orders o
    join public.groups g on g.id = o.group_id
    where o.id = _order_id and g.responsible_id = (select auth.uid())
  ) or exists (
    select 1
    from public.crew_assignments a
    join public.crew_members c on c.id = a.crew_member_id
    where a.order_id = _order_id and c.profile_id = (select auth.uid())
  )
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.can_access_group(uuid) from public, anon;
grant execute on function public.can_access_group(uuid) to authenticated, service_role;
revoke execute on function public.can_access_order(uuid) from public, anon;
grant execute on function public.can_access_order(uuid) to authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.groups enable row level security;
alter table public.proposals enable row level security;
alter table public.work_orders enable row level security;
alter table public.order_members enable row level security;
alter table public.inventory_items enable row level security;
alter table public.equipment_reservations enable row level security;
alter table public.crew_members enable row level security;
alter table public.crew_assignments enable row level security;
alter table public.movements enable row level security;
alter table public.damage_reports enable row level security;

create policy "Perfil propio o coordinación" on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'coordinacion')));
create policy "Actualizar perfil propio" on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Rol propio o coordinación" on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'coordinacion')));

create policy "Lectura de grupos por rol" on public.groups for select to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo')) or (select public.can_access_group(id)));
create policy "Coordinación crea grupos" on public.groups for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')));
create policy "Coordinación actualiza grupos" on public.groups for update to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion'))) with check ((select public.has_role((select auth.uid()), 'coordinacion')));

create policy "Propuestas de coordinación o responsable" on public.proposals for select to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or exists (select 1 from public.groups g where g.id = group_id and g.responsible_id = (select auth.uid())));
create policy "Coordinación crea propuestas" on public.proposals for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')));
create policy "Coordinación actualiza propuestas" on public.proposals for update to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion'))) with check ((select public.has_role((select auth.uid()), 'coordinacion')));

create policy "Órdenes visibles por rol" on public.work_orders for select to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo')) or (select public.can_access_order(id)));
create policy "Coordinación crea órdenes" on public.work_orders for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')));
create policy "Coordinación actualiza órdenes" on public.work_orders for update to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion'))) with check ((select public.has_role((select auth.uid()), 'coordinacion')));

create policy "Integrantes del grupo o coordinación" on public.order_members for select to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or exists (select 1 from public.groups g join public.work_orders o on o.group_id = g.id where o.id = order_id and g.responsible_id = (select auth.uid())));
create policy "Responsable o coordinación carga integrantes" on public.order_members for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')) or exists (select 1 from public.groups g join public.work_orders o on o.group_id = g.id where o.id = order_id and g.responsible_id = (select auth.uid())));
create policy "Coordinación actualiza integrantes" on public.order_members for update to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion'))) with check ((select public.has_role((select auth.uid()), 'coordinacion')));

create policy "Equipo y coordinación leen inventario" on public.inventory_items for select to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo')));
create policy "Coordinación crea inventario" on public.inventory_items for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')));
create policy "Equipo y coordinación actualizan inventario" on public.inventory_items for update to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo'))) with check ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo')));
create policy "Equipo y coordinación leen reservas" on public.equipment_reservations for select to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo')));
create policy "Coordinación reserva equipo" on public.equipment_reservations for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')));

create policy "Cuadrilla propia o coordinación" on public.crew_members for select to authenticated
using (profile_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'coordinacion')));
create policy "Coordinación crea cuadrilla" on public.crew_members for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')));
create policy "Coordinación actualiza cuadrilla" on public.crew_members for update to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion'))) with check ((select public.has_role((select auth.uid()), 'coordinacion')));
create policy "Asignaciones propias o coordinación" on public.crew_assignments for select to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or exists (select 1 from public.crew_members c where c.id = crew_member_id and c.profile_id = (select auth.uid())));
create policy "Coordinación crea asignaciones" on public.crew_assignments for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')));
create policy "Coordinación actualiza asignaciones" on public.crew_assignments for update to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion'))) with check ((select public.has_role((select auth.uid()), 'coordinacion')));

create policy "Movimientos de coordinación o destinatario" on public.movements for select to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or recipient_id = (select auth.uid()));
create policy "Coordinación registra movimientos" on public.movements for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')));

create policy "Equipo y coordinación leen daños" on public.damage_reports for select to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo')));
create policy "Equipo y coordinación informan daños" on public.damage_reports for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo')));
create policy "Equipo y coordinación actualizan daños" on public.damage_reports for update to authenticated
using ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo'))) with check ((select public.has_role((select auth.uid()), 'coordinacion')) or (select public.has_role((select auth.uid()), 'equipo')));

-- Bloqueo adicional contra cambios o borrados financieros, incluso por error administrativo.
create or replace function public.prevent_movement_mutation()
returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'Los movimientos financieros son inmutables; registrá un ajuste';
end;
$$;
create trigger movements_are_immutable
before update or delete on public.movements
for each row execute function public.prevent_movement_mutation();

-- Controles de integridad para no marcar lista o liquidada una orden incompleta.
create or replace function public.validate_work_order_status()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_ratio integer;
  v_required integer;
  v_count integer;
  v_paid numeric;
  v_category text;
begin
  if new.status = 'lista' and old.status is distinct from new.status then
    if new.sea_status in ('pendiente', 'suspendido') then raise exception 'El mar debe estar evaluado y la salida habilitada'; end if;
    v_ratio := case new.activity when 'Surf en grupo' then 6 when 'Surf en familia' then 4 when 'Peque Surf' then 2 when 'SUP' then 4 when 'Aguas abiertas' then 3 end;
    v_required := ceil(new.participants::numeric / v_ratio);
    select count(*) into v_count from public.crew_assignments where order_id = new.id and role = 'profe';
    if v_count < v_required then raise exception 'Faltan profes asignados'; end if;
    v_required := greatest(1, ceil(new.participants::numeric / 20));
    select count(*) into v_count from public.crew_assignments where order_id = new.id and role = 'guardavida';
    if v_count < v_required then raise exception 'Faltan guardavidas asignados'; end if;
    v_category := case when new.activity = 'SUP' then 'SUP' else 'Tabla' end;
    select count(*) into v_count from public.equipment_reservations er join public.inventory_items i on i.id = er.item_id where er.order_id = new.id and i.category = v_category;
    if v_count < new.participants then raise exception 'Faltan tablas reservadas'; end if;
    select count(*) into v_count from public.equipment_reservations er join public.inventory_items i on i.id = er.item_id where er.order_id = new.id and i.category = 'Traje';
    if v_count < new.participants then raise exception 'Faltan trajes reservados'; end if;
    if new.activity = 'Aguas abiertas' and exists (
      select 1 from public.crew_assignments a join public.crew_members c on c.id = a.crew_member_id
      where a.order_id = new.id and a.role = 'profe' and not (c.specialties && array['natación', 'guardavidas'])
    ) then raise exception 'Aguas abiertas exige profes con natación o guardavidas'; end if;
  end if;
  if new.status = 'liquidada' and old.status is distinct from new.status then
    select coalesce(sum(case when type = 'cobro' then amount when type = 'ajuste' and direction = 'entrada' then amount when type = 'ajuste' and direction = 'salida' then -amount else 0 end), 0)
    into v_paid from public.movements where order_id = new.id;
    if v_paid < new.total then raise exception 'La orden todavía tiene saldo pendiente'; end if;
    if exists (select 1 from public.crew_assignments where order_id = new.id and not settled) then raise exception 'Hay cuadrilla sin liquidar'; end if;
  end if;
  return new;
end;
$$;
create trigger validate_work_order_status
before update of status on public.work_orders
for each row execute function public.validate_work_order_status();

-- Conversión atómica de propuesta a orden.
create or replace function public.convert_proposal(p_proposal_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  p public.proposals%rowtype;
  v_order_id uuid := gen_random_uuid();
begin
  if not public.has_role((select auth.uid()), 'coordinacion') then raise exception 'Solo coordinación puede convertir propuestas'; end if;
  select * into p from public.proposals where id = p_proposal_id for update;
  if not found then raise exception 'Propuesta inexistente'; end if;
  if p.status = 'convertida' then
    return (select id from public.work_orders where proposal_id = p.id);
  end if;
  if p.status <> 'aceptada' then raise exception 'La propuesta debe estar aceptada'; end if;
  insert into public.work_orders (
    id, code, proposal_id, group_id, activity, date, shift, start_time, end_time,
    participants, blocks, total, sea_notes
  ) values (
    v_order_id,
    'JOR-' || extract(year from now()) || '-' || lpad((select (count(*) + 1)::text from public.work_orders), 3, '0'),
    p.id, p.group_id, p.activity, p.requested_date, p.shift,
    case when p.shift = 'Mañana' then '09:00' else '16:00' end,
    case when p.shift = 'Mañana' then '11:30' else '18:30' end,
    p.participants, p.blocks, p.total, 'Coordinación todavía no evaluó el mar.'
  );
  update public.proposals set status = 'convertida' where id = p.id;
  return v_order_id;
end;
$$;

-- Asignación atómica de inventario y cuadrilla. El lock evita dobles reservas simultáneas.
create or replace function public.assign_order_resources(p_order_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  o public.work_orders%rowtype;
  r record;
  v_ratio integer;
  v_instructors integer;
  v_lifeguards integer;
  v_current integer;
  v_needed integer;
  v_added integer;
  v_category text;
  v_shortages text[] := '{}';
begin
  if not public.has_role((select auth.uid()), 'coordinacion') then raise exception 'Solo coordinación puede asignar recursos'; end if;
  select * into o from public.work_orders where id = p_order_id;
  if not found then raise exception 'Orden inexistente'; end if;
  perform pg_advisory_xact_lock(724196);
  v_ratio := case o.activity when 'Surf en grupo' then 6 when 'Surf en familia' then 4 when 'Peque Surf' then 2 when 'SUP' then 4 when 'Aguas abiertas' then 3 end;
  v_instructors := ceil(o.participants::numeric / v_ratio);
  v_lifeguards := greatest(1, ceil(o.participants::numeric / 20));
  v_category := case when o.activity = 'SUP' then 'SUP' else 'Tabla' end;

  select count(*) into v_current from public.equipment_reservations er join public.inventory_items i on i.id = er.item_id where er.order_id = o.id and i.category = v_category;
  v_needed := greatest(0, o.participants - v_current);
  v_added := 0;
  for r in
    select i.id from public.inventory_items i
    where i.category = v_category and i.status = 'disponible'
      and not exists (select 1 from public.equipment_reservations own where own.order_id = o.id and own.item_id = i.id)
      and not exists (
        select 1 from public.equipment_reservations er join public.work_orders other on other.id = er.order_id
        where er.item_id = i.id and other.date = o.date and other.shift = o.shift and other.id <> o.id and other.status <> 'suspendida'
      )
    order by i.asset_code for update skip locked limit v_needed
  loop
    insert into public.equipment_reservations (order_id, item_id) values (o.id, r.id);
    v_added := v_added + 1;
  end loop;
  if v_added < v_needed then v_shortages := array_append(v_shortages, (v_needed - v_added)::text || ' ' || lower(v_category)); end if;

  select count(*) into v_current from public.equipment_reservations er join public.inventory_items i on i.id = er.item_id where er.order_id = o.id and i.category = 'Traje';
  v_needed := greatest(0, o.participants - v_current);
  v_added := 0;
  for r in
    select i.id from public.inventory_items i
    where i.category = 'Traje' and i.status = 'disponible'
      and not exists (select 1 from public.equipment_reservations own where own.order_id = o.id and own.item_id = i.id)
      and not exists (
        select 1 from public.equipment_reservations er join public.work_orders other on other.id = er.order_id
        where er.item_id = i.id and other.date = o.date and other.shift = o.shift and other.id <> o.id and other.status <> 'suspendida'
      )
    order by i.asset_code for update skip locked limit v_needed
  loop
    insert into public.equipment_reservations (order_id, item_id) values (o.id, r.id);
    v_added := v_added + 1;
  end loop;
  if v_added < v_needed then v_shortages := array_append(v_shortages, (v_needed - v_added)::text || ' trajes'); end if;

  select count(*) into v_current from public.crew_assignments where order_id = o.id and role = 'profe';
  v_needed := greatest(0, v_instructors - v_current);
  v_added := 0;
  for r in
    select c.id, c.day_rate from public.crew_members c
    where c.active and c.role = 'profe'
      and (o.activity <> 'Aguas abiertas' or c.specialties && array['natación', 'guardavidas'])
      and not exists (select 1 from public.crew_assignments own where own.order_id = o.id and own.crew_member_id = c.id)
      and not exists (
        select 1 from public.crew_assignments a join public.work_orders other on other.id = a.order_id
        where a.crew_member_id = c.id and other.date = o.date and other.shift = o.shift and other.id <> o.id and other.status <> 'suspendida'
      )
    order by c.full_name limit v_needed
  loop
    insert into public.crew_assignments (order_id, crew_member_id, role, amount) values (o.id, r.id, 'profe', r.day_rate);
    v_added := v_added + 1;
  end loop;
  if v_added < v_needed then v_shortages := array_append(v_shortages, (v_needed - v_added)::text || ' profes'); end if;

  select count(*) into v_current from public.crew_assignments where order_id = o.id and role = 'guardavida';
  v_needed := greatest(0, v_lifeguards - v_current);
  v_added := 0;
  for r in
    select c.id, c.day_rate from public.crew_members c
    where c.active and c.role = 'guardavida'
      and not exists (select 1 from public.crew_assignments own where own.order_id = o.id and own.crew_member_id = c.id)
      and not exists (
        select 1 from public.crew_assignments a join public.work_orders other on other.id = a.order_id
        where a.crew_member_id = c.id and other.date = o.date and other.shift = o.shift and other.id <> o.id and other.status <> 'suspendida'
      )
    order by c.full_name limit v_needed
  loop
    insert into public.crew_assignments (order_id, crew_member_id, role, amount) values (o.id, r.id, 'guardavida', r.day_rate);
    v_added := v_added + 1;
  end loop;
  if v_added < v_needed then v_shortages := array_append(v_shortages, (v_needed - v_added)::text || ' guardavidas'); end if;
  return jsonb_build_object('shortages', v_shortages);
end;
$$;

create or replace function public.settle_crew_assignment(p_assignment_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare a public.crew_assignments%rowtype; c public.crew_members%rowtype;
begin
  if not public.has_role((select auth.uid()), 'coordinacion') then raise exception 'Solo coordinación liquida cuadrillas'; end if;
  select * into a from public.crew_assignments where id = p_assignment_id for update;
  if not found then raise exception 'Asignación inexistente'; end if;
  if a.settled then return; end if;
  select * into c from public.crew_members where id = a.crew_member_id;
  insert into public.movements (order_id, type, concept, amount, direction, method, recipient_id, date)
  values (a.order_id, 'liquidacion', 'Liquidación ' || c.full_name, a.amount, 'salida', 'Interno', c.profile_id, current_date);
  update public.crew_assignments set settled = true where id = a.id;
end;
$$;

create or replace function public.report_damage(p_item_id uuid, p_order_id uuid, p_description text, p_estimated_cost numeric)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare v_id uuid := gen_random_uuid();
begin
  if not (public.has_role((select auth.uid()), 'coordinacion') or public.has_role((select auth.uid()), 'equipo')) then raise exception 'Tu rol no puede informar daños'; end if;
  insert into public.damage_reports (id, item_id, order_id, description, estimated_cost) values (v_id, p_item_id, nullif(p_order_id, '00000000-0000-0000-0000-000000000000'::uuid), p_description, p_estimated_cost);
  update public.inventory_items set status = 'dañado' where id = p_item_id;
  return v_id;
end;
$$;

revoke execute on function public.convert_proposal(uuid) from public, anon;
revoke execute on function public.assign_order_resources(uuid) from public, anon;
revoke execute on function public.settle_crew_assignment(uuid) from public, anon;
revoke execute on function public.report_damage(uuid, uuid, text, numeric) from public, anon;
grant execute on function public.convert_proposal(uuid) to authenticated;
grant execute on function public.assign_order_resources(uuid) to authenticated;
grant execute on function public.settle_crew_assignment(uuid) to authenticated;
grant execute on function public.report_damage(uuid, uuid, text, numeric) to authenticated;

-- Inventario inicial editable. Los grupos y usuarios se cargan desde la aplicación/Auth.
insert into public.inventory_items (asset_code, name, category, size, condition) values
('TAB-001', 'Softboard escuela', 'Tabla', '8''0"', 'Bueno'),
('TAB-002', 'Softboard escuela', 'Tabla', '8''0"', 'Bueno'),
('TAB-003', 'Softboard escuela', 'Tabla', '7''0"', 'Bueno'),
('TAB-004', 'Softboard escuela', 'Tabla', '7''0"', 'Bueno'),
('SUP-001', 'Tabla SUP all around', 'SUP', '10''6"', 'Bueno'),
('SUP-002', 'Tabla SUP all around', 'SUP', '10''6"', 'Bueno'),
('TRA-001', 'Traje de neoprene 3/2', 'Traje', 'S', 'Bueno'),
('TRA-002', 'Traje de neoprene 3/2', 'Traje', 'M', 'Bueno'),
('TRA-003', 'Traje de neoprene 3/2', 'Traje', 'L', 'Bueno'),
('TRA-004', 'Traje de neoprene 3/2', 'Traje', 'XL', 'Bueno');

-- Después de crear tu usuario en Authentication → Users:
-- update public.user_roles set role = 'coordinacion' where user_id = 'TU-UUID';
-- Para vincular un profe: update public.crew_members set profile_id = 'UUID-DEL-PROFE' where id = 'UUID-DE-CUADRILLA';
