-- Gestión V2, escritorio 1.3.0. Ejecutar en SQL Editor del proyecto de Gestión.
-- Corrige solo la expresión JSONB de la función instalada. No ejecuta la publicación.
begin;
set local lock_timeout = '5s';
do $parche$
declare
  destino regprocedure := to_regprocedure('public.v16_desktop11_publicar(jsonb)');
  anterior constant text := $a$a.x->'doc'-'comentario'-'observacionPDV'-'estado'-'cerro'-'fecha'-'fechaPDV'-'comentarioVisiblePDV'$a$;
  nueva constant text := $b$(a.x->'doc') - ARRAY['comentario','observacionPDV','estado','cerro','fecha','fechaPDV','comentarioVisiblePDV']::text[]$b$;
  def text;
  prueba jsonb;
begin
  if destino is null then
    raise exception 'Falta la función de publicación de escritorio. Verifica el proyecto seleccionado.';
  end if;
  def := pg_get_functiondef(destino);
  if strpos(def, anterior)>0 then
    if strpos(def,nueva)>0 or array_length(string_to_array(def,anterior),1)<>2 then
      raise exception 'La función no coincide con la versión prevista. Se cancela sin cambios.';
    end if;
    execute replace(def, anterior, nueva);
  elsif strpos(def,nueva)=0 then
    raise exception 'La función instalada tiene otra definición. Se cancela sin cambios.';
  end if;
  -- Se prueba la expresión exacta con datos ficticios, sin consultar las guías.
  execute 'select (' || nueva || ') from (values ($1::jsonb)) as a(x)'
    into prueba using '{"doc":{"guia":"PRUEBA","pdv":"DEMO","comentario":"x","observacionPDV":"x","estado":"x","cerro":"x","fecha":"x","fechaPDV":"x","comentarioVisiblePDV":true}}'::jsonb;
  if prueba is distinct from '{"guia":"PRUEBA","pdv":"DEMO"}'::jsonb
     or strpos(pg_get_functiondef(destino),nueva)=0 then
    raise exception 'No se pudo validar el cambio. Se revierte el parche.';
  end if;
end;
$parche$;
commit;
select 'OK · Expresión JSONB corregida y verificada' as resultado;
