import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const migrationUrl = new URL(
  '../../supabase/migrations/20261205235300_protect_item_clue_columns.sql',
  import.meta.url,
)
const migration = await readFile(migrationUrl, 'utf8')
const managementMigrationUrl = new URL(
  '../../supabase/migrations/20261207120000_owned_item_reports_view.sql',
  import.meta.url,
)
const managementMigration = await readFile(managementMigrationUrl, 'utf8')
const identityMigrationUrl = new URL(
  '../../supabase/migrations/20261207150000_private_report_view_identity.sql',
  import.meta.url,
)
const identityMigration = await readFile(identityMigrationUrl, 'utf8')
const identityExecuteGrantMigrationUrl = new URL(
  '../../supabase/migrations/20261207160000_grant_report_view_identity_execute.sql',
  import.meta.url,
)
const identityExecuteGrantMigration = await readFile(
  identityExecuteGrantMigrationUrl,
  'utf8',
)

function extractPublicProjection(sql) {
  const match = sql.match(
    /create view public\.public_item_reports[\s\S]*?\bas\s+([\s\S]*?)\n\s*alter view public\.public_item_reports/i,
  )
  assert.ok(match, 'public item projection view should be defined')
  return match[1]
}

test('anonymous and authenticated base-table reads exclude clue and storage-path columns', () => {
  assert.match(
    migration,
    /revoke select on table public\.items from public,\s*anon,\s*authenticated/i,
  )
  assert.match(
    migration,
    /revoke select\s*\([\s\S]*?description[\s\S]*?keywords[\s\S]*?time_range[\s\S]*?color[\s\S]*?brand[\s\S]*?image_path[\s\S]*?\)\s+on table public\.items from public,\s*anon,\s*authenticated/i,
  )

  const baseGrants = [
    ...migration.matchAll(
      /grant select\s*\(([^)]*)\)\s+on table public\.items to ([\w,\s]+);/gi,
    ),
  ]
  const baseGrant = baseGrants.find((match) =>
    /^anon,\s*authenticated$/i.test(match[2].trim()),
  )
  assert.ok(baseGrant, 'safe base-table columns should remain readable')
  for (const column of [
    'description',
    'keywords',
    'time_range',
    'color',
    'brand',
    'image_path',
    'owner_id',
    'moderation_status',
  ]) {
    assert.doesNotMatch(baseGrant[1], new RegExp(`\\b${column}\\b`, 'i'))
  }
  assert.doesNotMatch(
    migration,
    /grant select on table public\.items to (?:anon|authenticated)/i,
  )
})

test('the public projection remains RLS-scoped and redacts found-item clues', () => {
  assert.match(
    migration,
    /create role lost_found_items_reader nologin noinherit nobypassrls/i,
  )
  assert.match(
    migration,
    /create view public\.public_item_reports\s+with \(security_barrier = true\)/i,
  )
  assert.match(
    migration,
    /create policy items_public_projection_read[\s\S]*?to lost_found_items_reader[\s\S]*?moderation_status = 'approved'[\s\S]*?owner_id = \(select auth\.uid\(\)\)[\s\S]*?public\.is_admin\(\)/i,
  )
  assert.match(
    migration,
    /create policy categories_public_projection_read[\s\S]*?to lost_found_items_reader[\s\S]*?using \(is_active\)/i,
  )

  const projection = extractPublicProjection(migration)
  assert.match(
    projection,
    /left join public\.categories as c on c\.id = i\.category_id/i,
  )
  assert.match(projection, /c\.name as category_name/i)
  assert.match(projection, /c\.slug as category_slug/i)
  for (const column of [
    'description',
    'keywords',
    'time_range',
    'color',
    'brand',
  ]) {
    assert.match(
      projection,
      new RegExp(
        `when i\\.report_type = 'lost'[\\s\\S]*?i\\.owner_id = \\(select auth\\.uid\\(\\)\\)[\\s\\S]*?public\\.is_admin\\(\\)[\\s\\S]*?then i\\.${column}[\\s\\S]*?else`,
        'i',
      ),
    )
  }
  assert.match(
    projection,
    /where\s+i\.moderation_status = 'approved'[\s\S]*?or i\.owner_id = \(select auth\.uid\(\)\)[\s\S]*?or \(select public\.is_admin\(\)\)/i,
  )
  assert.doesNotMatch(projection, /^\s*i\.owner_id\s*(?:,|as)/im)
  assert.match(
    migration,
    /alter view public\.public_item_reports owner to lost_found_items_reader/i,
  )
  assert.match(
    migration,
    /revoke all on table public\.public_item_reports[\s\S]*?from public,\s*anon,\s*authenticated/i,
  )
  assert.match(
    migration,
    /grant select on table public\.public_item_reports to anon,\s*authenticated/i,
  )
  assert.match(
    projection,
    /case\s+when i\.owner_id = \(select auth\.uid\(\)\) or \(select public\.is_admin\(\)\)[\s\S]*?then i\.image_path[\s\S]*?else null/i,
  )
  assert.doesNotMatch(projection, /item_private_details/i)
  assert.doesNotMatch(
    migration,
    /grant\s+lost_found_items_reader\s+to\s+(?:public|anon|authenticated)\b/i,
  )
})

