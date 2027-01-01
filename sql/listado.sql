-- ══════════════════════════════════════════════════════════════════
--  QUE NADIE PUEDA PEDIR LA LISTA DE FIESTAS NI DE FOTOS (01/01/2027)
--
--  Las fotos del muro se ven por su dirección, y eso no cambia. Lo que
--  se cierra es pedirle al depósito "qué carpetas hay": contestaba los
--  códigos de las fiestas a cualquiera. La lista queda solo para una
--  fiesta que ya se borró (para limpiar sus archivos).
--  No borra ninguna foto. Se puede correr más de una vez.
-- ══════════════════════════════════════════════════════════════════
do $ce$
declare r record;
begin
  for r in select policyname from pg_policies
            where schemaname = 'storage' and tablename = 'objects' and cmd = 'SELECT'
              and qual like '%ce-medios%' loop
    execute format('drop policy %I on storage.objects', r.policyname);
  end loop;
  create policy "ce medios leer" on storage.objects for select to anon, authenticated
    using (bucket_id = 'ce-medios'
           and not public.ce_evento_existe(split_part(name, '/', 1)));
end $ce$;

select policyname as regla, cmd as para, qual as condicion
  from pg_policies
 where schemaname = 'storage' and tablename = 'objects' and cmd in ('SELECT', 'ALL')
 order by 1;
