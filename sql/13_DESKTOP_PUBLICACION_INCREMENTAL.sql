-- Gestión de Guías Desktop 1.1. Instalar en el proyecto actual DESPUÉS de revisar y respaldar.
-- Basado en el cuerpo de public.v16_call(text,jsonb) entregado por el administrador.
-- No reemplaza v16_call ni toca Facturación, Penalidades, usuarios ni historiales.
-- La instalación crea funciones y un registro pequeño de confirmaciones; no publica registros.
begin;
-- Abort installation early if the installed schema differs from the supplied contract.
do $$
begin
 if to_regprocedure('public.v16_call(text,jsonb)') is null
    or to_regprocedure('public.v16_gestion_v2_comentarios(text,jsonb)') is null
    or to_regprocedure('v16_private.upload_rows(uuid)') is null
    or to_regprocedure('v16_private.profile()') is null
    or to_regclass('v16_private.gestion_comentario_clasificaciones') is null then
   raise exception 'Faltan funciones o tablas de la Gestión V2 actual. No se instaló la actualización.';
 end if;
 perform guia,doc,pdv,region,area from v16_private.records limit 0;
 perform pdv,region,area,encargado,aliases,despachos from v16_private.catalog limit 0;
 perform nombre,filas,meta from v16_private.sources limit 0;
 perform guia_clave,pdv_clave,subcampo1,subcampo2 from v16_private.gestion_comentario_clasificaciones limit 0;
end;
$$;
create table if not exists v16_private.desktop11_publicaciones(
  solicitud uuid primary key,
  actor uuid not null,
  base bigint not null,
  revision bigint not null,
  fecha timestamptz not null default now(),
  conteos jsonb not null
);
alter table v16_private.desktop11_publicaciones enable row level security;
revoke all on table v16_private.desktop11_publicaciones from public,anon,authenticated;

create or replace function v16_private.desktop11_admin()
returns void language plpgsql security invoker set search_path to '' as $$
begin
  if auth.uid() is null or not exists(
    select 1 from v16_private.profiles p where p.user_id=auth.uid() and p.activo is true and p.rol='ADMINISTRADOR'
  ) then raise exception 'Solo un administrador activo puede publicar escritorio.' using errcode='42501'; end if;
end;
$$;
revoke all on function v16_private.desktop11_admin() from public,anon,authenticated;

-- Lectura paginada de documentos operativos exactos, sin unir management.
-- El bloqueo compartido garantiza una sola revisión durante cada página.
create or replace function public.v16_desktop11_snapshot(p_base bigint,p_despues text default '',p_limite integer default 1000)
returns jsonb language plpgsql security definer set search_path to '' set statement_timeout to '60s' as $$
declare v_revision bigint; v_rows jsonb;
begin
  perform v16_private.desktop11_admin();
  if p_limite is null or p_limite not between 1 and 1000 or length(coalesce(p_despues,''))>200 then raise exception 'Paginación inválida';end if;
  select m.revision into v_revision from v16_private.meta m where m.id for share;
  if v_revision is distinct from p_base then raise exception 'Cambió la revisión base. Actualiza las fuentes.' using errcode='40001';end if;
  select coalesce(jsonb_agg(z.doc order by z.guia),'[]'::jsonb) into v_rows
  from (select r.guia,r.doc from v16_private.records r where r.guia>coalesce(p_despues,'') order by r.guia limit p_limite) z;
  return jsonb_build_object('revision',v_revision,'rows',v_rows);
end;
$$;
revoke all on function public.v16_desktop11_snapshot(bigint,text,integer) from public,anon,authenticated;
grant execute on function public.v16_desktop11_snapshot(bigint,text,integer) to authenticated;

-- Lotes creados por iniciar/bloque existentes; se verifican propietario, tipo, revisión y solicitud.
create or replace function v16_private.desktop11_lote(p_id uuid,p_kind text,p_base bigint,p_request uuid)
returns jsonb language plpgsql security invoker set search_path to '' as $$
declare v_u v16_private.uploads; v_rows jsonb;
begin
  select * into v_u from v16_private.uploads u where u.id=p_id and u.owner=auth.uid() and u.kind=p_kind and u.base=p_base
    and u.extra->>'protocol'='desktop11' and u.extra->>'request'=p_request::text for update;
  if not found then raise exception 'Lote incremental incorrecto o no autorizado';end if;
  if v_u.expected is null or v_u.expected not between 1 and 200001 then raise exception 'Tamaño de lote inválido';end if;
  v_rows:=v16_private.upload_rows(v_u.id);
  if jsonb_typeof(v_rows) is distinct from 'array' or jsonb_array_length(v_rows)<>v_u.expected then raise exception 'Lote incremental incompleto';end if;
  return v_rows;