test('view ownership uses temporary role membership and schema CREATE privilege', () => {
  const membershipGrant = migration.search(
    /grant lost_found_items_reader to current_user/i,
  )
  const schemaCreateGrant = migration.search(
    /grant create on schema public to lost_found_items_reader/i,
  )
  const ownershipTransfer = migration.search(
    /alter view public\.public_item_reports owner to lost_found_items_reader/i,
  )
  const schemaCreateRevoke = migration.search(
    /revoke create on schema public from lost_found_items_reader/i,
  )
  const membershipRevoke = migration.search(
    /revoke lost_found_items_reader from current_user/i,
  )

  for (const [statement, position] of [
    ['temporary role membership grant', membershipGrant],
    ['temporary schema CREATE grant', schemaCreateGrant],
    ['view ownership transfer', ownershipTransfer],
    ['schema CREATE revoke', schemaCreateRevoke],
    ['role membership revoke', membershipRevoke],
  ]) {
    assert.notEqual(position, -1, `${statement} should be present`)
  }

  assert.ok(membershipGrant < ownershipTransfer)
  assert.ok(schemaCreateGrant < ownershipTransfer)
  assert.ok(ownershipTransfer < schemaCreateRevoke)
  assert.ok(ownershipTransfer < membershipRevoke)
})

test('owner report management view is caller-scoped and excludes private detail data', () => {
  assert.match(managementMigration, /^begin;/i)
  assert.match(managementMigration, /commit;\s*$/i)
  assert.match(
    managementMigration,
    /create view public\.owned_item_reports\s+with \(security_barrier = true\)/i,
  )
  const projection = managementMigration.match(
    /create view public\.owned_item_reports[\s\S]*?\bas\s+([\s\S]*?)\n\s*grant create on schema public/i,
  )?.[1]
  assert.ok(projection, 'owner report view projection should be defined')
  assert.match(
    projection,
    /where i\.owner_id = \(select auth\.uid\(\)\)\s+or \(select public\.is_admin\(\)\)/i,
  )
  assert.match(projection, /i\.moderation_status/i)
  assert.match(projection, /i\.image_path/i)
  assert.doesNotMatch(
    projection,
    /item_private_details|unique_identifier|contact_preference|reporter_email/i,
  )
  assert.doesNotMatch(
    projection,
    /where[\s\S]*moderation_status\s*=\s*'approved'/i,
  )

  assert.match(
    managementMigration,
    /alter view public\.owned_item_reports owner to lost_found_items_reader/i,
  )
  assert.match(
    managementMigration,
    /revoke all on table public\.owned_item_reports[\s\S]*from public,\s*anon,\s*authenticated/i,
  )
  assert.match(
    managementMigration,
    /grant select on table public\.owned_item_reports to authenticated/i,
  )
  assert.doesNotMatch(
    managementMigration,
    /grant select on table public\.owned_item_reports to (?:public|anon)\b/i,
  )
})

test('owner report view ownership transfer uses temporary privileges within the transaction', () => {
  const schemaGrant = managementMigration.search(
    /grant create on schema public to lost_found_items_reader/i,
  )
  const membershipGrant = managementMigration.search(
    /grant lost_found_items_reader to current_user/i,
  )
  const transfer = managementMigration.search(
    /alter view public\.owned_item_reports owner to lost_found_items_reader/i,
  )
  const schemaRevoke = managementMigration.search(
    /revoke create on schema public from lost_found_items_reader/i,
  )
  const membershipRevoke = managementMigration.search(
    /revoke lost_found_items_reader from current_user/i,
  )

  for (const [label, position] of [
    ['temporary schema CREATE grant', schemaGrant],
    ['temporary role membership grant', membershipGrant],
    ['ownership transfer', transfer],
    ['schema CREATE revoke', schemaRevoke],
    ['role membership revoke', membershipRevoke],
  ]) {
    assert.notEqual(position, -1, `${label} should be included`)
  }
  assert.ok(schemaGrant < transfer)
  assert.ok(membershipGrant < transfer)
  assert.ok(transfer < schemaRevoke)
  assert.ok(transfer < membershipRevoke)
  assert.ok(schemaRevoke < managementMigration.toLowerCase().indexOf('commit;'))
  assert.ok(membershipRevoke < managementMigration.toLowerCase().indexOf('commit;'))
})

