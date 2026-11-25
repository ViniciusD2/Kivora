-- Rodar UMA VEZ no Supabase (SQL Editor). NÃO foi testado aqui: depende do schema "storage" do Supabase.
-- Bucket público de leitura para logos, capas, fotos de serviços e profissionais.
insert into storage.buckets (id, name, public) values ('kivora-media', 'kivora-media', true)
on conflict (id) do nothing;

-- Só quem é membro do estabelecimento pode enviar/alterar/apagar arquivos na pasta "<id-do-estabelecimento>/...".
create policy "kivora_media_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'kivora-media' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "kivora_media_update" on storage.objects for update to authenticated
  using (bucket_id = 'kivora-media' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "kivora_media_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'kivora-media' and public.is_member(((storage.foldername(name))[1])::uuid));