end;
$$;
revoke all on function v16_private.desktop11_lote(uuid,text,bigint,uuid) from public,anon,authenticated;

create or replace function public.v16_desktop11_publicar(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path to '' set statement_timeout to '120s' as $$
declare p v16_private.profiles; v_m v16_private.meta; v_prev v16_private.desktop11_publicaciones;
  v_request uuid; v_base bigint; v_rec_id uuid; v_cat_id uuid; v_ids uuid[]; v_id uuid;
  v_rec jsonb:='[]'; v_cat jsonb:='[]'; v_parts jsonb; v_old jsonb; v_new jsonb; v_extra jsonb;
  v_name text; v_seen text[]:='{}'; v_total integer; v_source_count integer:=0;
  v_rec_up integer:=0;v_rec_del integer:=0;v_cat_up integer:=0;v_cat_del integer:=0;v_counts jsonb;v_expected_rec integer;v_expected_cat integer;
begin
  perform v16_private.desktop11_admin();p:=v16_private.profile();
  if p_payload->>'protocol' is distinct from 'desktop11' then raise exception 'Protocolo inválido';end if;
  v_request:=(p_payload->>'request')::uuid;v_base:=(p_payload->>'base')::bigint;
  if v_request is null or v_base is null or v_base<0 or jsonb_typeof(p_payload->'fuentes') is distinct from 'array' then raise exception 'Publicación inválida';end if;
  if jsonb_array_length(p_payload->'fuentes')>5 then raise exception 'Demasiadas fuentes';end if;
  v_expected_rec:=(p_payload->>'expected_records')::integer;v_expected_cat:=(p_payload->>'expected_catalog')::integer;
  if v_expected_rec is null or v_expected_rec not between 0 and 200001 or v_expected_cat is null or v_expected_cat not between 0 and 200001 then raise exception 'Totales esperados inválidos';end if;

  -- El mismo cerrojo utilizado por v16_call('publicar'). La revisión se comprueba dentro de la transacción.
  select * into v_m from v16_private.meta m where m.id for update;
  select * into v_prev from v16_private.desktop11_publicaciones l where l.solicitud=v_request;
  if found then
    if v_prev.actor<>auth.uid() or v_prev.base<>v_base then raise exception 'Solicitud ya utilizada' using errcode='42501';end if;
    return jsonb_build_object('ok',true,'revision',v_prev.revision,'conteos',v_prev.conteos,'ya_publicada',true);
  end if;
  if v_m.revision is distinct from v_base then raise exception 'Otro administrador actualizó las fuentes. No se publicó el borrador.' using errcode='40001';end if;

  v_rec_id:=nullif(p_payload->>'registros','')::uuid;v_cat_id:=nullif(p_payload->>'catalogo','')::uuid;
  select coalesce(array_agg(value::uuid),'{}'::uuid[]) into v_ids from jsonb_array_elements_text(p_payload->'fuentes');
  if v_rec_id is not null then v_ids:=array_append(v_ids,v_rec_id);v_rec:=v16_private.desktop11_lote(v_rec_id,'registros',v_base,v_request);end if;
  if v_cat_id is not null then v_ids:=array_append(v_ids,v_cat_id);v_cat:=v16_private.desktop11_lote(v_cat_id,'catalogo',v_base,v_request);end if;
  if cardinality(v_ids)=0 or exists(select 1 from unnest(v_ids) a(id) group by a.id having count(*)>1) then raise exception 'Lotes vacíos o repetidos';end if;

  -- Validación de todas las operaciones. No se confía en comentarios ni autorizaciones enviados por cliente.
  if exists(select 1 from jsonb_array_elements(v_rec) a(x) where
    coalesce(a.x->>'op','') not in ('upsert','delete') or length(coalesce(a.x->>'guia','')) not between 1 and 200
    or upper(btrim(a.x->>'guia'))<>a.x->>'guia'
    or (a.x->>'op'='upsert' and (
      jsonb_typeof(a.x->'doc') is distinct from 'object' or upper(btrim(coalesce(a.x->'doc'->>'guia','')))<>a.x->>'guia'
      or coalesce(a.x->'doc'->>'pdv','')='' or jsonb_typeof(a.x->'doc'->'casosResumen') is distinct from 'array')))
    or exists(select 1 from jsonb_array_elements(v_rec) a(x) group by a.x->>'guia' having count(*)>1)
  then raise exception 'Delta de registros inválido';end if;
  if exists(select 1 from jsonb_array_elements(v_cat) a(x) where
    coalesce(a.x->>'op','') not in ('upsert','delete') or length(coalesce(a.x->>'pdv','')) not between 1 and 200
    or (a.x->>'op'='upsert' and (jsonb_typeof(a.x->'doc') is distinct from 'object' or a.x->'doc'->>'pdv' is distinct from a.x->>'pdv'
      or jsonb_typeof(coalesce(a.x->'doc'->'aliases','[]'::jsonb)) is distinct from 'array')))
    or exists(select 1 from jsonb_array_elements(v_cat) a(x) group by a.x->>'pdv' having count(*)>1)
  then raise exception 'Delta de catálogo inválido';end if;

  -- Retirar SOLO registros operativos ausentes del nuevo conjunto. Management histórico queda intacto.
  delete from v16_private.records r using jsonb_array_elements(v_rec) a(x) where a.x->>'op'='delete' and r.guia=a.x->>'guia';
  get diagnostics v_rec_del=row_count;
  insert into v16_private.records(guia,doc,pdv,region,area)
  select a.x->>'guia', ((a.x->'doc') - ARRAY['comentario','observacionPDV','estado','cerro','fecha','fechaPDV','comentarioVisiblePDV']::text[])
    ||jsonb_build_object('guia',a.x->>'guia'),a.x->'doc'->>'pdv',coalesce(a.x->'doc'->>'region',''),coalesce(a.x->'doc'->>'area','')
  from jsonb_array_elements(v_rec) a(x) where a.x->>'op'='upsert'
  on conflict(guia) do update set doc=excluded.doc,pdv=excluded.pdv,region=excluded.region,area=excluded.area
    where (records.doc,records.pdv,records.region,records.area) is distinct from (excluded.doc,excluded.pdv,excluded.region,excluded.area);
  get diagnostics v_rec_up=row_count;
  insert into v16_private.management(guia,doc)
  select a.x->>'guia',jsonb_build_object('comentario',coalesce(a.x->'doc'->>'comentario',''),'observacionPDV',coalesce(a.x->'doc'->>'observacionPDV',''),
    'estado',coalesce(nullif(a.x->'doc'->>'estado',''),'PENDIENTE'),'cerro',coalesce(a.x->'doc'->>'cerro',''),'fecha',coalesce(a.x->'doc'->>'fecha',''),
    'fechaPDV',coalesce(a.x->'doc'->>'fechaPDV',''),'comentarioVisiblePDV',coalesce((a.x->'doc'->>'comentarioVisiblePDV')::boolean,false))
  from jsonb_array_elements(v_rec) a(x) where a.x->>'op'='upsert' on conflict(guia) do nothing;

  delete from v16_private.catalog c using jsonb_array_elements(v_cat) a(x) where a.x->>'op'='delete' and c.pdv=a.x->>'pdv';
  get diagnostics v_cat_del=row_count;
  insert into v16_private.catalog(pdv,region,area,encargado,aliases,despachos)
  select a.x->>'pdv',coalesce(a.x->'doc'->>'region',''),coalesce(a.x->'doc'->>'area',''),coalesce(a.x->'doc'->>'encargado',''),
    array(select jsonb_array_elements_text(coalesce(a.x->'doc'->'aliases','[]'::jsonb))),coalesce((a.x->'doc'->>'despachos')::numeric,0)
  from jsonb_array_elements(v_cat) a(x) where a.x->>'op'='upsert'
  on conflict(pdv) do update set region=excluded.region,area=excluded.area,encargado=excluded.encargado,aliases=excluded.aliases,despachos=excluded.despachos
    where (catalog.region,catalog.area,catalog.encargado,catalog.aliases,catalog.despachos) is distinct from (excluded.region,excluded.area,excluded.encargado,excluded.aliases,excluded.despachos);
  get diagnostics v_cat_up=row_count;

  if (select count(*) from v16_private.records)<>v_expected_rec or (select count(*) from v16_private.catalog)<>v_expected_cat then raise exception 'Totales finales no coinciden con el plan local';end if;

  -- Para cada fuente se envían nuevas filas literales y referencias a tramos de la matriz anterior.
  -- Se recompone exactamente el orden original del nuevo conjunto, sin duplicar matrices persistentes.
  for v_id in select value::uuid from jsonb_array_elements_text(p_payload->'fuentes') loop
    v_parts:=v16_private.desktop11_lote(v_id,'fuente',v_base,v_request);
    select u.extra into v_extra from v16_private.uploads u where u.id=v_id;
    v_name:=v_extra->>'nombre';
    if v_name is null or v_name not in ('PDV LISTA','EXPORTACION GUIAS','DESPACHOS AYER','TRACK BREAK','COLA LARGA') or v_name=any(v_seen) then raise exception 'Fuente inválida o repetida';end if;
    v_seen:=array_append(v_seen,v_name);v_total:=(v_extra->>'total')::integer;
    if v_total is null or v_total not between 1 and 200001 or jsonb_typeof(v_extra->'meta') is distinct from 'object' then raise exception 'Metadatos de fuente inválidos';end if;
    select s.filas into v_old from v16_private.sources s where s.nombre=v_name;
    v_old:=coalesce(v_old,'[]'::jsonb);
    if jsonb_typeof(v_old) is distinct from 'array' then raise exception 'Matriz base inválida';end if;
    if exists(select 1 from jsonb_array_elements(v_parts) a(x) where
       jsonb_typeof(a.x) is distinct from 'object'
       or not coalesce(((a.x ? 'v' and not (a.x ? 'r') and not (a.x ? 'n') and jsonb_typeof(a.x->'v')='array')
        or (not (a.x ? 'v') and jsonb_typeof(a.x->'r')='number' and jsonb_typeof(a.x->'n')='number'
          and a.x->>'r' ~ '^[0-9]{1,6}$' and a.x->>'n' ~ '^[0-9]{1,6}$')),false))
    then raise exception 'Referencia de fuente inválida';end if;
    if exists(select 1 from jsonb_array_elements(v_parts) a(x) where a.x ? 'r'
       and ((a.x->>'n')::integer<1 or (a.x->>'r')::integer+(a.x->>'n')::integer>jsonb_array_length(v_old)))
    then raise exception 'Referencia fuera de la fuente base';end if;
    if (select coalesce(sum(case when a.x ? 'r' then (a.x->>'n')::bigint else 1 end),0) from jsonb_array_elements(v_parts) a(x))<>v_total then raise exception 'Número de filas reconstruidas incorrecto';end if;
    select coalesce(jsonb_agg(case when e.part ? 'v' then e.part->'v' else v_old->((e.part->>'r')::integer+k.i) end order by e.ord,k.i),'[]'::jsonb)
    into v_new from jsonb_array_elements(v_parts) with ordinality e(part,ord)
      cross join lateral generate_series(0,case when e.part ? 'r' then (e.part->>'n')::integer-1 else 0 end) k(i);
    if jsonb_array_length(v_new)<>v_total or exists(select 1 from jsonb_array_elements(v_new) a(x) where jsonb_typeof(a.x) is distinct from 'array') then raise exception 'Matriz reconstruida incorrecta';end if;
    insert into v16_private.sources(nombre,filas,meta) values(v_name,v_new,v_extra->'meta')
      on conflict(nombre) do update set filas=excluded.filas,meta=excluded.meta;
    v_source_count:=v_source_count+1;
  end loop;

  v_counts:=jsonb_build_object('registros_actualizados',v_rec_up,'registros_retirados',v_rec_del,'catalogo_actualizado',v_cat_up,'catalogo_retirado',v_cat_del,'fuentes',v_source_count);
  update v16_private.meta set revision=revision+1,fecha=now(),usuario=p.usuario where id;
  insert into v16_private.audit(actor,action,data) values(auth.uid(),'PUBLICAR',jsonb_build_object('revision',v_base+1,'protocolo','desktop11','solicitud',v_request,'conteos',v_counts));
  insert into v16_private.desktop11_publicaciones(solicitud,actor,base,revision,conteos) values(v_request,auth.uid(),v_base,v_base+1,v_counts);
  delete from v16_private.uploads u where u.owner=auth.uid() and u.id=any(v_ids);
  return jsonb_build_object('ok',true,'revision',v_base+1,'conteos',v_counts);
end;
$$;
revoke all on function public.v16_desktop11_publicar(jsonb) from public,anon,authenticated;
grant execute on function public.v16_desktop11_publicar(jsonb) to authenticated;

create or replace function public.v16_desktop11_estado(p_request uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_l v16_private.desktop11_publicaciones;v_revision bigint;
begin
 perform v16_private.desktop11_admin();
 select m.revision into v_revision from v16_private.meta m where m.id;
 select * into v_l from v16_private.desktop11_publicaciones l where l.solicitud=p_request and l.actor=auth.uid();
 if found then return jsonb_build_object('publicada',true,'revision',v_l.revision,'revision_actual',v_revision,'conteos',v_l.conteos);end if;
 return jsonb_build_object('publicada',false,'revision_actual',v_revision);
end;
$$;
revoke all on function public.v16_desktop11_estado(uuid) from public,anon,authenticated;
grant execute on function public.v16_desktop11_estado(uuid) to authenticated;

create or replace function public.v16_desktop11_descartar(p_request uuid)
returns jsonb language plpgsql security definer set search_path to '' set lock_timeout to '5s' as $$
declare v_n integer;
begin
 perform v16_private.desktop11_admin();
 perform 1 from v16_private.meta m where m.id for update;
 if exists(select 1 from v16_private.desktop11_publicaciones l where l.solicitud=p_request) then raise exception 'Solicitud ya publicada; no se descartó nada';end if;
 delete from v16_private.uploads u where u.owner=auth.uid() and u.extra->>'protocol'='desktop11' and u.extra->>'request'=p_request::text;
 get diagnostics v_n=row_count;
 return jsonb_build_object('ok',true,'eliminados',v_n);
end;
$$;
revoke all on function public.v16_desktop11_descartar(uuid) from public,anon,authenticated;
grant execute on function public.v16_desktop11_descartar(uuid) to authenticated;

-- Publicación explícita de revisiones: CAS de gestionar + clasificación atómica.
-- El comentario de Encargado usa su tabla separada y nunca se escribe aquí.
create or replace function public.v16_desktop11_gestionar(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path to '' set statement_timeout to '60s' as $$
declare v_g jsonb;v_lista jsonb;v_result jsonb;v_x jsonb;v_pdv text;v_before1 text;v_before2 text;v_rows jsonb:='[]';
begin
 perform v16_private.desktop11_admin();
 v_g:=p_payload->'gestion';v_lista:=coalesce(p_payload->'clasificaciones','[]'::jsonb);
 if jsonb_typeof(v_g->'seleccion') is distinct from 'array' or jsonb_array_length(v_g->'seleccion') not between 1 and 100
   or jsonb_typeof(v_lista) is distinct from 'array' or jsonb_array_length(v_lista)>100 then raise exception 'Revisiones inválidas';end if;
 perform 1 from v16_private.meta m where m.id for share;
 if jsonb_array_length(v_lista)>0 then
   -- Bloquea escrituras concurrentes del portal antiguo a clasificaciones durante verificación+cambio.
   lock table v16_private.gestion_comentario_clasificaciones in share row exclusive mode;
   if exists(select 1 from jsonb_array_elements(v_lista) a(x) group by upper(btrim(a.x->>'guia')) having count(*)>1)
   then raise exception 'Clasificación repetida';end if;
   for v_x in select value from jsonb_array_elements(v_lista) loop
     if not exists(select 1 from jsonb_array_elements(v_g->'seleccion') a(x) where upper(btrim(a.x->>'guia'))=upper(btrim(v_x->>'guia'))) then raise exception 'Clasificación fuera de selección';end if;
     select r.pdv into v_pdv from v16_private.records r where r.guia=upper(btrim(v_x->>'guia'));
     if not found or v_pdv is distinct from v_x->>'pdv' then raise exception 'Cambió la asignación de la guía';end if;
     select c.subcampo1,c.subcampo2 into v_before1,v_before2 from v16_private.gestion_comentario_clasificaciones c
       where c.guia_clave=upper(btrim(v_x->>'guia')) and c.pdv_clave=upper(btrim(v_pdv));
     if coalesce(v_before1,'') is distinct from coalesce(v_x->>'base1','') or coalesce(v_before2,'') is distinct from coalesce(v_x->>'base2','') then raise exception 'Otra persona modificó la clasificación. No se guardó la revisión.' using errcode='40001';end if;
     v_rows:=v_rows||jsonb_build_array(jsonb_build_object('guia',upper(btrim(v_x->>'guia')),'pdv',v_pdv,
       'area',(select r.area from v16_private.records r where r.guia=upper(btrim(v_x->>'guia'))),
       'region',(select r.region from v16_private.records r where r.guia=upper(btrim(v_x->>'guia'))),
       'subcampo1',coalesce(v_x->>'subcampo1',''),'subcampo2',coalesce(v_x->>'subcampo2','')));
   end loop;
 end if;
 v_result:=public.v16_call('gestionar',v_g);
 if jsonb_array_length(v_rows)>0 then
   perform public.v16_gestion_v2_comentarios('guardar_clasificaciones',jsonb_build_object('registros',v_rows));
 end if;
 return v_result;
end;
$$;
revoke all on function public.v16_desktop11_gestionar(jsonb) from public,anon,authenticated;
grant execute on function public.v16_desktop11_gestionar(jsonb) to authenticated;
commit;
