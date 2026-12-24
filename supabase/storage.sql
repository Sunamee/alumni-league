-- =====================================================================
-- Alumni League Arizona: photo and video storage (files up to 50 MB). Run after schema.sql.
--   media  (public)  approved photos: news/..., teams/..., logos/...
--   inbox  (private) photos people submit, waiting for review: <user id>/...
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800, array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']),
       ('inbox', 'inbox', false, 52428800, array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media read"          on storage.objects;
drop policy if exists "media admin write"   on storage.objects;
drop policy if exists "media admin update"  on storage.objects;
drop policy if exists "media admin delete"  on storage.objects;
drop policy if exists "inbox own upload"    on storage.objects;
drop policy if exists "inbox read"          on storage.objects;
drop policy if exists "inbox delete"        on storage.objects;

create policy "media read" on storage.objects for select using (bucket_id = 'media' and private.can_view());
create policy "media admin write"  on storage.objects for insert to authenticated with check (bucket_id = 'media' and private.is_admin());
create policy "media admin update" on storage.objects for update to authenticated using (bucket_id = 'media' and private.is_admin());
create policy "media admin delete" on storage.objects for delete to authenticated using (bucket_id = 'media' and private.is_admin());

-- anyone signed in may upload into their own inbox folder; only they and admins can see it
create policy "inbox own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'inbox' and (storage.foldername(name))[1] = auth.uid()::text and private.can_view());
create policy "inbox read" on storage.objects for select to authenticated
  using (bucket_id = 'inbox' and ((storage.foldername(name))[1] = auth.uid()::text or private.is_admin()));
create policy "inbox delete" on storage.objects for delete to authenticated
  using (bucket_id = 'inbox' and private.is_admin());
