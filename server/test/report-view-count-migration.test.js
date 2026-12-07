import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const migrationUrl = new URL(
  '../../supabase/migrations/20261207180000_item_report_view_counts.sql',
  import.meta.url,
)
const migration = await readFile(migrationUrl, 'utf8')
const identityMigrationUrl = new URL(
  '../../supabase/migrations/20261207150000_private_report_view_identity.sql',
  import.meta.url,
)
const identityMigration = await readFile(identityMigrationUrl, 'utf8')

test('view count migration adds a nonnegative counter and atomic guarded increment', () => {
  assert.match(migration.trimStart(), /^begin;/i)
  assert.match(migration.trimEnd(), /commit;$/i)
  assert.match(
    migration,
    /add column view_count bigint not null default 0\s+constraint items_view_count_nonnegative check \(view_count >= 0\)/i,
  )
  assert.match(
    migration,
    /create function public\.record_item_view\(p_item_id uuid\)\s+returns bigint[\s\S]*?security definer\s+set search_path = ''[\s\S]*?set view_count = item\.view_count \+ 1[\s\S]*?where item\.id = p_item_id[\s\S]*?item\.moderation_status = 'approved'[\s\S]*?item\.owner_id = \(select auth\.uid\(\)\)[\s\S]*?\(select public\.is_admin\(\)\)[\s\S]*?returning item\.view_count into updated_view_count/i,
  )
  assert.doesNotMatch(migration, /p_view_count/i)
  assert.doesNotMatch(migration, /set view_count\s*=\s*p_/i)
  assert.match(
    migration,
    /revoke all on function public\.record_item_view\(uuid\)\s+from public,\s*anon,\s*authenticated,\s*service_role[\s\S]*?grant execute on function public\.record_item_view\(uuid\)\s+to authenticated,\s*service_role/i,
  )
  assert.doesNotMatch(
    migration,
    /grant execute on function public\.record_item_view\(uuid\)\s+to anon/i,
  )
  assert.match(
    migration,
    /grant execute on function public\.record_item_view\(uuid\)\s+to authenticated,\s*service_role/i,
  )
  assert.match(migration, /has_function_privilege\('anon', increment_function, 'EXECUTE'\)/i)
  assert.match(migration, /has_function_privilege\('authenticated', increment_function, 'EXECUTE'\)/i)
  assert.match(migration, /has_function_privilege\('service_role', increment_function, 'EXECUTE'\)/i)
  assert.match(
    migration,
    /acl\.grantee = 0\s+and acl\.privilege_type = 'EXECUTE'/i,
  )
  assert.match(migration, /has_column_privilege\(\s*'anon'[\s\S]*?'view_count', 'UPDATE'/i)
  assert.match(migration, /has_column_privilege\(\s*'authenticated'[\s\S]*?'view_count', 'UPDATE'/i)
})

test('reader auth cleanup is grantor- and option-checked before narrow revocation', () => {
  for (const sql of [identityMigration, migration]) {
    assert.match(sql, /pg_get_userbyid\(acl\.grantor\) <> 'postgres'/i)
    assert.match(sql, /or acl\.is_grantable/i)
    assert.match(sql, /reader auth grants before targeted revocation: %/i)
    assert.match(
      sql,
      /revoke usage on schema auth from lost_found_items_reader\s+granted by postgres/i,
    )
    assert.match(
      sql,
      /revoke execute on function auth\.uid\(\) from lost_found_items_reader\s+granted by postgres/i,
    )
  }
  assert.match(identityMigration, /has_schema_privilege\(\s*'lost_found_items_reader',\s*'auth',\s*'USAGE'\s*\)/i)
})

test('report views add only the count while preserving redaction and temporary role cleanup', () => {
  assert.doesNotMatch(migration, /\b(create|alter|drop)\s+policy\b/i)
  assert.doesNotMatch(migration, /disable row level security/i)
  const ownedProjection = migration.match(
    /create or replace view public\.owned_item_reports[\s\S]*?\ncreate or replace view public\.public_item_reports/i,
  )?.[0]
  const publicProjection = migration.match(
    /create or replace view public\.public_item_reports[\s\S]*?\nreset role/i,
  )?.[0]
  assert.ok(ownedProjection, 'owned view replacement should be defined')
  assert.ok(publicProjection, 'public view replacement should be defined')
  assert.match(ownedProjection, /i\.view_count/i)
  assert.match(
    ownedProjection,
    /where i\.owner_id = \(select private\.current_user_id\(\)\)\s+or \(select public\.is_admin\(\)\)/i,
  )
  assert.match(publicProjection, /i\.view_count/i)
  assert.match(
    publicProjection,
    /when i\.owner_id = \(select private\.current_user_id\(\)\)\s+or \(select public\.is_admin\(\)\)\s+then i\.image_path\s+else null::text/i,
  )
  assert.match(
    publicProjection,
    /where\s+i\.moderation_status = 'approved'[\s\S]*?or i\.owner_id = \(select private\.current_user_id\(\)\)[\s\S]*?or \(select public\.is_admin\(\)\)/i,
  )
  assert.match(migration, /with \(security_barrier = true\)/i)
  assert.match(migration, /set role lost_found_items_reader[\s\S]*?reset role/i)
  assert.match(
    migration,
    /when\s*\(\s*old\.view_count is not distinct from new\.view_count[\s\S]*?to_jsonb\(old\)\s*-\s*'view_count'[\s\S]*?to_jsonb\(new\)\s*-\s*'view_count'/i,
  )
  assert.match(
    migration,
    /revoke lost_found_items_reader from postgres\s+granted by postgres/i,
  )
  assert.match(migration, /m\.grantor = 'supabase_admin'::regrole/i)
  assert.match(migration, /m\.grantor = 'postgres'::regrole/i)
  assert.match(migration, /pg_has_role\('postgres', 'lost_found_items_reader', 'SET'\)/i)
  assert.match(
    migration,
    /has_schema_privilege\('lost_found_items_reader', 'private', 'USAGE'\)[\s\S]*?has_schema_privilege\('lost_found_items_reader', 'auth', 'USAGE'\)/i,
  )
  const foundReportRedactionPattern =
    "public_definition !~ 'when .*i\\.report_type = ''lost''.*i\\.owner_id =.*is_admin\\(\\).*then i\\."
  for (const privateField of [
    'description',
    'time_range',
    'color',
    'brand',
  ]) {
    assert.ok(
      migration.includes(`${foundReportRedactionPattern}${privateField} else`),
      `migration verifies public redaction for ${privateField}`,
    )
  }
  assert.ok(
    migration.includes(
      `${foundReportRedactionPattern}keywords else ''\\{\\}''::text\\[\\]`,
    ),
  )
  assert.ok(
    migration.includes(
      "public_definition !~ 'when .*i\\.owner_id =.*is_admin\\(\\).*then i\\.image_path else null::text'",
    ),
  )
  assert.ok(migration.includes("public_definition !~ 'where .*i\\.moderation_status"))
  assert.ok(
    migration.includes(
      "reader_policy !~ 'moderation_status = ''approved''.*owner_id =.*private\\.current_user_id\\(\\).*is_admin\\(\\)'",
    ),
  )
  assert.ok(migration.includes("owned_definition !~ 'where .*i\\.owner_id"))
  assert.match(migration, /has_column_privilege\(\s*'lost_found_items_reader'[\s\S]*?'view_count', 'SELECT'/i)
  assert.match(migration, /select pg_get_triggerdef\(t\.oid\)[\s\S]*?t\.tgname = 'items_set_updated_at'/i)
  assert.match(migration, /updated_at_trigger_definition !~\* 'when .*old\\\.view_count.*new\\\.view_count.*to_jsonb'/i)
  assert.match(migration, /updated_at_trigger_definition !~\* 'execute function .*set_updated_at\\\(\\\)'/i)
})
