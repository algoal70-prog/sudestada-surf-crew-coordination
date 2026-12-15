\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned

insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000001','coord-atomic@x','{"full_name":"Coordinación Demo"}'),
 ('00000000-0000-0000-0000-000000000002','resp-a-atomic@x','{"full_name":"Responsable A"}'),
 ('00000000-0000-0000-0000-000000000003','resp-b-atomic@x','{"full_name":"Responsable B"}');
update public.user_roles set role='coordinacion' where user_id='00000000-0000-0000-0000-000000000001';

-- Mundo acotado: 8 tablas, 8 trajes y una cuadrilla exacta para un grupo de 8.
update public.inventory_items set status='baja';
with picked as (select id from public.inventory_items where category='Tabla' and size='8 pies' order by asset_code limit 8)
update public.inventory_items set status='disponible' where id in (select id from picked);
with picked as (select id from public.inventory_items where category='Traje' and size='M' order by asset_code limit 8)
update public.inventory_items set status='disponible' where id in (select id from picked);
update public.crew_members set active=false;
update public.crew_members set active=true where full_name in ('Profe A','Profe B','Profe C');

set role authenticated;
select set_config('app.uid','00000000-0000-0000-0000-000000000001',false);
select set_config('t.day',(current_date+30)::text,false);
insert into public.groups (id,name,kind,contact_name,responsible_id) values
 ('10000000-0000-0000-0000-00000000000a','Grupo A','Colegio','Contacto A','00000000-0000-0000-0000-000000000002'),
 ('10000000-0000-0000-0000-00000000000b','Grupo B','Colegio','Contacto B','00000000-0000-0000-0000-000000000003');

select public.create_proposal('10000000-0000-0000-0000-00000000000a','Surf en grupo',current_setting('t.day')::date,'Mañana',8,1,12,15,0,false,'ATOMIC-A',null) as pa \gset
select set_config('t.pa', :'pa', false);
select public.send_budget(:'pa');
select public.add_order_member(null,:'pa','Integrante A '||n,13,60,'M','Primera vez','') from generate_series(1,8) n \g /dev/null
select public.approve_proposal(:'pa');
select public.execute_command('20000000-0000-0000-0000-00000000000a','register_deposit',jsonb_build_object('p_proposal_id',:'pa','p_method','Transferencia'),'Registrar seña',:'pa') #>> '{}' as oa \gset
select set_config('t.oa', :'oa', false);

-- El mismo id + los mismos datos devuelve el mismo order id y no ejecuta otra vez.
select public.execute_command('20000000-0000-0000-0000-00000000000a','register_deposit',jsonb_build_object('p_method','Transferencia','p_proposal_id',:'pa'),'Registrar seña',:'pa') #>> '{}' as replay \gset
select set_config('t.replay', :'replay', false);
do $$ begin
  if (current_setting('t.oa')::uuid) <> (current_setting('t.replay')::uuid) then raise exception 'La repetición devolvió otro resultado'; end if;
  if (select count(*) from public.work_orders where proposal_id=(current_setting('t.pa')::uuid)) <> 1 then raise exception 'Duplicó la orden'; end if;
  if (select count(*) from public.movements where order_id=(current_setting('t.oa')::uuid) and type='cobro') <> 1 then raise exception 'Duplicó la seña'; end if;
  if (select count(*) from public.equipment_reservations where order_id=(current_setting('t.oa')::uuid)) <> 16 then raise exception 'Duplicó equipo'; end if;
  if (select count(*) from public.crew_assignments where order_id=(current_setting('t.oa')::uuid)) <> 3 then raise exception 'Duplicó cuadrilla'; end if;
  if (select count(*) from public.commands where id='20000000-0000-0000-0000-00000000000a') <> 1 then raise exception 'Duplicó comando'; end if;
end $$;

-- Cambiar los datos con el mismo id no escribe ni dominio ni bitácora.
do $$ begin
  perform public.execute_command('20000000-0000-0000-0000-00000000000a','register_deposit',jsonb_build_object('p_proposal_id',(current_setting('t.pa')::uuid),'p_method','Efectivo'),'Registrar seña',(current_setting('t.pa')::uuid));
  raise exception 'debía fallar';
