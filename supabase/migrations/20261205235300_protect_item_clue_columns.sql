begin;

create role lost_found_items_reader nologin noinherit nobypassrls;

grant usage on schema auth, public to lost_found_items_reader;
grant execute on function auth.uid() to lost_found_items_reader;
grant execute on function public.is_admin() to lost_found_items_reader;

revoke all on table public.items, public.categories
  from lost_found_items_reader;
grant select (
  id,
  owner_id,
  report_type,
  category_id,
  title,
  description,
  keywords,
  location,
  occurrence_date,
  time_range,
  color,
  brand,
  item_condition,
  image_path,
  status,
  moderation_status,
  created_at,
  updated_at
) on table public.items to lost_found_items_reader;
grant select (id, name, slug, is_active)
  on table public.categories to lost_found_items_reader;

create policy items_public_projection_read
  on public.items for select to lost_found_items_reader
  using (
    moderation_status = 'approved'::public.item_moderation_status
    or owner_id = (select auth.uid())
    or (select public.is_admin())
  );

create policy categories_public_projection_read
  on public.categories for select to lost_found_items_reader
  using (is_active);

revoke select on table public.items from public, anon, authenticated;
revoke select (
  id,
  report_type,
  category_id,
  title,
  description,
  keywords,
  location,
  occurrence_date,
  time_range,
  color,
  brand,
  item_condition,
  image_path,
  status,
  moderation_status,
  created_at,
  updated_at
) on table public.items from public, anon, authenticated;
grant select (
  id,
  report_type,
  category_id,
  title,
  location,
  occurrence_date,
  item_condition,
  status,
  created_at
) on table public.items to anon, authenticated;

create view public.public_item_reports
with (security_barrier = true)
as
select
  i.id,
  i.report_type,
  i.category_id,
  c.name as category_name,
  c.slug as category_slug,
  i.title,
  case
    when i.report_type = 'lost'::public.item_report_type
      or i.owner_id = (select auth.uid())
      or (select public.is_admin())
      then i.description
    else null::text
  end as description,
  case
    when i.report_type = 'lost'::public.item_report_type
      or i.owner_id = (select auth.uid())
      or (select public.is_admin())
      then i.keywords
    else '{}'::text[]
  end as keywords,
  i.location,
  i.occurrence_date,
  case
    when i.report_type = 'lost'::public.item_report_type
      or i.owner_id = (select auth.uid())
      or (select public.is_admin())
      then i.time_range
    else null::text
  end as time_range,
  case
    when i.report_type = 'lost'::public.item_report_type
      or i.owner_id = (select auth.uid())
      or (select public.is_admin())
      then i.color
    else null::text
  end as color,
  case
    when i.report_type = 'lost'::public.item_report_type
      or i.owner_id = (select auth.uid())
      or (select public.is_admin())
      then i.brand
    else null::text
  end as brand,
  i.item_condition,
  i.status,
  case
    when i.owner_id = (select auth.uid()) or (select public.is_admin())
      then i.image_path
    else null::text
  end as image_path,
  i.moderation_status,
  i.created_at,
  i.updated_at
from public.items as i
left join public.categories as c on c.id = i.category_id
where
  i.moderation_status = 'approved'::public.item_moderation_status
  or i.owner_id = (select auth.uid())
  or (select public.is_admin());

grant create on schema public to lost_found_items_reader;
grant lost_found_items_reader to current_user;

alter view public.public_item_reports owner to lost_found_items_reader;

revoke create on schema public from lost_found_items_reader;
revoke lost_found_items_reader from current_user;

revoke all on table public.public_item_reports
  from public, anon, authenticated;
grant select on table public.public_item_reports to anon, authenticated;

commit;
