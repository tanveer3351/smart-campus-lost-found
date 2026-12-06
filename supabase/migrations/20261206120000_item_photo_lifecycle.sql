begin;

create or replace function public.prepare_item_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'An authenticated user is required to create an item report.';
  end if;

  new.owner_id := auth.uid();
  new.status := case
    when new.report_type = 'found'::public.item_report_type
      then 'unclaimed'::public.item_status
    else 'pending'::public.item_status
  end;
  new.moderation_status := 'pending'::public.item_moderation_status;

  if new.image_path is not null
    and split_part(new.image_path, '/', 1) <> auth.uid()::text
    and new.image_path !~ (
      '^reports/' || new.id::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
    ) then
    raise exception 'The item photo path must belong to the authenticated user.';
  end if;

  return new;
end;
$$;

create or replace function public.protect_item_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
    or new.owner_id is distinct from old.owner_id
    or new.report_type is distinct from old.report_type
    or new.created_at is distinct from old.created_at then
    raise exception 'Item identity and ownership fields cannot be changed.';
  end if;

  if not public.is_admin() and (
    new.status is distinct from old.status
    or new.moderation_status is distinct from old.moderation_status
  ) then
    raise exception 'Only an administrator can change item lifecycle or moderation fields.';
  end if;

  if not public.is_admin()
    and new.category_id is distinct from old.category_id
    and not exists (
      select 1
      from public.categories as c
      where c.id = new.category_id
        and c.is_active
    ) then
    raise exception 'Reports can only be moved to an active category.';
  end if;

  if new.image_path is not null
    and split_part(new.image_path, '/', 1) <> old.owner_id::text
    and new.image_path !~ (
      '^reports/' || old.id::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
    ) then
    raise exception 'The item photo path must belong to the item owner.';
  end if;

  return new;
end;
$$;

create or replace function public.can_access_item_photo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.items as i
    where i.image_path = object_name
      and (
        i.moderation_status = 'approved'::public.item_moderation_status
        or i.owner_id = (select auth.uid())
        or (select public.is_admin())
      )
  );
$$;

revoke all on function public.can_access_item_photo(text) from public, anon, authenticated;
grant execute on function public.can_access_item_photo(text) to anon, authenticated;

create or replace function public.can_manage_item_photo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.items as i
    where i.moderation_status = 'pending'::public.item_moderation_status
      and (
        i.owner_id = (select auth.uid())
        or (select public.is_admin())
      )
      and (
        object_name ~ (
          '^reports/' || i.id::text
          || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
        )
        or object_name ~ (
          '^' || i.owner_id::text || '/reports/' || i.id::text || '/[^/]{1,255}$'
        )
      )
  );
$$;

revoke all on function public.can_manage_item_photo(text) from public, anon, authenticated;
grant execute on function public.can_manage_item_photo(text) to authenticated;

create or replace function public.set_item_photo_path(
  p_item_id uuid,
  p_image_path text,
  p_expected_image_path text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  item_owner_id uuid;
  item_moderation_status public.item_moderation_status;
  current_image_path text;
begin
  select i.owner_id, i.moderation_status, i.image_path
    into item_owner_id, item_moderation_status, current_image_path
  from public.items as i
  where i.id = p_item_id
  for update;

  if not found
    or (
      item_owner_id is distinct from (select auth.uid())
      and not (select public.is_admin())
    )
    or item_moderation_status <> 'pending'::public.item_moderation_status then
    raise exception 'The item photo cannot be changed.'
      using errcode = '42501';
  end if;

  if current_image_path is distinct from p_expected_image_path then
    raise exception 'The item photo changed during the update.'
      using errcode = '40001';
  end if;

  if p_image_path is not null
    and p_image_path !~ (
      '^reports/' || p_item_id::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
    ) then
    raise exception 'The item photo path is invalid.'
      using errcode = '22023';
  end if;

  update public.items
  set image_path = p_image_path,
      updated_at = now()
  where id = p_item_id;
end;
$$;

revoke all on function public.set_item_photo_path(uuid, text, text) from public, anon, authenticated;
grant execute on function public.set_item_photo_path(uuid, text, text) to authenticated;

drop policy if exists item_photos_public_report_read on storage.objects;
drop policy if exists item_photos_private_owner_read on storage.objects;
drop policy if exists item_photos_insert_owner on storage.objects;
drop policy if exists item_photos_update_owner on storage.objects;
drop policy if exists item_photos_delete_owner on storage.objects;

create policy item_photos_report_read
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'item-photos'
    and (
      (storage.foldername(storage.objects.name))[1] = 'reports'
      or (storage.foldername(storage.objects.name))[2] = 'reports'
    )
    and (select public.can_access_item_photo(storage.objects.name))
  );

create policy item_photos_valuable_owner_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'item-photos'
    and exists (
      select 1
      from public.valuable_items as vi
      where vi.photo_path = storage.objects.name
        and vi.owner_id = (select auth.uid())
    )
  );

create policy item_photos_insert_owner
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'item-photos'
    and (
      (
        (storage.foldername(storage.objects.name))[1] = 'reports'
        and (select public.can_manage_item_photo(storage.objects.name))
      )
      or (
        (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
        and (storage.foldername(storage.objects.name))[2] = 'valuable'
        and exists (
          select 1
          from public.valuable_items as vi
          where vi.id::text = (storage.foldername(storage.objects.name))[3]
            and vi.owner_id = (select auth.uid())
        )
      )
    )
  );

create policy item_photos_update_owner
  on storage.objects for update to authenticated
  using (
    bucket_id = 'item-photos'
    and (
      (
        (
          (storage.foldername(storage.objects.name))[1] = 'reports'
          or (storage.foldername(storage.objects.name))[2] = 'reports'
        )
        and (select public.can_manage_item_photo(storage.objects.name))
      )
      or (
        (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
        and (storage.foldername(storage.objects.name))[2] = 'valuable'
      )
    )
  )
  with check (
    bucket_id = 'item-photos'
    and (
      (
        (
          (storage.foldername(storage.objects.name))[1] = 'reports'
          or (storage.foldername(storage.objects.name))[2] = 'reports'
        )
        and (select public.can_manage_item_photo(storage.objects.name))
      )
      or (
        (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
        and (storage.foldername(storage.objects.name))[2] = 'valuable'
      )
    )
  );

create policy item_photos_delete_owner
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'item-photos'
    and (
      (
        (
          (storage.foldername(storage.objects.name))[1] = 'reports'
          or (storage.foldername(storage.objects.name))[2] = 'reports'
        )
        and (select public.can_manage_item_photo(storage.objects.name))
      )
      or (
        (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
        and (storage.foldername(storage.objects.name))[2] = 'valuable'
      )
    )
  );

commit;
