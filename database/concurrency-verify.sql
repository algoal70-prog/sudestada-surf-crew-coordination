\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
set role authenticated;
select set_config('app.uid','00000000-0000-0000-0000-000000000001',false);
do $$ begin
  if (select count(*) from public.work_orders o join public.proposals p on p.id=o.proposal_id where p.notes in ('CONCURRENCIA-A','CONCURRENCIA-B')) <> 2 then
    raise exception 'Faltan las órdenes concurrentes';
  end if;
  if (select count(*) from public.equipment_reservations er join public.work_orders o on o.id=er.order_id join public.proposals p on p.id=o.proposal_id where p.notes in ('CONCURRENCIA-A','CONCURRENCIA-B')) <> 2 then
    raise exception 'El último equipo se consumió más de una vez o quedó parcial';
  end if;
  if (select count(*) from public.crew_assignments a join public.work_orders o on o.id=a.order_id join public.proposals p on p.id=o.proposal_id where p.notes in ('CONCURRENCIA-A','CONCURRENCIA-B')) <> 2 then
    raise exception 'La última cuadrilla se consumió más de una vez o quedó parcial';
  end if;
  if (select count(*) from public.work_orders o join public.proposals p on p.id=o.proposal_id where p.notes in ('CONCURRENCIA-A','CONCURRENCIA-B') and o.status='confirmada') <> 1 then
    raise exception 'Debía confirmarse exactamente una orden';
  end if;
  if (select count(*) from public.work_orders o join public.proposals p on p.id=o.proposal_id where p.notes in ('CONCURRENCIA-A','CONCURRENCIA-B') and o.status='confirmada_faltantes') <> 1 then
    raise exception 'La segunda orden debía quedar con faltantes';
  end if;
  if exists (
    select er.item_id,er.date,er.shift from public.equipment_reservations er
    join public.work_orders o on o.id=er.order_id join public.proposals p on p.id=o.proposal_id
    where p.notes in ('CONCURRENCIA-A','CONCURRENCIA-B') group by er.item_id,er.date,er.shift having count(*) > 1
  ) then raise exception 'Dos órdenes comparten el mismo equipo'; end if;
end $$;
select 'CONCURRENCIA OK · último recurso consumido una sola vez';
