begin;

create view public.owned_item_reports
with (security_barrier = true)
as
select
  i.id,
  i.owner_id,
  i.report_type,
  i.category_id,
  c.name as category_name,
  c.slug as category_slug,
  i.title,
  i.description,
  i.keywords,
  i.location,
  i.occurrence_date,
  i.time_range,
  i.color,
  i.brand,
  i.item_condition,
  i.image_path,
  i.status,
  i.moderation_status,
  i.created_at,
  i.updated_at
from public.items as i
left join public.categories as c on c.id = i.category_id
where i.owner_id = (select auth.uid())
  or (select public.is_admin());

grant create on schema public to lost_found_items_reader;
grant lost_found_items_reader to current_user;
alter view public.owned_item_reports owner to lost_found_items_reader;
revoke create on schema public from lost_found_items_reader;
revoke lost_found_items_reader from current_user;

revoke all on table public.owned_item_reports
  from public, anon, authenticated;
grant select on table public.owned_item_reports to authenticated;

commit;
