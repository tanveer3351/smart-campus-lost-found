begin;

create function public.create_admin_category(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid;
  category_id uuid := gen_random_uuid();
  clean_name text;
  category_slug text;
  category_row public.categories%rowtype;
begin
  actor_id := auth.uid();
  if actor_id is null or coalesce(public.is_admin(), false) is not true then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  clean_name := btrim(p_name);
  if clean_name is null or char_length(clean_name) not between 1 and 40 then
    raise exception 'Category names must be between 1 and 40 characters.'
      using errcode = '22023';
  end if;

  category_slug := trim(
    both '-' from regexp_replace(lower(clean_name), '[^a-z0-9]+', '-', 'g')
  );
  if category_slug = '' then
    category_slug := 'category';
  end if;

  begin
    insert into public.categories (id, name, slug)
    values (category_id, clean_name, category_slug)
    returning * into category_row;
  exception
    when unique_violation then
      if exists (
        select 1
        from public.categories
        where lower(name) = lower(clean_name)
      ) then
        raise exception 'A category with this name already exists.'
          using
            errcode = '23505',
            constraint = 'categories_name_lower_unique';
      end if;
      insert into public.categories (id, name, slug)
      values (
        category_id,
        clean_name,
        category_slug || '-' || left(replace(category_id::text, '-', ''), 8)
      )
      returning * into category_row;
  end;

  insert into public.admin_activity_logs (
    actor_id, action, target_type, target_id, details
  )
  values (
    actor_id,
    'category_created',
    'category',
    category_row.id,
    jsonb_build_object('name', category_row.name, 'is_active', category_row.is_active)
  );

  return to_jsonb(category_row);
end;
$$;

create function public.update_admin_category(
  p_category_id uuid,
  p_name text,
  p_is_active boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid;
  clean_name text;
  current_category public.categories%rowtype;
  updated_category public.categories%rowtype;
  activity_action text;
begin
  actor_id := auth.uid();
  if actor_id is null or coalesce(public.is_admin(), false) is not true then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;
  if p_category_id is null or p_is_active is null then
    raise exception 'Category details are invalid.'
      using errcode = '22023';
  end if;

  clean_name := btrim(p_name);
  if clean_name is null or char_length(clean_name) not between 1 and 40 then
    raise exception 'Category names must be between 1 and 40 characters.'
      using errcode = '22023';
  end if;

  select category.*
  into current_category
  from public.categories as category
  where category.id = p_category_id
  for update;
  if not found then
    raise exception 'Category not found.'
      using errcode = 'P0002';
  end if;

  if exists (
    select 1
    from public.categories as category
    where lower(category.name) = lower(clean_name)
      and category.id <> p_category_id
  ) then
    raise exception 'A category with this name already exists.'
      using
        errcode = '23505',
        constraint = 'categories_name_lower_unique';
  end if;

  if current_category.name = clean_name
    and current_category.is_active = p_is_active then
    return to_jsonb(current_category);
  end if;

  update public.categories
  set name = clean_name,
      is_active = p_is_active
  where id = p_category_id
  returning * into updated_category;

  activity_action := case
    when current_category.is_active and not updated_category.is_active
      then 'category_deactivated'
    else 'category_updated'
  end;

  insert into public.admin_activity_logs (
    actor_id, action, target_type, target_id, details
  )
  values (
    actor_id,
    activity_action,
    'category',
    updated_category.id,
    jsonb_build_object(
      'previous_name', current_category.name,
      'name', updated_category.name,
      'previous_active', current_category.is_active,
      'is_active', updated_category.is_active
    )
  );

  return to_jsonb(updated_category);
end;
$$;

alter function public.create_admin_category(text) owner to postgres;
alter function public.update_admin_category(uuid, text, boolean) owner to postgres;

revoke all on function public.create_admin_category(text)
  from public, anon, authenticated;
revoke all on function public.update_admin_category(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.create_admin_category(text) to authenticated;
grant execute on function public.update_admin_category(uuid, text, boolean)
  to authenticated;

commit;
