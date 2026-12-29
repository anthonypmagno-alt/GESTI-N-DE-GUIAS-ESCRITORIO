-- Solo consulta los permisos de las tres funciones nuevas.
select p.oid::regprocedure as funcion,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as autenticado,
  has_function_privilege('anon',p.oid,'EXECUTE') as anonimo
from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('v16_desktop13_estado','v16_desktop13_publicar','v16_desktop13_gestionar')
order by 1;
