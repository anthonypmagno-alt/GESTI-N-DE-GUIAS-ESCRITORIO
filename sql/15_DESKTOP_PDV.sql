-- Ejecutar una vez en el proyecto de Gestión. Conserva la API de escritorio anterior.
begin;
do $$
begin
 if to_regprocedure('public.v16_desktop11_publicar(jsonb)') is null
 or to_regprocedure('public.v16_desktop11_estado(uuid)') is null then
  raise exception 'Falta instalar 13_DESKTOP_PUBLICACION_INCREMENTAL.sql';
 end if;
 if to_regprocedure('public.pdv_gestion_43(text,jsonb)') is null
 or to_regclass('v16_private.firmas_aviso') is null then
  raise exception 'Falta instalar 01_ATENCIONES_PDV.sql del portal web';
 end if;
end $$;

create or replace function public.v16_desktop13_estado(p_request uuid)
returns jsonb language sql security definer set search_path to '' as $$
 select public.v16_desktop11_estado(p_request);
$$;
revoke all on function public.v16_desktop13_estado(uuid) from public,anon,authenticated;
grant execute on function public.v16_desktop13_estado(uuid) to authenticated;

create or replace function public.v16_desktop13_publicar(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path to '' set statement_timeout to '120s' as $$
declare
 resultado jsonb;
 identificador text := p_payload->>'request';
 lista jsonb;
begin
 perform v16_private.desktop11_admin();
 -- El bloqueo de la revisión y la confirmación permanecen en esta misma transacción.
 resultado:=public.v16_desktop11_publicar(p_payload);
 if resultado->>'ok' is distinct from 'true' then raise exception 'No se confirmó el lote';end if;
 if resultado->>'ya_publicada'='true' then return resultado;end if;
 if p_payload->>'firmasPreparadas'='true' then
   select f.firmas into lista from v16_private.firmas_aviso f
     where f.lote=identificador and not f.vigente for update;
   if not found then raise exception 'Falta la lista de firmas. Descarta la transferencia pendiente y vuelve a publicar el borrador.';end if;
   delete from v16_private.firmas_aviso where vigente;
   update v16_private.firmas_aviso set vigente=true where lote=identificador;
   update v16_private.avisos_pdv a set estado='FIRMADA',resuelta=now()
      where a.estado='PENDIENTE' and a.guia in (select jsonb_array_elements_text(lista));
 end if;
 return resultado;
end;
$$;
revoke all on function public.v16_desktop13_publicar(jsonb) from public,anon,authenticated;
grant execute on function public.v16_desktop13_publicar(jsonb) to authenticated;

create or replace function public.v16_desktop13_gestionar(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path to '' set statement_timeout to '60s' as $$
declare v_g jsonb;v_lista jsonb;v_result jsonb;v_x jsonb;v_pdv text;v_before1 text;v_before2 text;v_rows jsonb:='[]';
begin
 perform v16_private.desktop11_admin();
 v_g:=p_payload->'gestion';v_lista:=coalesce(p_payload->'clasificaciones','[]'::jsonb);
 if jsonb_typeof(v_g->'seleccion') is distinct from 'array' or jsonb_array_length(v_g->'seleccion') not between 1 and 100
   or jsonb_typeof(v_lista) is distinct from 'array' or jsonb_array_length(v_lista)>100 then raise exception 'Revisiones inválidas';end if;
 perform 1 from v16_private.meta m where m.id and m.revision=(p_payload->>'base')::bigint for share;
 if not found then raise exception 'Cambió la publicación durante el envío. Actualiza la tabla.' using errcode='40001';end if;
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
 v_result:=public.pdv_gestion_43('gestionar',jsonb_build_object('revision',v_g,'tarjetas',p_payload->'tarjetas'));
 if jsonb_array_length(v_rows)>0 then
   perform public.v16_gestion_v2_comentarios('guardar_clasificaciones',jsonb_build_object('registros',v_rows));
 end if;
 return v_result;
end;
$$;
revoke all on function public.v16_desktop13_gestionar(jsonb) from public,anon,authenticated;
grant execute on function public.v16_desktop13_gestionar(jsonb) to authenticated;
commit;
