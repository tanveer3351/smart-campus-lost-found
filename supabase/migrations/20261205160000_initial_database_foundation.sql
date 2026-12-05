begin;

create type public.profile_role as enum ('user', 'admin');
create type public.item_report_type as enum ('lost', 'found');
create type public.item_status as enum (
  'pending',
  'matched',
  'resolved',
  'unclaimed',
  'claimed'
);
create type public.item_moderation_status as enum (
  'pending',
  'approved',
  'flagged',
  'in_review',
  'hidden'
);
create type public.item_condition as enum ('good', 'excellent', 'fair', 'poor');
create type public.contact_preference as enum ('platform', 'email', 'phone');
create type public.claim_status as enum (
  'pending',
  'under_review',
  'needs_information',
  'approved',
  'rejected'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  student_id text unique,
  faculty text,
  phone text,
  role public.profile_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_length check (full_name is null or char_length(full_name) <= 120),
  constraint profiles_student_id_length check (student_id is null or char_length(student_id) <= 40),
  constraint profiles_faculty_length check (faculty is null or char_length(faculty) <= 100),
  constraint profiles_phone_length check (phone is null or char_length(phone) <= 40)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_name_not_blank check (char_length(btrim(name)) between 1 and 40),
  constraint categories_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create unique index categories_name_lower_unique on public.categories (lower(name));

create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  report_type public.item_report_type not null,
  category_id uuid not null references public.categories (id) on delete restrict,
  title text not null,
  description text not null,
  keywords text[] not null default '{}',
  location text not null,
  occurrence_date date not null,
  time_range text,
  color text,
  brand text,
  item_condition public.item_condition,
  image_path text,
  status public.item_status not null default 'pending',
  moderation_status public.item_moderation_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint items_title_length check (char_length(btrim(title)) between 1 and 160),
  constraint items_description_length check (char_length(btrim(description)) between 1 and 5000),
  constraint items_location_length check (char_length(btrim(location)) between 1 and 160),
  constraint items_time_range_length check (time_range is null or char_length(time_range) <= 120),
  constraint items_color_length check (color is null or char_length(color) <= 80),
  constraint items_brand_length check (brand is null or char_length(brand) <= 80),
  constraint items_report_status_consistent check (
    (report_type = 'lost' and status in ('pending', 'matched', 'resolved'))
    or (
      report_type = 'found'
      and status in ('pending', 'unclaimed', 'claimed', 'matched', 'resolved')
    )
  ),
  constraint items_condition_for_found_reports check (
    report_type = 'found' or item_condition is null
  )
);

create table public.item_private_details (
  item_id uuid primary key references public.items (id) on delete cascade,
  unique_identifier text,
  contact_preference public.contact_preference not null default 'platform',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint item_private_identifier_length check (
    unique_identifier is null or char_length(unique_identifier) <= 120
  )
);

create table public.claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  claimant_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  details text not null,
  status public.claim_status not null default 'pending',
  review_note text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint claims_details_length check (char_length(btrim(details)) between 1 and 3000),
  constraint claims_review_note_length check (review_note is null or char_length(review_note) <= 1000)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null unique references public.claims (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint messages_body_length check (char_length(btrim(body)) between 1 and 4000)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  notification_type text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_type_not_blank check (char_length(btrim(notification_type)) between 1 and 60),
  constraint notifications_title_length check (char_length(btrim(title)) between 1 and 160),
  constraint notifications_body_length check (char_length(body) <= 2000),
  constraint notifications_data_object check (jsonb_typeof(data) = 'object')
);

create table public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid default auth.uid() references public.profiles (id) on delete set null,
  action text not null check (
    action in (
      'flagged_for_review',
      'hidden_from_public',
      'restored_to_public',
      'claim_status_changed',
      'category_created',
      'category_updated',
      'category_deactivated'
    )
  ),
  target_type text not null check (target_type in ('item', 'claim', 'category')),
  target_id uuid not null,
  reason text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint admin_activity_reason_length check (reason is null or char_length(reason) <= 1000),
  constraint admin_activity_details_object check (jsonb_typeof(details) = 'object')
);

create table public.valuable_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null,
  category_id uuid references public.categories (id) on delete set null,
  unique_identifier text,
  description text,
  photo_path text,
  reference_code text not null unique default (
    'SCV-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valuable_items_name_length check (char_length(btrim(name)) between 1 and 80),
  constraint valuable_items_identifier_length check (unique_identifier is null or char_length(unique_identifier) <= 80),
  constraint valuable_items_description_length check (description is null or char_length(description) <= 500)
);

