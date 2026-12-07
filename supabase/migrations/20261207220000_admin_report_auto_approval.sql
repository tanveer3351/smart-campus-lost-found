begin;

create or replace function public.approve_own_admin_item_report(
  p_item_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  item_owner_id uuid;
  current_moderation_status public.item_moderation_status;
  now_at timestamptz := now();
begin
  if actor_id is null or not public.is_admin() then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  select i.owner_id, i.moderation_status
  into item_owner_id, current_moderation_status
  from public.items as i
  where i.id = p_item_id
  for update;

  if not found then
    raise exception 'Item report not found.'
      using errcode = 'P0002';
  end if;
  if item_owner_id <> actor_id then
    raise exception 'Administrators can only automatically approve their own report.'
      using errcode = '42501';
  end if;
  if current_moderation_status <> 'pending'::public.item_moderation_status then
    raise exception 'This report is not pending approval.'
      using errcode = '40001';
  end if;

  update public.items
  set moderation_status = 'approved'::public.item_moderation_status
  where id = p_item_id;

  insert into public.admin_activity_logs (
    actor_id, action, target_type, target_id, details, created_at
  )
  values (
    actor_id,
    'report_approved',
    'item',
    p_item_id,
    jsonb_build_object(
      'decision', 'approve',
      'from_moderation_status', current_moderation_status,
      'to_moderation_status', 'approved',
      'automatic', true
    ),
    now_at
  );

  return jsonb_build_object(
    'itemId', p_item_id,
    'moderationStatus', 'approved',
    'moderatedAt', now_at
  );
end;
$$;

alter function public.approve_own_admin_item_report(uuid) owner to postgres;

revoke all on function public.approve_own_admin_item_report(uuid)
  from public, anon, authenticated;
grant execute on function public.approve_own_admin_item_report(uuid)
  to authenticated;

commit;
