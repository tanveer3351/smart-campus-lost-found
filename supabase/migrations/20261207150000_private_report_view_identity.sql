begin;

create schema private authorization postgres;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to lost_found_items_reader;

create function private.current_user_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid();
$function$;

revoke all on function private.current_user_id()
  from public, anon, authenticated, service_role;
grant execute on function private.current_user_id()
  to lost_found_items_reader;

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

do $verify_identity_helper$
declare
  helper_oid oid := 'private.current_user_id()'::regprocedure;
begin
  if not exists (
    select 1
    from pg_proc as p
    where p.oid = helper_oid
      and p.proowner = 'postgres'::regrole
      and p.prosecdef
      and p.provolatile = 's'
      and p.proconfig @> array['search_path=""']
  ) then
    raise exception 'The private current-user helper has incorrect security settings.';
  end if;

  if not has_schema_privilege('lost_found_items_reader', 'private', 'USAGE')
    or has_schema_privilege('lost_found_items_reader', 'auth', 'USAGE')
    or not has_function_privilege(
      'lost_found_items_reader',
      helper_oid,
      'EXECUTE'
    )
    or has_function_privilege('anon', helper_oid, 'EXECUTE')
    or has_function_privilege('authenticated', helper_oid, 'EXECUTE')
    or has_function_privilege('service_role', helper_oid, 'EXECUTE') then
    raise exception 'The private current-user helper grants are too broad or incomplete.';
  end if;
end;
$verify_identity_helper$;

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
    raise exception 'The executor or existing reader ADMIN membership is unexpected.';
  end if;
end;
$verify_original_membership$;

grant lost_found_items_reader to postgres
  with admin false, inherit false, set true;

do $verify_temporary_set$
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
$verify_temporary_set$;

alter policy items_public_projection_read on public.items
  using (
    moderation_status = 'approved'::public.item_moderation_status
    or owner_id = (select private.current_user_id())
    or (select public.is_admin())
  );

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
  i.updated_at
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
  i.updated_at
from public.items as i
left join public.categories as c on c.id = i.category_id
where
  i.moderation_status = 'approved'::public.item_moderation_status
  or i.owner_id = (select private.current_user_id())
  or (select public.is_admin());

revoke all on table public.owned_item_reports
  from public, anon, authenticated;
grant select on table public.owned_item_reports to authenticated;

revoke all on table public.public_item_reports
  from public, anon, authenticated;
grant select on table public.public_item_reports to anon, authenticated;

do $verify_report_views$
declare
  owned_view oid := 'public.owned_item_reports'::regclass;
  public_view oid := 'public.public_item_reports'::regclass;
begin
  if pg_get_userbyid((select relowner from pg_class where oid = owned_view))
      <> 'lost_found_items_reader'
    or pg_get_userbyid((select relowner from pg_class where oid = public_view))
      <> 'lost_found_items_reader'
    or not (select reloptions @> array['security_barrier=true']
      from pg_class where oid = owned_view)
    or not (select reloptions @> array['security_barrier=true']
      from pg_class where oid = public_view) then
    raise exception 'A report view owner or security-barrier option changed.';
  end if;

  if not has_table_privilege('authenticated', owned_view, 'SELECT')
    or has_table_privilege('anon', owned_view, 'SELECT')
    or not has_table_privilege('anon', public_view, 'SELECT')
    or not has_table_privilege('authenticated', public_view, 'SELECT') then
    raise exception 'The report view SELECT grants are incorrect.';
  end if;

  if position('auth.uid' in pg_get_viewdef(owned_view, true)) > 0
    or position('auth.uid' in pg_get_viewdef(public_view, true)) > 0
    or position('private.current_user_id' in pg_get_viewdef(owned_view, true)) = 0
    or position('private.current_user_id' in pg_get_viewdef(public_view, true)) = 0
    or position('private.current_user_id' in (
      select qual from pg_policies
      where schemaname = 'public'
        and tablename = 'items'
        and policyname = 'items_public_projection_read'
    )) = 0 then
    raise exception 'A reader-owned report expression still bypasses the identity helper.';
  end if;
end;
$verify_report_views$;

reset role;
revoke create on schema public from lost_found_items_reader;

do $verify_temporary_grantor$
begin
  if current_user <> 'postgres' then
    raise exception 'The temporary reader grant must be revoked by postgres.';
  end if;
end;
$verify_temporary_grantor$;

revoke lost_found_items_reader from postgres
  granted by postgres;

do $verify_restored_role$
begin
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
    raise exception 'Temporary reader privileges were not restored to their original state.';
  end if;
end;
$verify_restored_role$;

commit;
