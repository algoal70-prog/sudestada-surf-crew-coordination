\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000001','coord@x','{"full_name":"Coordinación Demo"}'),
 ('00000000-0000-0000-0000-000000000002','resp1@x','{"full_name":"Responsable Colegio"}'),
 ('00000000-0000-0000-0000-000000000003','resp2@x','{"full_name":"Responsable Universidad"}'),
 ('00000000-0000-0000-0000-000000000004','profea@x','{"full_name":"Profe A"}'),
 ('00000000-0000-0000-0000-000000000005','profeb@x','{"full_name":"Profe B"}'),
 ('00000000-0000-0000-0000-000000000006','equipo@x','{"full_name":"Encargado de equipo"}');
update public.user_roles set role='coordinacion' where user_id='00000000-0000-0000-0000-000000000001';
update public.user_roles set role='profe' where user_id in ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005');
update public.user_roles set role='equipo' where user_id='00000000-0000-0000-0000-000000000006';
update public.crew_members set profile_id='00000000-0000-0000-0000-000000000004' where full_name='Profe A';
update public.crew_members set profile_id='00000000-0000-0000-0000-000000000005' where full_name='Profe B';
grant execute on function public._fortnight(date), public._adjustment_period(uuid) to authenticated;
select set_config('t.day', (current_date + 10)::text, false);

set role authenticated;
select set_config('app.uid','00000000-0000-0000-0000-000000000001', false);
insert into public.groups (id, name, kind, contact_name, responsible_id) values
 ('10000000-0000-0000-0000-000000000001','Colegio','Colegio','c','00000000-0000-0000-0000-000000000002'),
 ('10000000-0000-0000-0000-000000000002','Universidad','Universidad','c','00000000-0000-0000-0000-000000000003');

-- mínimos
do $$ begin perform public.create_proposal('10000000-0000-0000-0000-000000000001','Surf en grupo',current_setting('t.day')::date,'Mañana',7,1,12,15,0,false,'',null); raise exception 'debía fallar'; exception when others then if sqlerrm not like '%desde 8 integrantes%' then raise; end if; end $$;
do $$ begin perform public.create_proposal('10000000-0000-0000-0000-000000000001','Peque Surf',current_setting('t.day')::date,'Mañana',4,1,4,8,0,false,'',null); raise exception 'debía fallar'; exception when others then if sqlerrm not like '%4 a 7 años%' then raise; end if; end $$;

-- orden de 14 + dos clases individuales
select public.create_proposal('10000000-0000-0000-0000-000000000002','Surf en grupo',current_setting('t.day')::date,'Mañana',14,1,18,24,0,false,'',null) as p14 \gset
select public.send_budget(:'p14');
select public.add_order_member(null, :'p14', 'Integrante '||n, 20, case when n<=9 then 60 else 85 end, case when n<=9 then 'M' else 'L' end, 'Primera vez', '') from generate_series(1,14) n \g /dev/null
select public.approve_proposal(:'p14');
select (select count(*) from public.equipment_reservations) as "reservas antes de la seña (0)";
select public.register_deposit(:'p14','Transferencia') as o14 \gset
select 'orden 14: '||status||' total '||total||' seña '||deposit_amount||' '||start_time||'-'||end_time from public.work_orders where id=:'o14';
select public.create_individual_class('Alumno 1','Surf en grupo',current_setting('t.day')::date,'Mañana',31,70,'M') as i1 \gset
select public.create_individual_class('Alumno 2','Surf en grupo',current_setting('t.day')::date,'Mañana',31,70,'M') as i2 \gset

