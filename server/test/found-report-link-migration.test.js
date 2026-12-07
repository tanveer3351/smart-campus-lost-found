import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const migrationUrl = new URL(
  '../../supabase/migrations/20261207200000_link_found_reports_to_lost_reports.sql',
  import.meta.url,
)
const migration = await readFile(migrationUrl, 'utf8')

test('found-report link migration restricts and validates the relationship', () => {
  assert.match(migration.trimStart(), /^begin;/i)
  assert.match(migration.trimEnd(), /commit;$/i)
  const grants = migration.match(/\bgrant\b[\s\S]*?;/gi) ?? []
  assert.equal(grants.length, 1)
  assert.match(
    grants[0],
    /^grant insert\s*\(\s*related_lost_report_id\s*\)\s+on table public\.items to authenticated\s*;$/i,
  )
  assert.match(
    migration,
    /add column related_lost_report_id uuid\s+references public\.items\s*\(id\) on delete set null/i,
  )
  assert.match(
    migration,
    /constraint items_related_lost_report_found_only\s+check\s*\([\s\S]*?report_type = 'found'::public\.item_report_type/i,
  )
  assert.match(
    migration,
    /lost_report\.report_type = 'lost'::public\.item_report_type[\s\S]*?lost_report\.moderation_status = 'approved'::public\.item_moderation_status/i,
  )
  assert.match(
    migration,
    /before insert or update of related_lost_report_id, report_type/i,
  )
  assert.match(
    migration,
    /revoke all on function public\.validate_found_report_link\(\)\s+from public, anon, authenticated/i,
  )
  assert.doesNotMatch(
    migration,
    /\b(create|alter|drop)\s+policy\b|disable\s+row\s+level\s+security/i,
  )
})