create index items_owner_created_idx on public.items (owner_id, created_at desc);
create index items_public_browse_idx
  on public.items (report_type, moderation_status, created_at desc);
create index items_category_report_idx on public.items (category_id, report_type);
create index items_location_idx on public.items (location);
create index claims_claimant_created_idx on public.claims (claimant_id, created_at desc);
create index claims_item_status_idx on public.claims (item_id, status);
create index messages_conversation_created_idx on public.messages (conversation_id, created_at);
create index notifications_user_unread_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;
create index admin_activity_created_idx on public.admin_activity_logs (created_at desc);
create index admin_activity_target_idx
  on public.admin_activity_logs (target_type, target_id, created_at desc);
create index valuable_items_owner_created_idx on public.valuable_items (owner_id, created_at desc);

insert into public.categories (name, slug)
values
  ('Electronics', 'electronics'),
  ('Books', 'books'),
  ('Clothing', 'clothing'),
  ('Keys', 'keys'),
  ('ID Card', 'id-card'),
  ('Bag', 'bag'),
  ('Jewelry', 'jewelry'),
  ('Sports', 'sports'),
  ('Other', 'other')
on conflict (slug) do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as p
    where p.id = (select auth.uid())
      and p.role = 'admin'::public.profile_role
  );
$$;

create or replace function public.is_item_owner(target_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.items as i
    where i.id = target_item_id
      and i.owner_id = (select auth.uid())
  );
$$;

create or replace function public.can_claim_item(target_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.items as i
    where i.id = target_item_id
      and i.report_type = 'found'::public.item_report_type
      and i.status = 'unclaimed'::public.item_status
      and i.moderation_status = 'approved'::public.item_moderation_status
      and i.owner_id <> (select auth.uid())
  );
$$;

create or replace function public.is_claim_participant(target_claim_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.claims as c
    join public.items as i on i.id = c.item_id
    where c.id = target_claim_id
      and (
        c.claimant_id = (select auth.uid())
        or i.owner_id = (select auth.uid())
      )
  );
$$;

create or replace function public.can_send_message(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversations as cv
    join public.claims as c on c.id = cv.claim_id
    join public.items as i on i.id = c.item_id
    where cv.id = target_conversation_id
      and c.status <> 'rejected'::public.claim_status
      and (
        c.claimant_id = (select auth.uid())
        or i.owner_id = (select auth.uid())
      )
  );
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_item_owner(uuid) from public, anon;
revoke all on function public.can_claim_item(uuid) from public, anon;
revoke all on function public.is_claim_participant(uuid) from public, anon;
revoke all on function public.can_send_message(uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_item_owner(uuid) to authenticated;
grant execute on function public.can_claim_item(uuid) to authenticated;
grant execute on function public.is_claim_participant(uuid) to authenticated;
grant execute on function public.can_send_message(uuid) to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

create or replace function public.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
exception
  when others then
    raise warning 'Profile creation failed for auth user %: %', new.id, sqlerrm;
    return new;
end;
$$;

revoke all on function public.create_profile_for_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_auth_user();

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
    and split_part(new.image_path, '/', 1) <> auth.uid()::text then
    raise exception 'The item photo path must belong to the authenticated user.';
  end if;

  return new;
end;
$$;

revoke all on function public.prepare_item_insert() from public, anon, authenticated;

create trigger items_prepare_insert
  before insert on public.items
  for each row execute function public.prepare_item_insert();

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
    and split_part(new.image_path, '/', 1) <> old.owner_id::text then
    raise exception 'The item photo path must belong to the item owner.';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_item_update() from public, anon, authenticated;

create trigger items_protect_update
  before update on public.items
  for each row execute function public.protect_item_update();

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
    or new.reviewed_by is distinct from old.reviewed_by
    or new.reviewed_at is distinct from old.reviewed_at
    or new.review_note is distinct from old.review_note
  ) then
    raise exception 'Only an administrator can change claim review details.';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_claim_update() from public, anon, authenticated;

create trigger claims_protect_update
  before update on public.claims
  for each row execute function public.protect_claim_update();

create or replace function public.prepare_claim_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'An authenticated user is required to submit a claim.';
  end if;
  new.claimant_id := auth.uid();
  new.status := 'pending'::public.claim_status;
  new.review_note := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  return new;