-- colegio de 26
select public.create_proposal('10000000-0000-0000-0000-000000000001','Surf en grupo',current_setting('t.day')::date,'Mañana',26,1,12,15,0,false,'',null) as p26 \gset
select public.send_budget(:'p26');
select public.add_order_member(null, :'p26', 'Integrante '||n, 14, case when n<=7 then 60 when n<=19 then 54 when n=20 then 82 else 85 end, case when n<=20 then 'M' else 'L' end, 'Primera vez', '') from generate_series(1,26) n \g /dev/null
select public.approve_proposal(:'p26');
select public.register_deposit(:'p26','Transferencia') as o26 \gset
select 'orden 26: '||status from public.work_orders where id=:'o26';
select 'faltantes: '||array_to_string(public.refresh_order(:'o26'), ' | ');
select 'cuadrilla 26: '||count(*) filter (where role='profe')||' profes, '||count(*) filter (where role='guardavida')||' gv' from public.crew_assignments where order_id=:'o26';
select 'cuadrilla 14: '||count(*) filter (where role='profe')||' profes, '||count(*) filter (where role='guardavida')||' gv' from public.crew_assignments where order_id=:'o14';
-- el precio se congela
do $$ begin perform public.create_proposal(null,'Surf en grupo',current_setting('t.day')::date,'Mañana',30,1,12,15,0,false,'',(select proposal_id from public.work_orders order by created_at desc limit 1)); raise exception 'debía fallar'; exception when others then if sqlerrm not like '%congelado%' then raise; end if; end $$;
-- cambiar a talle L resuelve los trajes
select public.update_member_size(m.id,'L') from (
  select id from public.order_members where order_id=:'o26' and wetsuit_size='M' order by created_at desc, id desc limit 3
) m \g /dev/null
select 'tras cambiar talle: '||array_to_string(public.refresh_order(:'o26'), ' | ');
-- mar no apto
select public.set_sea_report(current_setting('t.day')::date,'Mañana','no_apto','viento');
select 'tras mar no apto: '||string_agg(code||'='||status, ', ' order by code) from public.work_orders;
select 'movimientos de la 26: '||string_agg(type, ',') from public.movements where order_id=:'o26';
-- reprogramar una vez sin costo
select public.reschedule_order(:'o26', (current_setting('t.day')::date + 7), 'Mañana');
select 'reprogramada: '||status||' veces '||reschedule_count||' total '||total||', reservas en turno viejo '||(select count(*) from public.equipment_reservations where order_id=:'o26' and date=current_setting('t.day')::date) from public.work_orders where id=:'o26';
select public.set_sea_report((current_setting('t.day')::date + 7),'Mañana','no_apto','otra vez');
do $$ begin perform public.reschedule_order((select id from public.work_orders where participants=26), current_date+20, 'Mañana'); raise exception 'debía fallar'; exception when others then if sqlerrm not like '%ya usó%' then raise; end if; end $$;
do $$ begin perform public.refund_alert_order((select id from public.work_orders where participants=26)); raise exception 'debía fallar'; exception when others then if sqlerrm not like '%15 días%' then raise; end if; end $$;
-- cancelación con más de 7 días: 100 % de la seña
select 'devolución cancelación 14: '||public.cancel_order(:'o14');
select 'recursos de la 14 tras cancelar: '||(select count(*) from public.equipment_reservations where order_id=:'o14')+(select count(*) from public.crew_assignments where order_id=:'o14');

-- cambios propuestos: propone el responsable, no puede revisar quien propone
select set_config('app.uid','00000000-0000-0000-0000-000000000002', false);
select public.propose_change(:'o26','cambiar_talle','le queda chico',(select id from public.order_members where order_id=:'o26' order by created_at limit 1),'XL',null,null) as ch \gset
select 'responsable ve: '||(select count(*) from public.proposals)||' solicitudes, '||(select count(*) from public.work_orders)||' órdenes, '||(select count(*) from public.order_members)||' integrantes, '||(select count(*) from public.inventory_items)||' inventario, '||(select count(*) from public.movements)||' movimientos';
do $$ begin perform public.review_change((select id from public.change_proposals limit 1), true, ''); raise exception 'debía fallar'; exception when others then if sqlerrm not like '%rol no permite%' then raise; end if; end $$;
do $$ begin insert into public.movements (type, concept, amount, direction, method) values ('cobro','x',1,'entrada','Efectivo'); raise exception 'debía fallar'; exception when insufficient_privilege then null; end $$;
select set_config('app.uid','00000000-0000-0000-0000-000000000003', false);
select 'responsable 2 ve: '||(select count(*) from public.proposals)||' solicitudes, '||(select count(*) from public.work_orders)||' órdenes, '||(select count(*) from public.order_members)||' integrantes';
select set_config('app.uid','00000000-0000-0000-0000-000000000006', false);
select 'equipo ve: '||(select count(*) from public.inventory_items)||' inventario, '||(select count(*) from public.equipment_reservations)||' reservas, '||(select count(*) from public.proposals)||' solicitudes, '||(select count(*) from public.movements)||' movimientos';
select set_config('app.uid','00000000-0000-0000-0000-000000000001', false);
select public.review_change(:'ch', true, '');
select 'cambio: '||status||', talle '||(select wetsuit_size from public.order_members where id=member_id) from public.change_proposals where id=:'ch';

-- bitácora
select public.log_command('20000000-0000-0000-0000-000000000001','a','A',null,'EventoA',null);
select public.log_command('20000000-0000-0000-0000-000000000002','b','B',null,null,'sin cupo');
select public.log_command('20000000-0000-0000-0000-000000000003','c','C',null,'EventoC',null);
select public.log_command('20000000-0000-0000-0000-000000000003','c','C',null,'EventoC',null);
select 'bitácora: '||string_agg(coalesce(revision::text,'-')||':'||coalesce(event,'sin evento'), ', ' order by created_at, id) from public.commands;

