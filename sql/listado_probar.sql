\pset tuples_only on
\pset format unaligned

/* ── LA LISTA DEL DEPÓSITO (listado.sql) ──
   Se mide como el que importa: el teléfono (anon). Tiene que poder
   ESCRIBIR donde ya podía escribir en el álbum, y NADA más: ni leer
   (una foto del rollo es secreta hasta el revelado), ni pisar, ni borrar.
   Un UPDATE o DELETE bloqueado por RLS no da error, no toca nada: por
   eso también se mira el estado después. */

create or replace function como(clave text, sql text) returns text
language plpgsql as $$
begin
  perform set_config('request.headers',
    case when clave is null then '{}' else json_build_object('x-clave',clave)::text end, true);
  execute 'set local role anon';
  begin execute sql; execute 'set local role postgres'; return 'ok';
  exception when others then execute 'set local role postgres'; return 'error: '||substr(sqlerrm,1,70); end;
end $$;
create or replace function pido(clave text, sql text) returns text
language plpgsql as $$
declare r text;
begin
  perform set_config('request.headers',
    case when clave is null then '{}' else json_build_object('x-clave',clave)::text end, true);
  execute 'set local role anon';
  begin execute sql into r; execute 'set local role postgres'; return coalesce(r,'(nulo)');
  exception when others then execute 'set local role postgres'; return 'error: '||substr(sqlerrm,1,70); end;
end $$;
create or replace function verificar(titulo text, condicion boolean, detalle text default '')
returns text language sql as
$$ select case when condicion then '  ✓ ' else '  ✗ ' end || titulo
   || case when condicion or detalle='' then '' else '   ['||detalle||']' end $$;

set role postgres;
delete from ce_disparos; delete from ce_rollos; delete from ce_items;
delete from ce_eventos; delete from ce_claves; delete from storage.objects;
select como('clave-lis','insert into ce_eventos(codigo,nombre) values (''QUI-LIS01'',''En pie'')');
select verificar('un invitado sigue subiendo su foto',
  como(null,'insert into storage.objects(bucket_id,name) values (''ce-medios'',''QUI-LIS01/a.jpg'')')='ok');
insert into storage.objects(bucket_id,name) values ('ce-medios','QUI-LIS99/b.jpg');
select verificar('nadie puede listar los archivos de una fiesta en pie',
  pido(null,'select count(*) from storage.objects where bucket_id=''ce-medios'' and name like ''QUI-LIS01/%''')='0',
  pido(null,'select count(*) from storage.objects where bucket_id=''ce-medios'' and name like ''QUI-LIS01/%'''));
select verificar('de una fiesta borrada sí, para limpiarla',
  pido(null,'select count(*) from storage.objects where bucket_id=''ce-medios'' and name like ''QUI-LIS99/%''')='1');
select como(null,'delete from storage.objects where bucket_id=''ce-medios''');
select verificar('y solo se borran los de la fiesta que ya no está',
  (select string_agg(name,',') from storage.objects where bucket_id='ce-medios')='QUI-LIS01/a.jpg');