exception when others then if sqlerrm not like '%otros datos%' then raise; end if; end $$;
do $$ begin
  if (select count(*) from public.commands where id='20000000-0000-0000-0000-00000000000a') <> 1 then raise exception 'Escribió al rechazar el id modificado'; end if;
  if (select count(*) from public.movements where order_id=(current_setting('t.oa')::uuid)) <> 1 then raise exception 'Cambió movimientos al rechazar'; end if;
end $$;

-- Otro id para el mismo presupuesto tampoco duplica nada.
do $$ begin
  perform public.execute_command('20000000-0000-0000-0000-000000000099','register_deposit',jsonb_build_object('p_proposal_id',(current_setting('t.pa')::uuid),'p_method','Transferencia'),'Reintentar seña',(current_setting('t.pa')::uuid));
  raise exception 'debía fallar';
exception when others then if sqlerrm not like '%aprobado%' then raise; end if; end $$;
do $$ begin
  if (select count(*) from public.work_orders where proposal_id=(current_setting('t.pa')::uuid)) <> 1 then raise exception 'Duplicó con otro id'; end if;
  if (select count(*) from public.movements where order_id=(current_setting('t.oa')::uuid) and type='cobro') <> 1 then raise exception 'Duplicó cobro con otro id'; end if;
end $$;

-- Segundo grupo en el mismo turno: no toma una unidad ocupada y no deja nada parcial.
select public.create_proposal('10000000-0000-0000-0000-00000000000b','Surf en grupo',current_setting('t.day')::date,'Mañana',8,1,12,15,0,false,'ATOMIC-B',null) as pb \gset
select set_config('t.pb', :'pb', false);
select public.send_budget(:'pb');
select public.add_order_member(null,:'pb','Integrante B '||n,13,60,'M','Primera vez','') from generate_series(1,8) n \g /dev/null
select public.approve_proposal(:'pb');
select public.register_deposit(:'pb','Transferencia') as ob \gset
select set_config('t.ob', :'ob', false);
do $$ begin
  if (select status from public.work_orders where id=(current_setting('t.ob')::uuid)) <> 'confirmada_faltantes' then raise exception 'No marcó faltantes'; end if;
  if exists (select 1 from public.equipment_reservations where order_id=(current_setting('t.ob')::uuid)) then raise exception 'Dejó equipo parcial'; end if;
  if exists (select 1 from public.crew_assignments where order_id=(current_setting('t.ob')::uuid)) then raise exception 'Dejó cuadrilla parcial'; end if;
  if not (select shortages ? 'Faltan 8 trajes talle M' from public.work_orders where id=(current_setting('t.ob')::uuid)) then raise exception 'No conservó el faltante original'; end if;
end $$;

-- Reintentar en otro turno confirma una sola asignación; refrescar no la duplica.
select public.execute_command('20000000-0000-0000-0000-00000000000b','reschedule_order',jsonb_build_object('p_order_id',:'ob','p_date',current_setting('t.day')::date,'p_shift','Tarde'),'Mover turno',:'ob');
select public.execute_command('20000000-0000-0000-0000-00000000000c','refresh_order',jsonb_build_object('p_order_id',:'ob'),'Reintentar reserva',:'ob');
do $$ begin
  if (select status from public.work_orders where id=(current_setting('t.ob')::uuid)) <> 'reprogramada' then raise exception 'No confirmó al resolver'; end if;
  if (select count(*) from public.equipment_reservations where order_id=(current_setting('t.ob')::uuid)) <> 16 then raise exception 'Reintento de equipo incorrecto'; end if;
  if (select count(*) from public.crew_assignments where order_id=(current_setting('t.ob')::uuid)) <> 3 then raise exception 'Reintento de cuadrilla incorrecto'; end if;
  if (select count(distinct id) from public.equipment_reservations where order_id=(current_setting('t.ob')::uuid)) <> 16 then raise exception 'Ids de equipo duplicados'; end if;
end $$;

-- Menor de edad: rechaza y conserva la lista vacía.
select public.create_proposal('10000000-0000-0000-0000-00000000000a','Peque Surf',(current_setting('t.day')::date+1),'Mañana',1,1,4,7,0,false,'EDAD',null) as p_age \gset
select set_config('t.p_age', :'p_age', false);
do $$ begin
  perform public.add_order_member(null,(current_setting('t.p_age')::uuid),'Integrante menor',3,20,'XS','Primera vez','');
  raise exception 'debía fallar';