test('reader identity helper is private, stable, security-definer, and narrowly granted', () => {
  assert.match(identityMigration.trimStart(), /^begin;/i)
  assert.match(identityMigration.trimEnd(), /commit;$/i)
  assert.match(
    identityMigration,
    /create schema private authorization postgres/i,
  )
  assert.match(
    identityMigration,
    /create function private\.current_user_id\(\)\s+returns uuid\s+language sql\s+stable\s+security definer\s+set search_path = ''\s+as \$function\$\s+select auth\.uid\(\);\s+\$function\$/i,
  )
  assert.match(
    identityMigration,
    /revoke all on schema private from public,\s*anon,\s*authenticated,\s*service_role[\s\S]*?grant usage on schema private to lost_found_items_reader/i,
  )
  assert.doesNotMatch(
    identityMigration,
    /grant usage on schema auth\b/i,
  )
  assert.match(
    identityMigration,
    /revoke all on function private\.current_user_id\(\)\s+from public,\s*anon,\s*authenticated,\s*service_role[\s\S]*?grant execute on function private\.current_user_id\(\)\s+to lost_found_items_reader/i,
  )
  assert.doesNotMatch(
    identityMigration,
    /create or replace function public\.is_admin/i,
  )
})

test('reader-owned view and RLS identity expressions use the private helper', () => {
  const ownedProjection = identityMigration.match(
    /create or replace view public\.owned_item_reports[\s\S]*?\ncreate or replace view public\.public_item_reports/i,
  )?.[0]
  const publicProjection = identityMigration.match(
    /create or replace view public\.public_item_reports[\s\S]*?\nrevoke all on table public\.public_item_reports/i,
  )?.[0]
  assert.ok(ownedProjection, 'owned report view replacement should be defined')
  assert.ok(publicProjection, 'public report view replacement should be defined')

  for (const projection of [ownedProjection, publicProjection]) {
    assert.match(projection, /with \(security_barrier = true\)/i)
    assert.match(projection, /private\.current_user_id\(\)/i)
    assert.doesNotMatch(projection, /auth\.uid\(\)/i)
  }
  assert.match(
    identityMigration,
    /alter policy items_public_projection_read on public\.items\s+using\s*\([\s\S]*?owner_id = \(select private\.current_user_id\(\)\)[\s\S]*?or \(select public\.is_admin\(\)\)/i,
  )
  assert.doesNotMatch(
    identityMigration,
    /\b(drop|create)\s+policy\b|\b(grant|revoke)\s+select(?:\s*\([^)]*\))?\s+on table public\.(?:items|categories)\b/i,
  )
})

test('report-view grants are least-privilege and temporary owner role access is restored', () => {
  assert.match(
    identityMigration,
    /revoke all on table public\.owned_item_reports\s+from public,\s*anon,\s*authenticated;\s*grant select on table public\.owned_item_reports to authenticated/i,
  )
  assert.match(
    identityMigration,
    /revoke all on table public\.public_item_reports\s+from public,\s*anon,\s*authenticated;\s*grant select on table public\.public_item_reports to anon,\s*authenticated/i,
  )
  assert.match(
    identityMigration,
    /grant lost_found_items_reader to postgres\s+with admin false,\s*inherit false,\s*set true/i,
  )
  assert.match(identityMigration, /set role lost_found_items_reader/i)
  assert.match(identityMigration, /reset role/i)
  assert.match(
    identityMigration,
    /revoke create on schema public from lost_found_items_reader[\s\S]*?revoke lost_found_items_reader from postgres\s+granted by postgres/i,
  )
  assert.match(identityMigration, /if current_user <> 'postgres'/i)
  assert.match(identityMigration, /pg_has_role\('postgres', 'lost_found_items_reader', 'SET'\)/i)
  assert.match(identityMigration, /m\.grantor = 'postgres'::regrole/i)
  assert.match(identityMigration, /m\.grantor = 'supabase_admin'::regrole/i)
  assert.match(identityMigration, /select count\(\*\)[\s\S]*?\) <> 2/i)
  assert.match(identityMigration, /select count\(\*\)[\s\S]*?\) <> 1/i)
  assert.doesNotMatch(
    identityMigration,
    /alter view public\.(?:owned_item_reports|public_item_reports) owner|grant\s+.*\s+to\s+(?:anon|authenticated)\s+with grant option/i,
  )
})

test('report identity execute grant migration changes only the requested function permission', () => {
  assert.equal(
    identityExecuteGrantMigration.trim().replace(/\r\n/g, '\n'),
    `GRANT EXECUTE ON FUNCTION private.current_user_id()
TO anon, authenticated;`,
  )
})
