\pset tuples_only on
\pset format unaligned

/* ── LA LISTA DE LOS ROLLOS (listado_rollo.sql) ──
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
select como('clave-lis','insert into ce_eventos(codigo,nombre) values (''QUI-LIR01'',''Revelado'')');
select como('clave-lis','insert into ce_eventos(codigo,nombre) values (''QUI-LIR02'',''Sin revelar'')');
update ce_eventos set camara=true, revelado=true where codigo='QUI-LIR01';
update ce_eventos set camara=true, revelado=false where codigo='QUI-LIR02';
insert into storage.objects(bucket_id,name) values ('ce-rollos','QUI-LIR01/t/a.jpg'),('ce-rollos','QUI-LIR02/t/b.jpg');
select set_config('storage.operation','storage.object.sign_many',false);
select verificar('firmar las fotos de un rollo revelado sigue andando', pido(null,'select count(*) from storage.objects where name like ''QUI-LIR01/%''')='1');
select verificar('las de uno sin revelar siguen secretas', pido(null,'select count(*) from storage.objects where name like ''QUI-LIR02/%''')='0');
select set_config('storage.operation','storage.object.list',false);
select verificar('listar, nadie', pido(null,'select count(*) from storage.objects where bucket_id=''ce-rollos''')='0');
select set_config('storage.operation','',false);
select verificar('si el depósito no dice la operación, se ve como antes', pido(null,'select count(*) from storage.objects where name like ''QUI-LIR01/%''')='1');
