begin;

do $reconcile_reader_auth_grants$
declare
  reader_role oid := 'lost_found_items_reader'::regrole;
  auth_uid_function oid := 'auth.uid()'::regprocedure;
  reader_auth_grants text;
begin
  if current_user <> 'postgres' then
    raise exception 'Reader auth grants must be reconciled by postgres.';
  end if;

  select string_agg(
      format('%s:%s grant_option=%s', grantor_name, privilege_type, is_grantable),
      ', '
      order by grantor_name, privilege_type, is_grantable
    )
    into reader_auth_grants
  from (
    select
      pg_get_userbyid(acl.grantor) as grantor_name,
      acl.privilege_type,
      acl.is_grantable
    from pg_namespace as n
    cross join lateral aclexplode(n.nspacl) as acl
    where n.oid = 'auth'::regnamespace
      and acl.grantee = reader_role
      and acl.privilege_type = 'USAGE'
    union all
    select
      pg_get_userbyid(acl.grantor) as grantor_name,
      acl.privilege_type,
      acl.is_grantable
    from pg_proc as p
    cross join lateral aclexplode(p.proacl) as acl
    where p.oid = auth_uid_function
      and acl.grantee = reader_role
      and acl.privilege_type = 'EXECUTE'
  ) as grants_to_reader;

  if reader_auth_grants is not null then
    raise notice 'Reader auth grants before targeted revocation: %',
      reader_auth_grants;
  end if;

  if exists (
    select 1
    from pg_namespace as n
    cross join lateral aclexplode(n.nspacl) as acl
    where n.oid = 'auth'::regnamespace
      and acl.grantee = reader_role
      and acl.privilege_type = 'USAGE'
      and (
        pg_get_userbyid(acl.grantor) <> 'postgres'
        or acl.is_grantable
      )
  ) or exists (
    select 1
    from pg_proc as p
    cross join lateral aclexplode(p.proacl) as acl
    where p.oid = auth_uid_function
      and acl.grantee = reader_role
      and acl.privilege_type = 'EXECUTE'
      and (
        pg_get_userbyid(acl.grantor) <> 'postgres'
        or acl.is_grantable
      )
  ) then
    raise exception 'Reader auth grants have an unexpected grantor or grant option.';
  end if;

  revoke usage on schema auth from lost_found_items_reader
    granted by postgres;
  revoke execute on function auth.uid() from lost_found_items_reader
    granted by postgres;

  if has_schema_privilege(
      'lost_found_items_reader', 'auth', 'USAGE'
    )
    or exists (
      select 1
      from pg_proc as p
      cross join lateral aclexplode(p.proacl) as acl
      where p.oid = auth_uid_function
        and acl.grantee = reader_role
        and acl.privilege_type = 'EXECUTE'
    ) then
    raise exception 'Reader auth access remains after targeted revocation.';
  end if;
end;
$reconcile_reader_auth_grants$;

alter table public.items
  add column view_count bigint not null default 0
  constraint items_view_count_nonnegative check (view_count >= 0);

grant select (view_count) on table public.items to lost_found_items_reader;

drop trigger items_set_updated_at on public.items;
create trigger items_set_updated_at
  before update on public.items
  for each row
  when (
    old.view_count is not distinct from new.view_count
    or (to_jsonb(old) - 'view_count')
      is distinct from (to_jsonb(new) - 'view_count')
  )
  execute function public.set_updated_at();

create function public.record_item_view(p_item_id uuid)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  updated_view_count bigint;
begin
  update public.items as item
  set view_count = item.view_count + 1
  where item.id = p_item_id
    and (
      item.moderation_status = 'approved'::public.item_moderation_status
      or item.owner_id = (select auth.uid())
      or (select public.is_admin())
    )
  returning item.view_count into updated_view_count;

  return updated_view_count;
end;
$function$;

