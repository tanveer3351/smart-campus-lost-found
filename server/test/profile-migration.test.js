import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const migrationUrl = new URL(
  '../../supabase/migrations/20261205172000_sync_auth_user_profiles.sql',
  import.meta.url,
)
const initialMigrationUrl = new URL(
  '../../supabase/migrations/20261205160000_initial_database_foundation.sql',
  import.meta.url,
)
const profileUpdateMigrationUrl = new URL(
  '../../supabase/migrations/20261205194500_allow_own_student_id_profile_updates.sql',
  import.meta.url,
)
const [migration, initialMigration, profileUpdateMigration] = await Promise.all([
  readFile(migrationUrl, 'utf8'),
  readFile(initialMigrationUrl, 'utf8'),
  readFile(profileUpdateMigrationUrl, 'utf8'),
])

function extractProfileTriggerFunction(sql) {
  const match = sql.match(
    /create or replace function public\.create_profile_for_auth_user\(\)([\s\S]*?)\$\$;/i,
  )
  assert.ok(match, 'profile trigger function should be defined')
  return match[1]
}

test('Auth trigger copies only supported string metadata and never swallows insert failures', () => {
  const trigger = extractProfileTriggerFunction(migration)

  assert.match(trigger, /security definer/i)
  assert.match(trigger, /set search_path\s*=\s*''/i)
  assert.match(
    trigger,
    /insert into public\.profiles\s*\(id,\s*full_name,\s*student_id,\s*faculty,\s*phone\)/i,
  )

  for (const key of ['full_name', 'student_id', 'faculty', 'phone']) {
    assert.match(trigger, new RegExp(`jsonb_typeof\\(new\\.raw_user_meta_data -> '${key}'\\) = 'string'`, 'i'))
    assert.match(trigger, new RegExp(`new\\.raw_user_meta_data ->> '${key}'`, 'i'))
  }

  assert.doesNotMatch(trigger, /raw_user_meta_data\s*->>?\s*'role'/i)
  assert.doesNotMatch(trigger, /exception\s+when/i)
  assert.match(trigger, /on conflict\s*\(id\)\s*do nothing/i)
  assert.match(migration, /revoke all on function public\.create_profile_for_auth_user\(\)\s+from public,\s*anon,\s*authenticated/i)
})

test('backfill inserts only missing profiles and does not overwrite existing rows', () => {
  const backfillStart = migration.lastIndexOf('insert into public.profiles')
  assert.notEqual(backfillStart, -1, 'profile backfill insert should exist')
  const backfill = migration.slice(backfillStart)

  assert.match(backfill, /from auth\.users as u/i)
  assert.match(backfill, /where not exists\s*\([\s\S]*?from public\.profiles as p[\s\S]*?where p\.id = u\.id/i)
  assert.match(backfill, /on conflict\s*\(id\)\s*do nothing/i)
  assert.doesNotMatch(backfill, /do update/i)
  assert.doesNotMatch(backfill, /update\s+public\.profiles/i)
  assert.doesNotMatch(backfill, /raw_user_meta_data\s*->>?\s*'role'/i)
})

test('existing profile policies still restrict inserts to self with the ordinary role', () => {
  assert.match(
    initialMigration,
    /create policy profiles_insert_self[\s\S]*?with check \(id = \(select auth\.uid\(\)\) and role = 'user'::public\.profile_role\)/i,
  )
  assert.match(
    initialMigration,
    /grant insert \(id, full_name, student_id, faculty, phone\) on table public\.profiles to authenticated/i,
  )
  assert.doesNotMatch(
    initialMigration,
    /grant (?:insert|update)[^;]*\brole\b[^;]*on table public\.profiles/i,
  )
})

test('student ID updates are granted without widening self-only RLS or privileged columns', () => {
  assert.match(
    initialMigration,
    /create policy profiles_update_self[\s\S]*?using \(id = \(select auth\.uid\(\)\)\)\s*with check \(id = \(select auth\.uid\(\)\)\)/i,
  )
  assert.match(
    initialMigration,
    /grant update \(full_name, faculty, phone\) on table public\.profiles to authenticated/i,
  )
  assert.match(
    profileUpdateMigration,
    /grant update \(student_id\) on table public\.profiles to authenticated/i,
  )
  assert.doesNotMatch(
    profileUpdateMigration,
    /grant update on table public\.profiles|grant update \([^)]*\b(?:id|role)\b/i,
  )
})
