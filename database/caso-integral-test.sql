\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
-- Datos sintéticos únicamente. El calendario se desplaza para ejercitar los plazos con reloj real.
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000001','coord@example.test','{"full_name":"Coordinación Demo"}'),
 ('00000000-0000-0000-0000-000000000002','cole@example.test','{"full_name":"Responsable Colegio"}'),
 ('00000000-0000-0000-0000-000000000003','empresa@example.test','{"full_name":"Responsable Empresa"}'),
 ('00000000-0000-0000-0000-000000000006','equipo@example.test','{"full_name":"Equipo Demo"}'),
 ('00000000-0000-0000-0000-000000000007','egresados@example.test','{"full_name":"Responsable Egresados"}');
insert into auth.users(id,email,raw_user_meta_data)
 select ('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'profe'||n||'@example.test',jsonb_build_object('full_name','Profe '||chr(64+n)) from generate_series(1,9) n;
update public.user_roles set role='profe' where user_id::text like '30000000%';
update public.user_roles set role='coordinacion' where user_id='00000000-0000-0000-0000-000000000001';
update public.user_roles set role='equipo' where user_id='00000000-0000-0000-0000-000000000006';
update public.crew_members set profile_id=('30000000-0000-0000-0000-'||lpad((ascii(right(full_name,1))-64)::text,12,'0'))::uuid;
select set_config('t.day',(current_date+10)::text,false);
select set_config('t.alternative',(current_date+12)::text,false);
select set_config('t.saturday',(current_date+((6-extract(dow from current_date)::integer+7)%7))::text,false);
set role authenticated;
select set_config('app.uid','00000000-0000-0000-0000-000000000002',false);
insert into public.groups(id,name,kind,contact_name,responsible_id) values ('10000000-0000-0000-0000-000000000001','Colegio de prueba','Colegio','Contacto sintético','00000000-0000-0000-0000-000000000002');
select set_config('app.uid','00000000-0000-0000-0000-000000000003',false);
insert into public.groups(id,name,kind,contact_name,responsible_id) values ('10000000-0000-0000-0000-000000000002','Empresa de prueba','Equipo de trabajo','Contacto sintético','00000000-0000-0000-0000-000000000003');
select public.create_proposal('10000000-0000-0000-0000-000000000002','Surf en grupo',current_setting('t.alternative')::date,'Tarde',14,1,18,40,0,false,'EMPRESA',null) as pe \gset
select set_config('app.uid','00000000-0000-0000-0000-000000000007',false);
insert into public.groups(id,name,kind,contact_name,responsible_id) values ('10000000-0000-0000-0000-000000000003','Egresados de prueba','Egresados','Contacto sintético','00000000-0000-0000-0000-000000000007');
select public.create_proposal('10000000-0000-0000-0000-000000000003','Surf en grupo',current_setting('t.saturday')::date,'Tarde',12,1,17,18,0,false,'EGRESADOS SABADO',null) as pg \gset
-- El responsable no puede cargar solicitudes ajenas ni nuevas versiones.
do $$ begin
 perform public.create_proposal('10000000-0000-0000-0000-000000000001','Surf en grupo',current_setting('t.day')::date,'Mañana',26,1,16,17,0,false,'AJENA',null);
 raise exception 'Debió rechazar grupo ajeno';
exception when others then if sqlerrm not like '%tu propio grupo%' then raise; end if; end $$;
select set_config('app.uid','00000000-0000-0000-0000-000000000002',false);
select public.create_proposal('10000000-0000-0000-0000-000000000001','Surf en grupo',current_setting('t.day')::date,'Mañana',26,1,16,17,0,false,'COLEGIO V1',null) as p1 \gset
select set_config('t.p1',:'p1',false);
do $$ begin
 perform public.create_proposal('10000000-0000-0000-0000-000000000001','Surf en grupo',current_setting('t.day')::date,'Mañana',26,2,16,17,0,false,'VERSION AJENA',current_setting('t.p1')::uuid);
 raise exception 'Debió rechazar versión del responsable';
exception when others then if sqlerrm not like '%coordinación%' then raise; end if; end $$;
select set_config('app.uid','00000000-0000-0000-0000-000000000006',false);
select public.set_item_drying(id,true) from (select id from public.inventory_items where category='Traje' and size='M' order by asset_code limit 14) suits;
do $$ begin
 if (select count(*) from public.inventory_items where status='secando')<>14 then raise exception 'No hay 14 secándose'; end if;
 if exists(select 1 from public.damage_reports) then raise exception 'Secado creó daño'; end if;
end $$;
select set_config('app.uid','00000000-0000-0000-0000-000000000001',false);
select public.create_individual_class('Alumno 1','Surf en grupo',current_setting('t.day')::date,'Mañana',30,70,'M') as i1 \gset
select public.create_individual_class('Alumno 2','Surf en grupo',current_setting('t.day')::date,'Mañana',30,70,'M') as i2 \gset
select public.send_budget(:'p1');
select public.create_proposal('10000000-0000-0000-0000-000000000001','Surf en grupo',current_setting('t.day')::date,'Mañana',26,2,16,17,0,false,'COLEGIO V2',:'p1') as p2 \gset
select set_config('app.uid','00000000-0000-0000-0000-000000000002',false);
select public.add_order_member(null,:'p2','Integrante '||n,17,case when n<=8 then 52 when n<=18 then 65 when n<=22 then 74 else 85 end,case when n<=8 then 'S' when n<=18 then 'M' else 'L' end,'Primera vez','') from generate_series(1,26) n;
select public.approve_proposal(:'p2');
select set_config('app.uid','00000000-0000-0000-0000-000000000001',false);
select public.execute_command('20000000-0000-0000-0000-000000000001','register_deposit',jsonb_build_object('p_proposal_id',:'p2','p_method','Transferencia'),'Registrar seña',:'p2') #>> '{}' as o \gset
select set_config('t.order',:'o',false);
do $$ declare oid uuid:=current_setting('t.order')::uuid; begin
 if not exists(select 1 from public.work_orders where id=oid and status='confirmada' and total=1144000 and deposit_amount=457600) then raise exception 'No confirmó el colegio'; end if;
 if (select count(*) from public.equipment_reservations where order_id=oid)<>52 then raise exception 'Equipo incompleto'; end if;
 if (select count(*) from public.crew_assignments where order_id=oid and role='profe')<>5 then raise exception 'Faltan profes'; end if;
 if (select count(*) from public.crew_assignments where order_id=oid and role='guardavida')<>2 then raise exception 'Faltan guardavidas'; end if;
 if exists(select 1 from public.crew_assignments a join public.crew_members c on c.id=a.crew_member_id where a.order_id=oid and c.profile_id is null) then raise exception 'Falta acceso de profe'; end if;
 if exists(select 1 from public.crew_assignments a join public.crew_assignments b on a.crew_member_id=b.crew_member_id and a.date=b.date and a.shift=b.shift where a.order_id=oid and b.order_id<>oid) then raise exception 'Duplicó profe'; end if;
end $$;
select public.send_budget(:'pe'); select public.send_budget(:'pg');
select public.add_order_member(null,:'pe','Integrante Empresa '||n,25,case when n<=7 then 60 else 85 end,case when n<=7 then 'M' else 'L' end,'Primera vez','') from generate_series(1,14)n;
select public.add_order_member(null,:'pg','Integrante Egresados '||n,18,case when n<=6 then 60 else 85 end,case when n<=6 then 'M' else 'L' end,'Primera vez','') from generate_series(1,12)n;
select public.approve_proposal(:'pe'); select public.approve_proposal(:'pg');
select public.register_deposit(:'pe','Transferencia') as oe \gset
select public.register_deposit(:'pg','Transferencia') as og \gset
select set_config('t.company',:'oe',false);select set_config('t.graduates',:'og',false);
do $$ begin
 if not exists(select 1 from public.work_orders where id=current_setting('t.company')::uuid and status='confirmada' and participants=14) then raise exception 'Empresa no confirmó'; end if;
 if not exists(select 1 from public.work_orders where id=current_setting('t.graduates')::uuid and status='confirmada' and participants=12 and extract(dow from date)=6) then raise exception 'Egresados sin cupo real sábado'; end if;
end $$;
select public.set_sea_report(current_setting('t.day')::date,'Mañana','no_apto','Viento fuerte');
select set_config('app.uid','00000000-0000-0000-0000-000000000002',false);
select public.propose_change(:'o','mover_turno','Elegimos otra fecha',null,null,current_setting('t.alternative')::date,'Mañana') as ch \gset
select set_config('app.uid','00000000-0000-0000-0000-000000000001',false);
select public.review_change(:'ch',true,'',1);
do $$ begin
 if not exists(select 1 from public.work_orders where id=current_setting('t.order')::uuid and status='reprogramada' and reschedule_count=1) then raise exception 'No reprogramó'; end if;
 if (select sum(amount) from public.movements where order_id=current_setting('t.order')::uuid and type='cobro')<>457600 then raise exception 'Perdió seña'; end if;
end $$;
-- Se desplaza solamente el reloj de la jornada sintética para poder comprobar el cierre hoy.
reset role;
update public.work_orders set date=current_date-1 where id=:'o';
update public.equipment_reservations set date=current_date-1 where order_id=:'o';
update public.crew_assignments set date=current_date-1 where order_id=:'o';
set role authenticated;
-- Cada miembro guarda su propio registro y no puede guardar el de otro: sin asistencia de coordinación.
do $$ declare row record; rows jsonb; others uuid; begin
 select jsonb_agg(jsonb_build_object('id',a.id,'profile',c.profile_id)) into rows from public.crew_assignments a join public.crew_members c on c.id=a.crew_member_id where a.order_id=current_setting('t.order')::uuid;
 for row in select * from jsonb_to_recordset(rows) as x(id uuid,profile uuid) loop
  perform set_config('app.uid',row.profile::text,false);
  select (x->>'id')::uuid into others from jsonb_array_elements(rows)x where (x->>'id')::uuid<>row.id limit 1;
  begin perform public.save_crew_hours(others,9); raise exception 'Escribió horas ajenas'; exception when others then if sqlerrm not like '%propias horas%' then raise; end if; end;
  perform public.execute_command(gen_random_uuid(),'save_crew_hours',jsonb_build_object('p_assignment_id',row.id,'p_hours',2),'Cargar horas',row.id);
  perform public.set_attendance(id,true) from public.order_members where order_id=current_setting('t.order')::uuid;
 end loop;
end $$;
select set_config('app.uid','00000000-0000-0000-0000-000000000006',false);
select public.report_damage((select r.item_id from public.equipment_reservations r join public.inventory_items i on i.id=r.item_id where r.order_id=:'o' and i.category='Traje' limit 1),:'o','Costura rota',15000);
select public.confirm_return(:'o');
select set_config('app.uid','00000000-0000-0000-0000-000000000001',false);
select public.close_order(:'o');
do $$ begin
 if not exists(select 1 from public.work_orders where id=current_setting('t.order')::uuid and status='cerrada') then raise exception 'No cerró'; end if;
 if not exists(select 1 from public.movements where order_id=current_setting('t.order')::uuid and type='costo_cuadrilla' and amount=260000) then raise exception 'Costo cuadrilla incorrecto'; end if;
 if not exists(select 1 from public.movements where order_id=current_setting('t.order')::uuid and type='desgaste' and amount=65000) then raise exception 'Desgaste incorrecto'; end if;
 if (select count(*) from public.inventory_items where status='secando')<>14 then raise exception 'Confundió secado con daño'; end if;
end $$;
select public.issue_settlement(crew_member_id,to_char(current_date-1,'YYYY-MM')||'-'||case when extract(day from current_date-1)<=15 then '1' else '2' end) from public.crew_assignments where order_id=:'o';
do $$ begin
 if (select count(*) from public.settlements)<>7 then raise exception 'Faltan liquidaciones'; end if;
 if (select sum(total) from public.settlements)<>260000 then raise exception 'Liquidación no concilia con cuadrilla'; end if;
end $$;
select 'CASO INTEGRAL POSTGRESQL OK · 3 solicitudes, 5 profes y 2 guardavidas con acceso propio, secado, reprogramación, cierre y liquidación';
