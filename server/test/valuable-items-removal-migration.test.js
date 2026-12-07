import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const migration = await readFile(
  new URL(
    '../../supabase/migrations/20261207210000_remove_valuable_items.sql',
    import.meta.url,
  ),
  'utf8',
)

test('removes valuable-item database objects without dropping shared photo infrastructure', () => {
  assert.match(migration.trimStart(), /^begin;/i)
  assert.match(migration.trimEnd(), /commit;$/i)
  assert.match(migration, /drop table if exists public\.valuable_items/i)
  for (const object of [
    'valuable_items_read_own',
    'valuable_items_insert_own',
    'valuable_items_update_own',
    'valuable_items_delete_own',
    'item_photos_valuable_owner_read',
  ]) {
    assert.match(migration, new RegExp(`drop policy if exists ${object}`, 'i'))
  }
  for (const trigger of [
    'valuable_items_prepare_insert',
    'valuable_items_protect_update',
    'valuable_items_set_updated_at',
  ]) {
    assert.match(migration, new RegExp(`drop trigger if exists ${trigger}`, 'i'))
  }
  for (const fn of [
    'prepare_valuable_item_insert',
    'protect_valuable_item_update',
  ]) {
    assert.match(migration, new RegExp(`drop function if exists public\\.${fn}\\(\\)`, 'i'))
  }
  assert.doesNotMatch(migration, /drop function[^;]*set_updated_at/i)
  assert.doesNotMatch(migration, /drop (?:table|policy)[^;]*(?:public\.items|item_photos_report_read)/i)
  assert.doesNotMatch(migration, /storage\.buckets|drop bucket/i)
})
