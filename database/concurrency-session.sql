\set ON_ERROR_STOP 1
\set QUIET 1
set role authenticated;
select set_config('app.uid','00000000-0000-0000-0000-000000000001',false);
select pg_sleep(0.25);
select public.execute_command(
  :'command_id',
  'register_deposit',
  jsonb_build_object('p_proposal_id',(select id from public.proposals where notes=:'proposal_note'),'p_method','Transferencia'),
  'Confirmación concurrente',
  (select id from public.proposals where notes=:'proposal_note')
);