exception when others then if sqlerrm not like '%edad mínima de 4 años%' then raise; end if; end $$;
do $$ begin if exists(select 1 from public.order_members where request_id=(current_setting('t.p_age')::uuid)) then raise exception 'Guardó al menor rechazado'; end if; end $$;

-- Presupuesto vencido: no reserva; una versión nueva reemplaza a la anterior.
select public.create_proposal('10000000-0000-0000-0000-00000000000a','Surf en grupo',(current_setting('t.day')::date+2),'Mañana',8,1,12,15,0,false,'VENCIDO',null) as p_old \gset
select set_config('t.p_old', :'p_old', false);
select public.send_budget(:'p_old');
select public.approve_proposal(:'p_old');
reset role;
update public.proposals set valid_until=now()-interval '1 minute' where id=:'p_old';
set role authenticated;
do $$ begin
  perform public.execute_command('20000000-0000-0000-0000-00000000000d','register_deposit',jsonb_build_object('p_proposal_id',(current_setting('t.p_old')::uuid),'p_method','Efectivo'),'Seña vencida',(current_setting('t.p_old')::uuid));
  raise exception 'debía fallar';
exception when others then if sqlerrm not like '%venció%' then raise; end if; end $$;
do $$ begin
  if exists(select 1 from public.work_orders where proposal_id=(current_setting('t.p_old')::uuid)) then raise exception 'Reservó un vencido'; end if;
  if exists(select 1 from public.commands where id='20000000-0000-0000-0000-00000000000d') then raise exception 'Guardó comando de una transacción revertida'; end if;
end $$;
select public.create_proposal(null,'Surf en grupo',(current_setting('t.day')::date+2),'Mañana',8,1,12,15,0,false,'NUEVA VERSION',:'p_old') as p_new \gset
select set_config('t.p_new', :'p_new', false);
do $$ begin
  if (select status from public.proposals where id=(current_setting('t.p_old')::uuid)) <> 'reemplazada' then raise exception 'No reemplazó la versión'; end if;
  if (select version from public.proposals where id=(current_setting('t.p_new')::uuid)) <> 2 then raise exception 'Versión incorrecta'; end if;
end $$;

-- Mar no apto: alerta sin liberar ni devolver; solo reprogramar mueve los recursos.
select public.set_sea_report(current_setting('t.day')::date,'Mañana','no_apto','Prueba de alerta');
do $$ begin
  if (select status from public.work_orders where id=(current_setting('t.oa')::uuid)) <> 'en_alerta' then raise exception 'No pasó a alerta'; end if;
  if (select count(*) from public.equipment_reservations where order_id=(current_setting('t.oa')::uuid)) <> 16 then raise exception 'Liberó equipo antes de reprogramar'; end if;
  if (select count(*) from public.crew_assignments where order_id=(current_setting('t.oa')::uuid)) <> 3 then raise exception 'Liberó cuadrilla antes de reprogramar'; end if;
  if (select count(*) from public.movements where order_id=(current_setting('t.oa')::uuid) and type='cobro') <> 1 then raise exception 'Perdió la seña'; end if;
  if exists(select 1 from public.movements where order_id=(current_setting('t.oa')::uuid) and type='devolucion') then raise exception 'Devolvió antes de tiempo'; end if;
end $$;
select public.reschedule_order(:'oa',(current_setting('t.day')::date+7),'Mañana');
do $$ begin
  if exists(select 1 from public.equipment_reservations where order_id=(current_setting('t.oa')::uuid) and date=current_setting('t.day')::date) then raise exception 'Conservó equipo en el turno viejo'; end if;
  if (select count(*) from public.movements where order_id=(current_setting('t.oa')::uuid) and type='cobro') <> 1 then raise exception 'Cambió la seña al reprogramar'; end if;
end $$;

-- RLS: cambiar el id no deja leer la orden de otro responsable.
select set_config('app.uid','00000000-0000-0000-0000-000000000003',false);
do $$ begin
  if exists(select 1 from public.work_orders where id=(current_setting('t.oa')::uuid)) then raise exception 'RLS expuso la orden de otro grupo'; end if;
  if not exists(select 1 from public.work_orders where id=(current_setting('t.ob')::uuid)) then raise exception 'RLS ocultó la orden propia'; end if;
end $$;
select set_config('app.uid','00000000-0000-0000-0000-000000000001',false);