revoke all on function public.record_item_view(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.record_item_view(uuid)
  to authenticated, service_role;

grant create on schema public to lost_found_items_reader;

do $verify_original_membership$
begin
  if current_user <> 'postgres'
    or (
      select count(*)
      from pg_auth_members as m
      where m.member = 'postgres'::regrole
        and m.roleid = 'lost_found_items_reader'::regrole
    ) <> 1
    or not exists (
      select 1
      from pg_auth_members as m
      where m.member = 'postgres'::regrole
        and m.roleid = 'lost_found_items_reader'::regrole
        and m.grantor = 'supabase_admin'::regrole
        and m.admin_option
        and not m.inherit_option
        and not m.set_option
    ) then
    raise exception 'The executor or original reader membership is unexpected.';
  end if;
end;
$verify_original_membership$;

grant lost_found_items_reader to postgres
  with admin false, inherit false, set true;

do $verify_temporary_membership$
begin
  if not pg_has_role('postgres', 'lost_found_items_reader', 'SET')
    or (
      select count(*)
      from pg_auth_members as m
      where m.member = 'postgres'::regrole
        and m.roleid = 'lost_found_items_reader'::regrole
    ) <> 2
    or not exists (
      select 1
      from pg_auth_members as m
      where m.member = 'postgres'::regrole
        and m.roleid = 'lost_found_items_reader'::regrole
        and m.grantor = 'postgres'::regrole
        and not m.admin_option
        and not m.inherit_option
        and m.set_option
    )
    or not exists (
      select 1
      from pg_auth_members as m
      where m.member = 'postgres'::regrole
        and m.roleid = 'lost_found_items_reader'::regrole
        and m.grantor = 'supabase_admin'::regrole
        and m.admin_option
        and not m.inherit_option
        and not m.set_option
    ) then
    raise exception 'The temporary reader SET membership was not established.';
  end if;
end;
$verify_temporary_membership$;

set role lost_found_items_reader;

create or replace view public.owned_item_reports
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
  i.updated_at,
  i.view_count
from public.items as i
left join public.categories as c on c.id = i.category_id
where i.owner_id = (select private.current_user_id())
  or (select public.is_admin());

create or replace view public.public_item_reports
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
      or i.owner_id = (select private.current_user_id())
      or (select public.is_admin())
      then i.description
    else null::text
  end as description,
  case
    when i.report_type = 'lost'::public.item_report_type
      or i.owner_id = (select private.current_user_id())
      or (select public.is_admin())
      then i.keywords
    else '{}'::text[]
  end as keywords,
  i.location,
  i.occurrence_date,
  case
    when i.report_type = 'lost'::public.item_report_type
      or i.owner_id = (select private.current_user_id())
      or (select public.is_admin())
      then i.time_range
    else null::text
  end as time_range,
  case
    when i.report_type = 'lost'::public.item_report_type
      or i.owner_id = (select private.current_user_id())
      or (select public.is_admin())
      then i.color
    else null::text
  end as color,
  case
    when i.report_type = 'lost'::public.item_report_type
      or i.owner_id = (select private.current_user_id())
      or (select public.is_admin())
      then i.brand
    else null::text
  end as brand,
  i.item_condition,
  i.status,
  case
    when i.owner_id = (select private.current_user_id())
      or (select public.is_admin())
      then i.image_path
    else null::text
  end as image_path,
  i.moderation_status,
  i.created_at,
  i.updated_at,
  i.view_count
from public.items as i
left join public.categories as c on c.id = i.category_id
where
  i.moderation_status = 'approved'::public.item_moderation_status
  or i.owner_id = (select private.current_user_id())
  or (select public.is_admin());

reset role;
revoke create on schema public from lost_found_items_reader;

do $verify_temporary_membership_removed$
begin
  if current_user <> 'postgres' then
    raise exception 'The temporary reader membership must be revoked by postgres.';
  end if;
end;
$verify_temporary_membership_removed$;

revoke lost_found_items_reader from postgres
  granted by postgres;

do $verify_view_count_security$
declare
  increment_function oid := 'public.record_item_view(uuid)'::regprocedure;
  owned_view oid := 'public.owned_item_reports'::regclass;
  public_view oid := 'public.public_item_reports'::regclass;
  public_definition text;
  owned_definition text;
  counter_definition text;
  reader_policy text;
  updated_at_trigger_definition text;
begin
  select lower(regexp_replace(pg_get_viewdef(public_view, true), '\s+', ' ', 'g'))
    into public_definition;
  select lower(regexp_replace(pg_get_viewdef(owned_view, true), '\s+', ' ', 'g'))
    into owned_definition;
  select lower(regexp_replace(pg_get_functiondef(increment_function), '\s+', ' ', 'g'))
    into counter_definition;
  select lower(regexp_replace(p.qual, '\s+', ' ', 'g'))
    into reader_policy
  from pg_policies as p
  where p.schemaname = 'public'
    and p.tablename = 'items'
    and p.policyname = 'items_public_projection_read';
  select pg_get_triggerdef(t.oid)
    into updated_at_trigger_definition
  from pg_trigger as t
  where t.tgrelid = 'public.items'::regclass
    and t.tgname = 'items_set_updated_at'
    and not t.tgisinternal;

  if not exists (
    select 1
    from pg_proc as p
    where p.oid = increment_function
      and p.proowner = 'postgres'::regrole
      and p.prosecdef
      and p.provolatile = 'v'
      and p.proconfig @> array['search_path=""']
  ) then
    raise exception 'The view counter function has incorrect security settings.';
  end if;

  if has_function_privilege('anon', increment_function, 'EXECUTE')
    or not has_function_privilege('authenticated', increment_function, 'EXECUTE')
    or not has_function_privilege('service_role', increment_function, 'EXECUTE')
    or exists (
      select 1
      from pg_proc as p
      cross join lateral aclexplode(p.proacl) as acl
      where p.oid = increment_function
        and acl.grantee = 0
        and acl.privilege_type = 'EXECUTE'
    )
    or has_column_privilege(
      'anon', 'public.items', 'view_count', 'UPDATE'
    )
    or has_column_privilege(
      'authenticated', 'public.items', 'view_count', 'UPDATE'
    ) then
    raise exception 'View counter function or column permissions are too broad or incomplete.';
  end if;

  if position('item.moderation_status = ''approved''' in counter_definition) = 0
    or position('item.owner_id = (select auth.uid())' in counter_definition) = 0
    or position('public.is_admin()' in counter_definition) = 0 then
    raise exception 'The counter no longer enforces approved, owner, and admin visibility.';
  end if;

  if pg_get_userbyid((select relowner from pg_class where oid = owned_view))
      <> 'lost_found_items_reader'
    or pg_get_userbyid((select relowner from pg_class where oid = public_view))
      <> 'lost_found_items_reader'
    or not (select reloptions @> array['security_barrier=true']
      from pg_class where oid = owned_view)
    or not (select reloptions @> array['security_barrier=true']
      from pg_class where oid = public_view)
    or not has_table_privilege('authenticated', owned_view, 'SELECT')
    or has_table_privilege('anon', owned_view, 'SELECT')
    or not has_table_privilege('anon', public_view, 'SELECT')
    or not has_table_privilege('authenticated', public_view, 'SELECT') then
    raise exception 'Report view ownership, security, or access changed unexpectedly.';
  end if;

  if public_definition !~ 'where .*i\.moderation_status = ''approved''.*i\.owner_id =.*is_admin\(\)'
    or owned_definition !~ 'where .*i\.owner_id =.*private\.current_user_id\(\).*is_admin\(\)'
    or public_definition !~ 'when .*i\.report_type = ''lost''.*i\.owner_id =.*is_admin\(\).*then i\.description else null::text'
    or public_definition !~ 'when .*i\.report_type = ''lost''.*i\.owner_id =.*is_admin\(\).*then i\.keywords else ''\{\}''::text\[\]'
    or public_definition !~ 'when .*i\.report_type = ''lost''.*i\.owner_id =.*is_admin\(\).*then i\.time_range else null::text'
    or public_definition !~ 'when .*i\.report_type = ''lost''.*i\.owner_id =.*is_admin\(\).*then i\.color else null::text'
    or public_definition !~ 'when .*i\.report_type = ''lost''.*i\.owner_id =.*is_admin\(\).*then i\.brand else null::text'
    or public_definition !~ 'when .*i\.owner_id =.*is_admin\(\).*then i\.image_path else null::text'
    or exists (
      select 1
      from pg_attribute as a
      where a.attrelid = public_view
        and a.attnum > 0
        and not a.attisdropped
        and a.attname in ('owner_id', 'unique_identifier', 'reporter_email')
    )
    or reader_policy is null
    or reader_policy !~ 'moderation_status = ''approved''.*owner_id =.*private\.current_user_id\(\).*is_admin\(\)' then
    raise exception 'Public clue redaction or report visibility changed unexpectedly.';
  end if;

  if not has_column_privilege(
      'lost_found_items_reader', 'public.items', 'view_count', 'SELECT'
    )
    or has_column_privilege(
      'lost_found_items_reader', 'public.items', 'view_count', 'UPDATE'
    )
    or updated_at_trigger_definition is null
    or updated_at_trigger_definition !~* 'when .*old\.view_count.*new\.view_count.*to_jsonb'
    or updated_at_trigger_definition !~* 'execute function .*set_updated_at\(\)' then
    raise exception 'View-count grants or updated_at trigger behavior changed.';
  end if;

  if pg_has_role('postgres', 'lost_found_items_reader', 'SET')
    or (
      select count(*)
      from pg_auth_members as m
      where m.member = 'postgres'::regrole
        and m.roleid = 'lost_found_items_reader'::regrole
    ) <> 1
    or exists (
      select 1
      from pg_auth_members as m
      where m.member = 'postgres'::regrole
        and m.roleid = 'lost_found_items_reader'::regrole
        and m.grantor <> 'supabase_admin'::regrole
    )
    or not exists (
      select 1
      from pg_auth_members as m
      where m.member = 'postgres'::regrole
        and m.roleid = 'lost_found_items_reader'::regrole
        and m.grantor = 'supabase_admin'::regrole
        and m.admin_option
        and not m.inherit_option
        and not m.set_option
    )
    or has_schema_privilege('lost_found_items_reader', 'public', 'CREATE') then
    raise exception 'Temporary reader privileges were not restored.';
  end if;

  if not has_schema_privilege('lost_found_items_reader', 'private', 'USAGE')
    or has_schema_privilege('lost_found_items_reader', 'auth', 'USAGE')
    or exists (
      select 1
      from pg_proc as p
      cross join lateral aclexplode(p.proacl) as acl
      where p.oid = 'auth.uid()'::regprocedure
        and acl.grantee = 'lost_found_items_reader'::regrole
        and acl.privilege_type = 'EXECUTE'
    ) then
    raise exception 'The reader identity helper schema permissions changed.';
  end if;

  if position('private.current_user_id' in pg_get_viewdef(owned_view, true)) = 0
    or position('private.current_user_id' in pg_get_viewdef(public_view, true)) = 0
    or position('auth.uid' in pg_get_viewdef(owned_view, true)) > 0
    or position('auth.uid' in pg_get_viewdef(public_view, true)) > 0 then
    raise exception 'The existing report view identity behavior changed.';
  end if;
end;
$verify_view_count_security$;

commit;
