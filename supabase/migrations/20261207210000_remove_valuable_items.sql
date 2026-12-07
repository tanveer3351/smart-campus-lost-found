begin;

drop policy if exists item_photos_valuable_owner_read on storage.objects;
drop policy if exists item_photos_insert_owner on storage.objects;
drop policy if exists item_photos_update_owner on storage.objects;
drop policy if exists item_photos_delete_owner on storage.objects;

create policy item_photos_insert_owner
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'item-photos'
    and (storage.foldername(storage.objects.name))[1] = 'reports'
    and (select public.can_manage_item_photo(storage.objects.name))
  );

create policy item_photos_update_owner
  on storage.objects for update to authenticated
  using (
    bucket_id = 'item-photos'
    and (
      (storage.foldername(storage.objects.name))[1] = 'reports'
      or (storage.foldername(storage.objects.name))[2] = 'reports'
    )
    and (select public.can_manage_item_photo(storage.objects.name))
  )
  with check (
    bucket_id = 'item-photos'
    and (
      (storage.foldername(storage.objects.name))[1] = 'reports'
      or (storage.foldername(storage.objects.name))[2] = 'reports'
    )
    and (select public.can_manage_item_photo(storage.objects.name))
  );

create policy item_photos_delete_owner
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'item-photos'
    and (
      (storage.foldername(storage.objects.name))[1] = 'reports'
      or (storage.foldername(storage.objects.name))[2] = 'reports'
    )
    and (select public.can_manage_item_photo(storage.objects.name))
  );

drop policy if exists valuable_items_read_own on public.valuable_items;
drop policy if exists valuable_items_insert_own on public.valuable_items;
drop policy if exists valuable_items_update_own on public.valuable_items;
drop policy if exists valuable_items_delete_own on public.valuable_items;

drop trigger if exists valuable_items_prepare_insert on public.valuable_items;
drop trigger if exists valuable_items_protect_update on public.valuable_items;
drop trigger if exists valuable_items_set_updated_at on public.valuable_items;

drop function if exists public.prepare_valuable_item_insert();
drop function if exists public.protect_valuable_item_update();
drop table if exists public.valuable_items;

commit;