-- cierre: llevamos la clase individual 1 a ayer (solo para la prueba)
reset role;
select set_config('t.class', :'i1', false);
update public.sea_reports set status='apto';
update public.work_orders set date=current_date-1, status='confirmada', alert_since=null where id=:'i1';
update public.equipment_reservations set date=current_date-1 where order_id=:'i1';
update public.crew_assignments set date=current_date-1 where order_id=:'i1';
select c.full_name as teacher, c.profile_id as teacher_uid from public.crew_assignments a join public.crew_members c on c.id=a.crew_member_id where a.order_id=:'i1' \gset
update public.crew_members set profile_id=null where full_name='Profe A';
update public.crew_members set profile_id='00000000-0000-0000-0000-000000000004' where full_name=:'teacher';
set role authenticated;
select 'profe de la clase: '||:'teacher';
select set_config('app.uid','00000000-0000-0000-0000-000000000005', false);
do $$ begin perform public.save_crew_hours((select id from public.crew_assignments where order_id=current_setting('t.class')::uuid), 1); raise exception 'debía fallar'; exception when others then if sqlerrm not like '%propias horas%' and sqlerrm not like '%No se encontró%' then raise; end if; end $$;
select 'profe B ve '||(select count(*) from public.work_orders)||' órdenes';
select set_config('app.uid','00000000-0000-0000-0000-000000000004', false);
select 'profe A ve '||(select count(*) from public.work_orders)||' órdenes y '||(select count(*) from public.order_members)||' integrantes';
select public.save_crew_hours((select id from public.crew_assignments where order_id=:'i1'), 1);
select public.set_attendance((select id from public.order_members where order_id=:'i1'), true);
select set_config('app.uid','00000000-0000-0000-0000-000000000001', false);
do $$ begin perform public.close_order(current_setting('t.class')::uuid); raise exception 'debía fallar'; exception when others then if sqlerrm not like '%devolución%' then raise; end if; end $$;
select set_config('app.uid','00000000-0000-0000-0000-000000000006', false);
select public.confirm_return(:'i1');
select set_config('app.uid','00000000-0000-0000-0000-000000000001', false);
select public.close_order(:'i1');
select 'facturación interna: '||string_agg(type||' '||amount||' → '||activity, ', ' order by type) from public.movements where order_id=:'i1' and direction='interno';
select public.issue_settlement((select crew_member_id from public.crew_assignments where order_id=:'i1'), public._fortnight(current_date-1)) as s1 \gset
select 'liquidación: '||status||' '||hours||' h '||total from public.settlements where id=:'s1';
do $$ begin perform public.save_crew_hours((select id from public.crew_assignments where order_id=current_setting('t.class')::uuid), 2); raise exception 'debía fallar'; exception when others then if sqlerrm not like '%ajuste%' then raise; end if; end $$;
select public.pay_settlement(:'s1','Transferencia');
select public.add_settlement_adjustment(:'s1', 9000, 'media hora') as adj \gset
select 'ajuste va a la quincena '||public._adjustment_period(:'adj')||' (emitida en '||(select period from public.settlements where id=:'s1')||')';
select public.issue_settlement((select crew_member_id from public.settlements where id=:'s1'), public._adjustment_period(:'adj')) as s2 \gset
select 'siguiente: '||status||' total '||total||' ajuste '||adjustment_total from public.settlements where id=:'s2';
select set_config('app.uid','00000000-0000-0000-0000-000000000004', false);
select 'profe A ve '||(select count(*) from public.settlements)||' liquidaciones y '||(select count(*) from public.movements)||' movimiento';
select set_config('app.uid','00000000-0000-0000-0000-000000000005', false);
do $$ begin
  if (select count(*) from public.settlements) <> 0 then raise exception 'Un profe vio la liquidación de otro'; end if;
  if exists (select 1 from public.settlements s join public.crew_members c on c.id=s.crew_member_id where c.profile_id='00000000-0000-0000-0000-000000000004') then
    raise exception 'Cambiar el id permitió leer otra liquidación';
  end if;
end $$;
reset role;
do $$ begin update public.movements set amount = 1; raise exception 'debía fallar'; exception when others then if sqlerrm not like '%inmutables%' then raise; end if; end $$;
do $$ begin update public.settlements set total = 1; raise exception 'debía fallar'; exception when others then if sqlerrm not like '%no se edita%' then raise; end if; end $$;
select 'FIN OK';
