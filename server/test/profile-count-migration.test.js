import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const migrationUrl = new URL(
  '../../supabase/migrations/20261207190000_service_role_profile_count_select.sql',
  import.meta.url,
)
const migration = await readFile(migrationUrl, 'utf8')

test('service-role profile count migration grants only id and role', () => {
  assert.match(migration.trimStart(), /^begin;/i)
  assert.match(migration.trimEnd(), /commit;$/i)

  const grants = migration.match(/\bgrant\b[\s\S]*?;/gi) ?? []
  assert.equal(grants.length, 1)
  assert.match(
    grants[0],
    /^grant\s+select\s*\(\s*id\s*,\s*role\s*\)\s+on\s+table\s+public\.profiles\s+to\s+service_role\s*;$/i,
  )
  assert.doesNotMatch(
    migration,
    /\b(create|alter|drop)\s+policy\b|disable\s+row\s+level\s+security/i,
  )
})
