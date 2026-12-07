begin;

alter table public.items
  add column related_lost_report_id uuid
    references public.items (id) on delete set null,
  add constraint items_related_lost_report_found_only
    check (
      related_lost_report_id is null
      or report_type = 'found'::public.item_report_type
    );

grant insert (related_lost_report_id)
  on table public.items to authenticated;

create function public.validate_found_report_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.related_lost_report_id is not null
    and not exists (
      select 1
      from public.items as lost_report
      where lost_report.id = new.related_lost_report_id
        and lost_report.report_type = 'lost'::public.item_report_type
        and lost_report.moderation_status = 'approved'::public.item_moderation_status
    ) then
    raise exception using
      errcode = '23514',
      message = 'The linked Lost Item report is not available.';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_found_report_link()
  from public, anon, authenticated;

create trigger items_validate_found_report_link
  before insert or update of related_lost_report_id, report_type
  on public.items
  for each row execute function public.validate_found_report_link();

commit;
