\pset tuples_only on
\pset format unaligned

/* ── PUESTA A PUNTO DE ENERO ──
   Mide sql/enero.sql: que entren los saludos de voz, que las miniaturas
   del rollo solo entren al lado de una foto reservada, y los filtros. */

create or replace function verificar(titulo text, condicion boolean, detalle text default '')
returns text language sql as
$$ select case when coalesce(condicion,false) then '  ✓ ' else '  ✗ ' end || titulo
   || case when condicion or detalle='' then '' else '   ['||detalle||']' end $$;

create or replace function intento(clave text, sql text) returns text
language plpgsql as $$
begin
  perform set_config('request.headers',
    case when clave is null then '{}' else json_build_object('x-clave',clave)::text end, false);
  begin
    execute sql;
    return 'ok';
  exception when others then
    return 'error: '||substr(sqlerrm,1,80);
  end;
end $$;

set role postgres;
delete from ce_disparos; delete from ce_rollos; delete from ce_items;
delete from ce_eventos where codigo like 'QUI-ENE%';
select set_config('request.headers','{"x-clave":"clave-ene"}',false);
insert into ce_eventos(codigo,nombre,fecha,camara,cupo_fotos,cupo_invitados,creado)
  values ('QUI-ENE01','Fiesta de enero','2027-01-02',true,3,10,(extract(epoch from now())*1000)::bigint);

\echo '── el muro ──'
select verificar('entra un saludo de voz como lo manda la app (audio)',
  intento(null,'insert into ce_items(id,codigo,kind,url,autor,estado) values (''v1'',''QUI-ENE01'',''audio'',''u'',''Ana'',''aprobado'')')='ok');
select verificar('y como lo manda la app de antes (voz), guardado igual',
  intento(null,'insert into ce_items(id,codigo,kind,url,autor,estado) values (''v2'',''QUI-ENE01'',''voz'',''u'',''Ana'',''aprobado'')')='ok');
select verificar('guardado con el mismo nombre',
  (select count(*) from ce_items where codigo='QUI-ENE01' and kind='audio')=2);
select verificar('un tipo inventado sigue sin entrar',
  intento(null,'insert into ce_items(id,codigo,kind,url,autor,estado) values (''v3'',''QUI-ENE01'',''html'',''u'',''Ana'',''aprobado'')') like '%Tipo de recuerdo%');
select verificar('el índice del muro existe', to_regclass('public.ce_items_codigo_ts') is not null);

\echo '── el rollo ──'
select intento(null,'select ce_mi_rollo(''QUI-ENE01'',''token-ene-01'',''Ana'')') = 'ok';
select verificar('un filtro nuevo se anota sin segundo pedido',
  intento(null,'select ce_tomar_foto(''QUI-ENE01'',''token-ene-01'',''verano'',''QUI-ENE01/token-ene-01/f1.jpg'')')='ok');
select verificar('un filtro inventado no',
  intento(null,'select ce_tomar_foto(''QUI-ENE01'',''token-ene-01'',''x'',''QUI-ENE01/token-ene-01/f9.jpg'')') like '%Filtro%');
select verificar('la foto y su miniatura tienen lugar',
  ce_ruta_reservada('QUI-ENE01/token-ene-01/f1.jpg') and ce_ruta_reservada('QUI-ENE01/token-ene-01/f1-min.jpg'));
select verificar('la miniatura de una foto que no existe, no',
  not ce_ruta_reservada('QUI-ENE01/token-ene-01/f2-min.jpg') and not ce_ruta_reservada('-min.jpg'));
select verificar('repetir la misma foto no gasta otra del cupo',
  intento(null,'select ce_tomar_foto(''QUI-ENE01'',''token-ene-01'',''bn'',''QUI-ENE01/token-ene-01/f1.jpg'')') like '%duplicate%'
  and (select disparos from ce_rollos where token='token-ene-01')=1);
select verificar('no se puede reservar una foto con nombre de miniatura',
  intento(null,'select ce_tomar_foto(''QUI-ENE01'',''token-ene-01'',''bn'',''QUI-ENE01/token-ene-01/f1-min.jpg'')') like '%inválido%');
select intento(null,'select ce_tomar_foto(''QUI-ENE01'',''token-ene-01'',''bn'',''QUI-ENE01/token-ene-01/f2.jpg'')'),
       intento(null,'select ce_tomar_foto(''QUI-ENE01'',''token-ene-01'',''bn'',''QUI-ENE01/token-ene-01/f3.jpg'')');
select verificar('y el cupo sigue cortando',
  intento(null,'select ce_tomar_foto(''QUI-ENE01'',''token-ene-01'',''bn'',''QUI-ENE01/token-ene-01/f4.jpg'')') like '%todas tus fotos%');
