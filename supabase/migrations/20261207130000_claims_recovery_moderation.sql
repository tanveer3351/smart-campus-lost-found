begin;

revoke insert, update on table public.claims
  from public, anon, authenticated;
revoke insert (item_id, details) on table public.claims
  from public, anon, authenticated;
grant select, delete on table public.claims to authenticated;

drop policy if exists claims_delete_own_pending on public.claims;
create policy claims_delete_own_open
  on public.claims for delete to authenticated
  using (
    claimant_id = (select auth.uid())
    and status in (
      'pending'::public.claim_status,
      'needs_information'::public.claim_status
    )
  );

create or replace function public.protect_claim_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
    or new.item_id is distinct from old.item_id
    or new.claimant_id is distinct from old.claimant_id
    or new.created_at is distinct from old.created_at then
    raise exception 'Claim identity fields cannot be changed.';
  end if;

  if not public.is_admin() and (
    new.details is distinct from old.details
    or new.status is distinct from old.status
    or new.reviewed_by is distinct from old.reviewed_by
    or new.reviewed_at is distinct from old.reviewed_at
    or new.review_note is distinct from old.review_note
  ) then
    if not (
      old.claimant_id = (select auth.uid())
      and old.status = 'needs_information'::public.claim_status
      and new.status = 'pending'::public.claim_status
      and new.details is distinct from old.details
      and new.review_note is null
      and new.reviewed_by is null
      and new.reviewed_at is null
    ) then
      raise exception 'Only an administrator can change claim review details.';
    end if;
  end if;

  return new;
end;
$$;

revoke update on table public.items from public, anon, authenticated;
grant update (
  category_id,
  title,
  description,
  keywords,
  location,
  occurrence_date,
  time_range,
  color,
  brand,
  item_condition
) on table public.items to authenticated;

alter table public.admin_activity_logs
  drop constraint if exists admin_activity_logs_action_check;
alter table public.admin_activity_logs
  add constraint admin_activity_logs_action_check check (
    action in (
      'flagged_for_review',
      'hidden_from_public',
      'restored_to_public',
      'claim_status_changed',
      'category_created',
      'category_updated',
      'category_deactivated',
      'report_approved',
      'report_rejected',
      'recovery_completed'
    )
  );

create index if not exists claims_active_item_claimant_idx
  on public.claims (item_id, claimant_id)
  where status <> 'rejected'::public.claim_status;

create or replace function public.submit_item_claim(
  p_item_id uuid,
  p_details text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  item_owner_id uuid;
  item_report_type public.item_report_type;
  item_status public.item_status;
  item_moderation_status public.item_moderation_status;
  item_title text;
  item_location text;
  item_occurrence_date date;
  item_category_name text;
  claim_id uuid;
  claim_created_at timestamptz;
begin
  if actor_id is null then
    raise exception 'Authentication is required.'
      using errcode = '42501';
  end if;
  if p_details is null
    or char_length(btrim(p_details)) not between 1 and 3000 then
    raise exception 'Claim details must contain between 1 and 3000 characters.'
      using errcode = '22023';
  end if;

  select
    i.owner_id,
    i.report_type,
    i.status,
    i.moderation_status,
    i.title,
    i.location,
    i.occurrence_date,
    c.name
  into
    item_owner_id,
    item_report_type,
    item_status,
    item_moderation_status,
    item_title,
    item_location,
    item_occurrence_date,
    item_category_name
  from public.items as i
  join public.categories as c on c.id = i.category_id
  where i.id = p_item_id
  for update of i;

  if not found
    or item_report_type <> 'found'::public.item_report_type
    or item_status <> 'unclaimed'::public.item_status
    or item_moderation_status <> 'approved'::public.item_moderation_status
    or item_owner_id = actor_id then
    raise exception 'This found-item report is not available for claims.'
      using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.claims as c
    where c.item_id = p_item_id
      and c.claimant_id = actor_id
      and c.status <> 'rejected'::public.claim_status
  ) then
    raise exception 'An active claim already exists for this report.'
      using errcode = '23505',
        constraint = 'claims_active_item_claimant_idx';
  end if;

  insert into public.claims (item_id, claimant_id, details)
  values (p_item_id, actor_id, btrim(p_details))
  returning id, created_at into claim_id, claim_created_at;

  return jsonb_build_object(
    'claim', jsonb_build_object(
      'id', claim_id,
      'itemId', p_item_id,
      'details', btrim(p_details),
      'status', 'pending',
      'createdAt', claim_created_at
    ),
    'item', jsonb_build_object(
      'id', p_item_id,
      'reportType', 'found',
      'title', item_title,
      'category', item_category_name,
      'location', item_location,
      'occurrenceDate', item_occurrence_date,
      'status', item_status
    )
  );