-- Revisión desactualizada: la orden y el cambio quedan intactos.
select set_config('app.uid','00000000-0000-0000-0000-000000000002',false);
select public.propose_change(:'oa','mover_turno','Prueba de revisión',null,null,(current_setting('t.day')::date+14),'Tarde') as change_id \gset
select set_config('t.change_id', :'change_id', false);
select set_config('app.uid','00000000-0000-0000-0000-000000000001',false);
do $$ begin
  perform public.review_change((current_setting('t.change_id')::uuid),true,'',0);
  raise exception 'debía fallar';
exception when others then if sqlerrm not like '%desactualizada%' then raise; end if; end $$;
do $$ begin
  if (select status||':'||revision from public.change_proposals where id=(current_setting('t.change_id')::uuid)) <> 'pendiente:1' then raise exception 'Cambió la revisión rechazada'; end if;
  if (select shift from public.work_orders where id=(current_setting('t.oa')::uuid)) <> 'Mañana' then raise exception 'Aplicó una revisión vieja'; end if;
end $$;

-- Una falla después de reservar equipo revierte orden, seña, equipo y comando.
select public.create_proposal('10000000-0000-0000-0000-00000000000a','Surf en grupo',(current_setting('t.day')::date+20),'Mañana',8,1,12,15,0,false,'ROLLBACK',null) as p_rollback \gset
select set_config('t.p_rollback', :'p_rollback', false);
select public.send_budget(:'p_rollback');
select public.add_order_member(null,:'p_rollback','Integrante R '||n,13,60,'M','Primera vez','') from generate_series(1,8) n \g /dev/null
select public.approve_proposal(:'p_rollback');
reset role;
create function public._test_fail_assignment() returns trigger language plpgsql as $$ begin raise exception 'Falla intermedia de prueba'; end $$;
create trigger fail_assignment before insert on public.crew_assignments for each row execute function public._test_fail_assignment();
set role authenticated;
do $$ begin
  perform public.execute_command('20000000-0000-0000-0000-00000000000e','register_deposit',jsonb_build_object('p_proposal_id',(current_setting('t.p_rollback')::uuid),'p_method','Efectivo'),'Rollback',(current_setting('t.p_rollback')::uuid));
  raise exception 'debía fallar';
exception when others then if sqlerrm not like '%Falla intermedia%' then raise; end if; end $$;
do $$ begin
  if exists(select 1 from public.work_orders where proposal_id=(current_setting('t.p_rollback')::uuid)) then raise exception 'Rollback dejó orden'; end if;
  if (select status from public.proposals where id=(current_setting('t.p_rollback')::uuid)) <> 'aprobada_sin_sena' then raise exception 'Rollback cambió propuesta'; end if;
  if exists(select 1 from public.commands where id='20000000-0000-0000-0000-00000000000e') then raise exception 'Rollback dejó comando'; end if;
end $$;
reset role;
drop trigger fail_assignment on public.crew_assignments;
drop function public._test_fail_assignment();

-- Prepara dos pedidos de Peque Surf para competir por el último equipo en dos sesiones.
update public.inventory_items set status='baja';
with picked as (select id from public.inventory_items where category='Tabla' and size='6 pies' order by asset_code limit 1)
update public.inventory_items set status='disponible' where id in (select id from picked);
with picked as (select id from public.inventory_items where category='Traje' and size='XS' order by asset_code limit 1)
update public.inventory_items set status='disponible' where id in (select id from picked);
update public.crew_members set active=false;
update public.crew_members set active=true where full_name in ('Profe A','Profe C');
set role authenticated;
select public.create_proposal('10000000-0000-0000-0000-00000000000a','Peque Surf',(current_setting('t.day')::date+30),'Mañana',1,1,4,7,0,false,'CONCURRENCIA-A',null) as pc1 \gset
select set_config('t.pc1', :'pc1', false);
select public.create_proposal('10000000-0000-0000-0000-00000000000b','Peque Surf',(current_setting('t.day')::date+30),'Mañana',1,1,4,7,0,false,'CONCURRENCIA-B',null) as pc2 \gset
select set_config('t.pc2', :'pc2', false);
select public.send_budget(id) from public.proposals where id in (:'pc1',:'pc2');
select public.add_order_member(null,id,'Integrante concurrence',5,25,'XS','Primera vez','') from public.proposals where id in (:'pc1',:'pc2') \g /dev/null
select public.approve_proposal(id) from public.proposals where id in (:'pc1',:'pc2');

select 'ATOMICIDAD OK · concurrencia preparada';
