-- SOLO LECTURA. Ejecutar después de instalar 13_DESKTOP_PUBLICACION_INCREMENTAL.sql.
-- No invocar funciones de publicación desde SQL Editor: requieren JWT de un administrador activo.
select p.oid::regprocedure as funcion, p.prosecdef as security_definer,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as autenticado,
  has_function_privilege('anon',p.oid,'EXECUTE') as anonimo
from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('v16_desktop11_snapshot','v16_desktop11_publicar','v16_desktop11_estado','v16_desktop11_descartar','v16_desktop11_gestionar')
order by p.oid::regprocedure::text;
-- Esperado: 5 filas, security_definer=true, autenticado=true, anonimo=false.