end;
$$;

create or replace function public.respond_to_claim_request(
  p_claim_id uuid,
  p_details text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_item_id uuid;
  current_status public.claim_status;
  existing_details text;
  report_status public.item_status;
  report_moderation_status public.item_moderation_status;
begin
  if actor_id is null then
    raise exception 'Authentication is required.'
      using errcode = '42501';
  end if;
  if p_details is null
    or char_length(btrim(p_details)) not between 1 and 3000 then
    raise exception 'Claim details must contain between 1 and 3000 characters.'
      using errcode = '22023';
  end if;

  select c.item_id
  into target_item_id
  from public.claims as c
  where c.id = p_claim_id
    and c.claimant_id = actor_id;
  if not found then
    raise exception 'Claim not found.'
      using errcode = 'P0002';
  end if;

  select i.status, i.moderation_status
  into report_status, report_moderation_status
  from public.items as i
  where i.id = target_item_id
  for update;

  select c.status, c.details
  into current_status, existing_details
  from public.claims as c
  where c.id = p_claim_id
    and c.claimant_id = actor_id
  for update;

  if not found
    or current_status <> 'needs_information'::public.claim_status
    or existing_details = btrim(p_details)
    or report_status <> 'unclaimed'::public.item_status
    or report_moderation_status <> 'approved'::public.item_moderation_status then
    raise exception 'This claim is not awaiting a claimant response.'
      using errcode = '40001';
  end if;

  update public.claims
  set details = btrim(p_details),
      status = 'pending'::public.claim_status,
      review_note = null,
      reviewed_by = null,
      reviewed_at = null
  where id = p_claim_id;

  return jsonb_build_object(
    'claimId', p_claim_id,
    'status', 'pending'
  );
end;
$$;

create or replace function public.review_item_claim(
  p_claim_id uuid,
  p_decision public.claim_status,
  p_review_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_item_id uuid;
  current_claim_status public.claim_status;
  item_owner_id uuid;
  item_report_type public.item_report_type;
  item_status public.item_status;
  item_moderation_status public.item_moderation_status;
  clean_note text := nullif(btrim(p_review_note), '');
  competing_claim record;
  rejected_count integer := 0;
  now_at timestamptz := now();
begin
  if actor_id is null or not public.is_admin() then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in (
    'under_review'::public.claim_status,
    'needs_information'::public.claim_status,
    'approved'::public.claim_status,
    'rejected'::public.claim_status
  ) then
    raise exception 'The claim decision is invalid.'
      using errcode = '22023';
  end if;
  if clean_note is not null and char_length(clean_note) > 1000 then
    raise exception 'The review note is too long.'
      using errcode = '22023';
  end if;
  if p_decision = 'needs_information'::public.claim_status
    and clean_note is null then
    raise exception 'A note is required when requesting more information.'
      using errcode = '22023';
  end if;
  if p_decision = 'rejected'::public.claim_status
    and clean_note is null then
    raise exception 'A reason is required when rejecting a claim.'
      using errcode = '22023';
  end if;

  select c.item_id
  into target_item_id
  from public.claims as c
  where c.id = p_claim_id;
  if not found then
    raise exception 'Claim not found.'
      using errcode = 'P0002';
  end if;

  select i.owner_id, i.report_type, i.status, i.moderation_status
  into item_owner_id, item_report_type, item_status, item_moderation_status
  from public.items as i
  where i.id = target_item_id
  for update;
  if not found then
    raise exception 'The item report is no longer available.'
      using errcode = 'P0002';
  end if;
  if item_owner_id = actor_id then
    raise exception 'Administrators cannot review claims on their own report.'
      using errcode = '42501';
  end if;

  select c.status
  into current_claim_status
  from public.claims as c
  where c.id = p_claim_id
  for update;
  if not found or current_claim_status not in (
    'pending'::public.claim_status,
    'under_review'::public.claim_status,
    'needs_information'::public.claim_status
  ) then
    raise exception 'This claim has already been decided.'
      using errcode = '40001';
  end if;

  if p_decision = 'approved'::public.claim_status
    and (
      item_report_type <> 'found'::public.item_report_type
      or item_status <> 'unclaimed'::public.item_status
      or item_moderation_status <> 'approved'::public.item_moderation_status
    ) then
    raise exception 'This item can no longer be recovered through this claim.'
      using errcode = '40001';
  end if;

  update public.claims
  set status = p_decision,
      review_note = clean_note,
      reviewed_by = actor_id,
      reviewed_at = now_at
  where id = p_claim_id;

  if p_decision = 'approved'::public.claim_status then
    update public.items
    set status = 'claimed'::public.item_status
    where id = target_item_id;

    for competing_claim in
      update public.claims
      set status = 'rejected'::public.claim_status,
          review_note = 'Another claim was approved for this report.',
          reviewed_by = actor_id,
          reviewed_at = now_at
      where item_id = target_item_id
        and id <> p_claim_id
        and status in (
          'pending'::public.claim_status,
          'under_review'::public.claim_status,
          'needs_information'::public.claim_status
        )
      returning id
    loop
      rejected_count := rejected_count + 1;
      insert into public.admin_activity_logs (
        actor_id, action, target_type, target_id, reason, details
      )
      values (
        actor_id,
        'claim_status_changed',
        'claim',
        competing_claim.id,
        'Another claim was approved for this report.',
        jsonb_build_object(
          'decision', 'rejected',
          'item_id', target_item_id,
          'automatically_rejected', true
        )
      );
    end loop;
  end if;

  insert into public.admin_activity_logs (
    actor_id, action, target_type, target_id, reason, details
  )
  values (
    actor_id,
    'claim_status_changed',
    'claim',
    p_claim_id,
    clean_note,
    jsonb_build_object(
      'from_status', current_claim_status,
      'to_status', p_decision,
      'item_id', target_item_id,
      'rejected_competing_claims', rejected_count
    )
  );

  return jsonb_build_object(
    'claimId', p_claim_id,
    'itemId', target_item_id,
    'status', p_decision,
    'itemStatus', case
      when p_decision = 'approved'::public.claim_status then 'claimed'
      else item_status::text
    end,
    'reviewedAt', now_at,
    'rejectedCompetingClaims', rejected_count
  );
end;
$$;

create or replace function public.complete_item_recovery(p_claim_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  target_item_id uuid;
  current_claim_status public.claim_status;
  current_item_status public.item_status;
  current_moderation_status public.item_moderation_status;
  item_owner_id uuid;
  now_at timestamptz := now();
begin
  if actor_id is null or not public.is_admin() then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  select c.item_id
  into target_item_id
  from public.claims as c
  where c.id = p_claim_id;
  if not found then
    raise exception 'Claim not found.'
      using errcode = 'P0002';
  end if;

  select i.owner_id, i.status, i.moderation_status
  into item_owner_id, current_item_status, current_moderation_status
  from public.items as i
  where i.id = target_item_id
  for update;

  select c.status
  into current_claim_status
  from public.claims as c
  where c.id = p_claim_id
  for update;

  if not found
    or current_claim_status <> 'approved'::public.claim_status
    or current_item_status <> 'claimed'::public.item_status
    or current_moderation_status <> 'approved'::public.item_moderation_status then
    raise exception 'This recovery cannot be completed from its current state.'
      using errcode = '40001';
  end if;
  if item_owner_id = actor_id then
    raise exception 'Administrators cannot complete recovery for their own report.'
      using errcode = '42501';
  end if;

  update public.items
  set status = 'resolved'::public.item_status
  where id = target_item_id;

  insert into public.admin_activity_logs (
    actor_id, action, target_type, target_id, details
  )
  values (
    actor_id,
    'recovery_completed',
    'item',
    target_item_id,
    jsonb_build_object(
      'claim_id', p_claim_id,
      'from_status', 'claimed',
      'to_status', 'resolved',
      'completed_at', now_at
    )
  );

  return jsonb_build_object(
    'claimId', p_claim_id,
    'itemId', target_item_id,
    'itemStatus', 'resolved',
    'completedAt', now_at
  );
end;
$$;

create or replace function public.moderate_item_report(
  p_item_id uuid,
  p_decision text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  item_report_type public.item_report_type;
  item_owner_id uuid;
  item_status public.item_status;
  current_moderation_status public.item_moderation_status;
  next_moderation_status public.item_moderation_status;
  activity_action text;
  clean_reason text := nullif(btrim(p_reason), '');
  outstanding_claim record;
  now_at timestamptz := now();
begin
  if actor_id is null or not public.is_admin() then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approve', 'reject') then
    raise exception 'The moderation decision is invalid.'
      using errcode = '22023';
  end if;
  if clean_reason is not null and char_length(clean_reason) > 1000 then
    raise exception 'The moderation reason is too long.'
      using errcode = '22023';
  end if;
  if p_decision = 'reject' and clean_reason is null then
    raise exception 'A reason is required when rejecting a report.'
      using errcode = '22023';
  end if;

  select i.owner_id, i.report_type, i.status, i.moderation_status
  into item_owner_id, item_report_type, item_status, current_moderation_status
  from public.items as i
  where i.id = p_item_id
  for update;
  if not found then
    raise exception 'Item report not found.'
      using errcode = 'P0002';
  end if;
  if item_owner_id = actor_id then
    raise exception 'Administrators cannot moderate their own report.'
      using errcode = '42501';
  end if;
  if current_moderation_status not in (
    'pending'::public.item_moderation_status,
    'flagged'::public.item_moderation_status,
    'in_review'::public.item_moderation_status
  ) then
    raise exception 'This report is not awaiting a moderation decision.'
      using errcode = '40001';
  end if;
  if p_decision = 'reject' and item_status in (
    'claimed'::public.item_status,
    'resolved'::public.item_status
  ) then
    raise exception 'A recovered report cannot be rejected.'
      using errcode = '40001';
  end if;

  next_moderation_status := case
    when p_decision = 'approve'
      then 'approved'::public.item_moderation_status
    else 'hidden'::public.item_moderation_status
  end;
  activity_action := case
    when p_decision = 'approve' then 'report_approved'
    else 'report_rejected'
  end;

  update public.items
  set moderation_status = next_moderation_status
  where id = p_item_id;

  if p_decision = 'reject' and item_report_type = 'found' then
    for outstanding_claim in
      update public.claims
      set status = 'rejected'::public.claim_status,
          review_note = 'The found-item report is no longer available for claims.',
          reviewed_by = actor_id,
          reviewed_at = now_at
      where item_id = p_item_id
        and status in (
          'pending'::public.claim_status,
          'under_review'::public.claim_status,
          'needs_information'::public.claim_status
        )
      returning id
    loop
      insert into public.admin_activity_logs (
        actor_id, action, target_type, target_id, reason, details
      )
      values (
        actor_id,
        'claim_status_changed',
        'claim',
        outstanding_claim.id,
        'The found-item report is no longer available for claims.',
        jsonb_build_object(
          'decision', 'rejected',
          'item_id', p_item_id,
          'automatically_rejected', true
        )
      );
    end loop;
  end if;

  insert into public.admin_activity_logs (
    actor_id, action, target_type, target_id, reason, details
  )
  values (
    actor_id,
    activity_action,
    'item',
    p_item_id,
    clean_reason,
    jsonb_build_object(
      'decision', p_decision,
      'from_moderation_status', current_moderation_status,
      'to_moderation_status', next_moderation_status
    )
  );

  return jsonb_build_object(
    'itemId', p_item_id,
    'decision', p_decision,
    'moderationStatus', next_moderation_status,
    'reviewedAt', now_at
  );
end;
$$;

revoke all on function public.submit_item_claim(uuid, text)
  from public, anon, authenticated;
revoke all on function public.respond_to_claim_request(uuid, text)
  from public, anon, authenticated;
revoke all on function public.review_item_claim(uuid, public.claim_status, text)
  from public, anon, authenticated;
revoke all on function public.complete_item_recovery(uuid)
  from public, anon, authenticated;
revoke all on function public.moderate_item_report(uuid, text, text)
  from public, anon, authenticated;

grant execute on function public.submit_item_claim(uuid, text)
  to authenticated;
grant execute on function public.respond_to_claim_request(uuid, text)
  to authenticated;
grant execute on function public.review_item_claim(uuid, public.claim_status, text)
  to authenticated;
grant execute on function public.complete_item_recovery(uuid)
  to authenticated;
grant execute on function public.moderate_item_report(uuid, text, text)
  to authenticated;

commit;