end;
$$;

revoke all on function public.prepare_claim_insert() from public, anon, authenticated;

create trigger claims_prepare_insert
  before insert on public.claims
  for each row execute function public.prepare_claim_insert();

create or replace function public.protect_valuable_item_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
    or new.owner_id is distinct from old.owner_id
    or new.reference_code is distinct from old.reference_code
    or new.created_at is distinct from old.created_at then
    raise exception 'Valuable item identity and ownership fields cannot be changed.';
  end if;

  if new.photo_path is not null
    and split_part(new.photo_path, '/', 1) <> old.owner_id::text then
    raise exception 'The valuable item photo path must belong to its owner.';
  end if;

  return new;
end;
$$;

create or replace function public.prepare_valuable_item_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'An authenticated user is required to register a valuable item.';
  end if;

  new.owner_id := auth.uid();
  if new.photo_path is not null
    and split_part(new.photo_path, '/', 1) <> auth.uid()::text then
    raise exception 'The valuable item photo path must belong to its owner.';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_valuable_item_update() from public, anon, authenticated;
revoke all on function public.prepare_valuable_item_insert() from public, anon, authenticated;

create trigger valuable_items_prepare_insert
  before insert on public.valuable_items
  for each row execute function public.prepare_valuable_item_insert();
create trigger valuable_items_protect_update
  before update on public.valuable_items
  for each row execute function public.protect_valuable_item_update();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();
create trigger items_set_updated_at
  before update on public.items
  for each row execute function public.set_updated_at();
create trigger item_private_details_set_updated_at
  before update on public.item_private_details
  for each row execute function public.set_updated_at();
create trigger claims_set_updated_at
  before update on public.claims
  for each row execute function public.set_updated_at();
create trigger valuable_items_set_updated_at
  before update on public.valuable_items
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.item_private_details enable row level security;
alter table public.claims enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_activity_logs enable row level security;
alter table public.valuable_items enable row level security;

create policy profiles_select_self_or_admin
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_insert_self
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and role = 'user'::public.profile_role);
create policy profiles_update_self
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy categories_read_active
  on public.categories for select to anon, authenticated
  using (is_active);
create policy categories_admin_read_all
  on public.categories for select to authenticated
  using ((select public.is_admin()));
create policy categories_admin_insert
  on public.categories for insert to authenticated
  with check ((select public.is_admin()));
create policy categories_admin_update
  on public.categories for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy items_read_public
  on public.items for select to anon, authenticated
  using (moderation_status = 'approved'::public.item_moderation_status);
create policy items_read_owner_or_admin
  on public.items for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy items_insert_owner
  on public.items for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and moderation_status = 'pending'::public.item_moderation_status
    and exists (
      select 1
      from public.categories as c
      where c.id = items.category_id
        and c.is_active
    )
  );
create policy items_update_owner_or_admin
  on public.items for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()))
  with check (
    owner_id = (select auth.uid()) or (select public.is_admin())
  );
create policy items_delete_own_pending
  on public.items for delete to authenticated
  using (
    owner_id = (select auth.uid())
    and moderation_status = 'pending'::public.item_moderation_status
  );

create policy item_private_details_read_owner_or_admin
  on public.item_private_details for select to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1
      from public.items as i
      where i.id = item_private_details.item_id
        and (select public.is_item_owner(i.id))
    )
  );
create policy item_private_details_insert_owner_or_admin
  on public.item_private_details for insert to authenticated
  with check (
    (select public.is_admin())
    or exists (
      select 1
      from public.items as i
      where i.id = item_private_details.item_id
        and (select public.is_item_owner(i.id))
    )
  );
create policy item_private_details_update_owner_or_admin
  on public.item_private_details for update to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1
      from public.items as i
      where i.id = item_private_details.item_id
        and (select public.is_item_owner(i.id))
    )
  )
  with check (
    (select public.is_admin())
    or exists (
      select 1
      from public.items as i
      where i.id = item_private_details.item_id
        and (select public.is_item_owner(i.id))
    )
  );

create policy claims_read_parties_or_admin
  on public.claims for select to authenticated
  using (
    claimant_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_item_owner(item_id))
  );
create policy claims_insert_for_found_item
  on public.claims for insert to authenticated
  with check (
    claimant_id = (select auth.uid())
    and (select public.can_claim_item(item_id))
  );
