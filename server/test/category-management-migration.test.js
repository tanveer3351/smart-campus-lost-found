import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import {
  parseCreateAdminCategoryBody,
  parseUpdateAdminCategoryBody,
} from '../src/utils/categoryValidation.js'

const migration = await readFile(
  new URL(
    '../../supabase/migrations/20261207221000_admin_category_management.sql',
    import.meta.url,
  ),
  'utf8',
)
const foundationMigration = await readFile(
  new URL(
    '../../supabase/migrations/20261205160000_initial_database_foundation.sql',
    import.meta.url,
  ),
  'utf8',
)
const moderationMigration = await readFile(
  new URL(
    '../../supabase/migrations/20261207130000_claims_recovery_moderation.sql',
    import.meta.url,
  ),
  'utf8',
)

test('category inputs are trimmed, bounded, and reject privileged fields', () => {
  assert.deepEqual(parseCreateAdminCategoryBody({ name: '  Technology  ' }), {
    value: { name: 'Technology' },
  })
  assert.ok(parseCreateAdminCategoryBody({ name: 'x'.repeat(41) }).error)
  assert.ok(parseCreateAdminCategoryBody({ name: 'Technology', role: 'admin' }).error)
  assert.deepEqual(
    parseUpdateAdminCategoryBody({ name: 'Technology', isActive: false }),
    { value: { name: 'Technology', isActive: false } },
  )
  assert.ok(
    parseUpdateAdminCategoryBody({
      name: 'Technology',
      isActive: false,
      role: 'admin',
    }).error,
  )
})

test('category RPCs authorize from auth.uid and the database profile role', () => {
  assert.match(migration.trimStart(), /^begin;/i)
  assert.match(migration.trimEnd(), /commit;$/i)
  for (const [functionName, signature] of [
    ['create_admin_category', 'p_name text'],
    ['update_admin_category', 'p_category_id uuid, p_name text, p_is_active boolean'],
  ]) {
    const functionBody = migration.match(
      new RegExp(
        `create function public\\.${functionName}\\([\\s\\S]*?\\$\\$;`,
        'i',
      ),
    )?.[0]
    assert.ok(functionBody, `${functionName} is defined`)
    assert.match(functionBody, /security definer\s+set search_path = ''/i)
    assert.match(functionBody, /auth\.uid\(\)/i)
    assert.match(functionBody, /public\.is_admin\(\)/i)
    assert.match(functionBody, /actor_id is null or coalesce\(public\.is_admin\(\), false\) is not true/i)
    assert.match(functionBody, new RegExp(signature.replace(/\s+/g, '\\s+'), 'i'))
  }
  assert.match(
    foundationMigration,
    /create or replace function public\.is_admin\(\)[\s\S]*?select exists \([\s\S]*?p\.id = \(select auth\.uid\(\)\)[\s\S]*?p\.role = 'admin'::public\.profile_role/i,
  )
  assert.doesNotMatch(migration, /request\.jwt|auth\.jwt|current_setting/i)
})

test('category RPC ownership and execute grants stay narrowly scoped', () => {
  assert.match(
    migration,
    /alter function public\.create_admin_category\(text\) owner to postgres/i,
  )
  assert.match(
    migration,
    /alter function public\.update_admin_category\(uuid, text, boolean\) owner to postgres/i,
  )
  assert.match(
    migration,
    /revoke all on function public\.create_admin_category\(text\)\s+from public, anon, authenticated/i,
  )
  assert.match(
    migration,
    /revoke all on function public\.update_admin_category\(uuid, text, boolean\)\s+from public, anon, authenticated/i,
  )
  assert.match(
    migration,
    /grant execute on function public\.create_admin_category\(text\) to authenticated/i,
  )
  assert.match(
    migration,
    /grant execute on function public\.update_admin_category\(uuid, text, boolean\)\s+to authenticated/i,
  )
  assert.doesNotMatch(migration, /grant execute[^;]*\bto anon/i)
  assert.doesNotMatch(migration, /create policy|alter policy|disable row level security/i)
})

test('category updates lock one row and write permitted audit actions atomically', () => {
  const updateBody = migration.match(
    /create function public\.update_admin_category\([\s\S]*?\$\$;/i,
  )?.[0]
  assert.ok(updateBody)
  assert.match(updateBody, /where category\.id = p_category_id\s+for update/i)
  assert.match(updateBody, /insert into public\.admin_activity_logs/i)
  assert.match(updateBody, /'category_deactivated'/i)
  assert.match(updateBody, /'category_updated'/i)
  assert.match(migration, /insert into public\.admin_activity_logs/i)
  assert.match(
    foundationMigration,
    /target_type text not null check \(target_type in \('item', 'claim', 'category'\)\)/i,
  )
  assert.match(
    moderationMigration,
    /'category_created'[\s\S]*?'category_updated'[\s\S]*?'category_deactivated'/i,
  )
  assert.doesNotMatch(migration, /drop trigger|disable trigger|disable row level security/i)
})
