-- ════════════════════════════════════════════════════════════════════
--  CAPTAIN EXPERIENCE — 005: el depósito privado de fotos y videos
--
--  Bucket 'cx-media', PRIVADO. Nadie puede leer una foto sin una URL
--  firmada, y solo el equipo del evento puede pedirla. Los archivos se
--  suben solo a rutas que el servidor reservó (cx_pedir_subida).
--
--  OJO (igual que en el rollo): desde 2025 Supabase no deja tocar
--  storage.objects desde el editor siempre. Cada paso va en su propio
--  bloque: si alguno dice PENDIENTE, se hace a mano desde Storage.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.cx_ruta_reservada(p_ruta text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cx_media where storage_path = p_ruta and status = 'reservado'
                  and created_at > now() - interval '3 hours')
$$;

-- el evento al que pertenece una ruta ("<evento>/<mesa>/<archivo>"), o null
create or replace function public.cx_evento_de_ruta(p_ruta text) returns uuid
language sql immutable as $$
  select case when split_part(p_ruta, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_ruta, '/', 1)::uuid end
$$;

revoke all on function public.cx_ruta_reservada(text), public.cx_evento_de_ruta(text) from public;
grant execute on function public.cx_ruta_reservada(text), public.cx_evento_de_ruta(text) to anon, authenticated;

do $st$
declare v_faltan text := '';
begin
  begin
    insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
    values ('cx-media', 'cx-media', false, 62914560,
            array['image/jpeg','image/webp','image/png','video/mp4','video/quicktime','video/webm'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
                                   allowed_mime_types = excluded.allowed_mime_types;
    raise notice 'DEPÓSITO OK: cx-media existe, es privado, 60 MB y solo fotos/videos.';
  exception when insufficient_privilege or undefined_table or undefined_column then
    v_faltan := v_faltan || ' el depósito cx-media (privado, 60 MB);';
  end;

  begin
    execute 'drop policy if exists "cx media subir" on storage.objects';
    execute $p$create policy "cx media subir" on storage.objects for insert to anon, authenticated
      with check (bucket_id = 'cx-media' and public.cx_ruta_reservada(name))$p$;
    execute 'drop policy if exists "cx media leer" on storage.objects';
    execute $p$create policy "cx media leer" on storage.objects for select to authenticated
      using (bucket_id = 'cx-media' and public.cx_puede_operar(public.cx_evento_de_ruta(name)))$p$;
    execute 'drop policy if exists "cx media borrar" on storage.objects';
    execute $p$create policy "cx media borrar" on storage.objects for delete to authenticated
      using (bucket_id = 'cx-media' and public.cx_es_superadmin())$p$;
    raise notice 'REGLAS OK: subir (solo rutas reservadas), leer (equipo del evento), borrar (superadmin).';
  exception when insufficient_privilege or undefined_table then
    v_faltan := v_faltan || ' las tres reglas de cx-media;';
  end;

  if v_faltan <> '' then raise notice 'PENDIENTE (hacer a mano en Storage):%', v_faltan; end if;
end $st$;