create policy claims_update_item_owner_or_admin
  on public.claims for update to authenticated
  using (
    (select public.is_admin())
    or (select public.is_item_owner(item_id))
  )
  with check (
    (select public.is_admin())
    or (select public.is_item_owner(item_id))
  );
create policy claims_delete_own_pending
  on public.claims for delete to authenticated
  using (
    claimant_id = (select auth.uid())
    and status = 'pending'::public.claim_status
  );

create policy conversations_read_participants
  on public.conversations for select to authenticated
  using ((select public.is_claim_participant(claim_id)));
create policy conversations_create_for_claim_participant
  on public.conversations for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select public.is_claim_participant(claim_id))
    and exists (
      select 1
      from public.claims as c
      where c.id = conversations.claim_id
        and c.status <> 'rejected'::public.claim_status
    )
  );

create policy messages_read_conversation_participants
  on public.messages for select to authenticated
  using (
    exists (
      select 1
      from public.conversations as cv
      where cv.id = messages.conversation_id
        and (select public.is_claim_participant(cv.claim_id))
    )
  );
create policy messages_send_as_participant
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (select public.can_send_message(conversation_id))
  );

create policy notifications_read_own
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update_read_state
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy admin_activity_read_admin
  on public.admin_activity_logs for select to authenticated
  using ((select public.is_admin()));
create policy admin_activity_insert_admin
  on public.admin_activity_logs for insert to authenticated
  with check (actor_id = (select auth.uid()) and (select public.is_admin()));

create policy valuable_items_read_own
  on public.valuable_items for select to authenticated
  using (owner_id = (select auth.uid()));
create policy valuable_items_insert_own
  on public.valuable_items for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy valuable_items_update_own
  on public.valuable_items for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy valuable_items_delete_own
  on public.valuable_items for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on table
  public.profiles,
  public.categories,
  public.items,
  public.item_private_details,
  public.claims,
  public.conversations,
  public.messages,
  public.notifications,
  public.admin_activity_logs,
  public.valuable_items
from public, anon, authenticated;

grant select on table public.profiles to authenticated;
grant insert (id, full_name, student_id, faculty, phone) on table public.profiles to authenticated;
grant update (full_name, faculty, phone) on table public.profiles to authenticated;

grant select on table public.categories to anon, authenticated;
grant insert, update on table public.categories to authenticated;

grant select (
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
) on table public.items to anon, authenticated;
grant delete on table public.items to authenticated;
grant insert (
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
  image_path
) on table public.items to authenticated;
grant update on table public.items to authenticated;

grant select, insert, update on table public.item_private_details to authenticated;

grant select, delete on table public.claims to authenticated;
grant insert (item_id, details) on table public.claims to authenticated;
grant update on table public.claims to authenticated;

grant select on table public.conversations to authenticated;
grant insert (claim_id) on table public.conversations to authenticated;

grant select on table public.messages to authenticated;
grant insert (conversation_id, body) on table public.messages to authenticated;

grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;

grant select on table public.admin_activity_logs to authenticated;
grant insert (action, target_type, target_id, reason, details)
  on table public.admin_activity_logs to authenticated;

grant select, delete on table public.valuable_items to authenticated;
grant insert (name, category_id, unique_identifier, description, photo_path)
  on table public.valuable_items to authenticated;
grant update on table public.valuable_items to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-photos',
  'item-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy item_photos_public_report_read
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'item-photos'
    and exists (
      select 1
      from public.items as i
      where i.image_path = storage.objects.name
        and i.moderation_status = 'approved'::public.item_moderation_status
    )
  );

create policy item_photos_private_owner_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'item-photos'
    and (
      exists (
        select 1
        from public.items as i
        where i.image_path = storage.objects.name
          and (
            (select public.is_item_owner(i.id))
            or (select public.is_admin())
          )
      )
      or exists (
        select 1
        from public.valuable_items as vi
        where vi.photo_path = storage.objects.name
          and vi.owner_id = (select auth.uid())
      )
    )
  );

create policy item_photos_insert_owner
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'item-photos'
    and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
    and (
      (
        (storage.foldername(storage.objects.name))[2] = 'reports'
        and exists (
          select 1
          from public.items as i
          where i.id::text = (storage.foldername(storage.objects.name))[3]
            and (select public.is_item_owner(i.id))
        )
      )
      or (
        (storage.foldername(storage.objects.name))[2] = 'valuable'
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
    and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'item-photos'
    and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  );

create policy item_photos_delete_owner
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'item-photos'
    and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  );

commit;
