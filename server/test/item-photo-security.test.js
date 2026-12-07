import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const initialMigration = await readFile(
  new URL(
    '../../supabase/migrations/20261205160000_initial_database_foundation.sql',
    import.meta.url,
  ),
  'utf8',
)
const photoMigration = await readFile(
  new URL(
    '../../supabase/migrations/20261206120000_item_photo_lifecycle.sql',
    import.meta.url,
  ),
  'utf8',
)
const removalMigration = await readFile(
  new URL(
    '../../supabase/migrations/20261207210000_remove_valuable_items.sql',
    import.meta.url,
  ),
  'utf8',
)

test('static migration contract keeps report photos in a private constrained bucket', () => {
  assert.match(
    initialMigration,
    /'item-photos'\s*,\s*'item-photos'\s*,\s*false\s*,\s*5242880\s*,\s*array\['image\/jpeg',\s*'image\/png',\s*'image\/webp'\]/i,
  )
  assert.match(photoMigration, /^\s*begin;/i)
  assert.match(photoMigration, /commit;\s*$/i)
  assert.doesNotMatch(photoMigration, /service[_-]?role/i)
  assert.match(photoMigration, /public\.can_access_item_photo\(storage\.objects\.name\)/i)
  assert.match(photoMigration, /public\.can_manage_item_photo\(storage\.objects\.name\)/i)
  assert.match(photoMigration, /bucket_id = 'item-photos'/i)
})

test('static migration contract limits photo reads to approved reports and authorized owners/admins', () => {
  const accessHelper = photoMigration.match(
    /create or replace function public\.can_access_item_photo\(object_name text\)([\s\S]*?)revoke all on function public\.can_access_item_photo/i,
  )?.[1]
  assert.ok(accessHelper)
  assert.match(accessHelper, /security definer/i)
  assert.match(accessHelper, /set search_path = ''/i)
  assert.match(accessHelper, /i\.image_path = object_name/i)
  assert.match(accessHelper, /moderation_status = 'approved'/i)
  assert.match(accessHelper, /i\.owner_id = \(select auth\.uid\(\)\)/i)
  assert.match(accessHelper, /\(select public\.is_admin\(\)\)/i)
  assert.match(
    photoMigration,
    /grant execute on function public\.can_access_item_photo\(text\) to anon, authenticated/i,
  )

  const readPolicy = photoMigration.match(
    /create policy item_photos_report_read([\s\S]*?)create policy item_photos_valuable_owner_read/i,
  )?.[1]
  assert.ok(readPolicy)
  assert.match(readPolicy, /for select to anon, authenticated/i)
  assert.match(readPolicy, /public\.can_access_item_photo/i)
  assert.doesNotMatch(readPolicy, /from public\.items/i)
})

test('static migration contract restricts uploads, replacement, removal, and path changes to pending owners/admins', () => {
  const manageHelper = photoMigration.match(
    /create or replace function public\.can_manage_item_photo\(object_name text\)([\s\S]*?)revoke all on function public\.can_manage_item_photo/i,
  )?.[1]
  assert.ok(manageHelper)
  assert.match(manageHelper, /security definer/i)
  assert.match(manageHelper, /set search_path = ''/i)
  assert.match(manageHelper, /moderation_status = 'pending'/i)
  assert.match(manageHelper, /i\.owner_id = \(select auth\.uid\(\)\)/i)
  assert.match(manageHelper, /\(select public\.is_admin\(\)\)/i)
  assert.match(
    photoMigration,
    /grant execute on function public\.can_manage_item_photo\(text\) to authenticated/i,
  )

  const pathSetter = photoMigration.match(
    /create or replace function public\.set_item_photo_path\(([\s\S]*?)revoke all on function public\.set_item_photo_path/i,
  )?.[1]
  assert.ok(pathSetter)
  assert.match(pathSetter, /security definer/i)
  assert.match(pathSetter, /item_moderation_status <> 'pending'/i)
  assert.match(pathSetter, /item_owner_id is distinct from \(select auth\.uid\(\)\)/i)
  assert.match(pathSetter, /current_image_path is distinct from p_expected_image_path/i)
  assert.match(pathSetter, /set image_path = p_image_path/i)
  assert.doesNotMatch(pathSetter, /set\s+(?:status|moderation_status)\s*=/i)
  assert.match(
    photoMigration,
    /grant execute on function public\.set_item_photo_path\(uuid, text, text\) to authenticated/i,
  )

  assert.match(photoMigration, /drop policy if exists item_photos_insert_owner/i)
  assert.match(photoMigration, /create policy item_photos_insert_owner[\s\S]*?can_manage_item_photo/i)
  assert.match(photoMigration, /create policy item_photos_update_owner[\s\S]*?can_manage_item_photo/i)
  assert.match(photoMigration, /create policy item_photos_delete_owner[\s\S]*?can_manage_item_photo/i)
  assert.match(removalMigration, /drop policy if exists item_photos_valuable_owner_read/i)
  const reportInsertPolicy = removalMigration.match(
    /create policy item_photos_insert_owner([\s\S]*?)create policy item_photos_update_owner/i,
  )?.[1]
  const reportUpdatePolicy = removalMigration.match(
    /create policy item_photos_update_owner([\s\S]*?)create policy item_photos_delete_owner/i,
  )?.[1]
  const reportDeletePolicy = removalMigration.match(
    /create policy item_photos_delete_owner([\s\S]*?)drop policy if exists valuable_items_read_own/i,
  )?.[1]
  for (const policy of [reportInsertPolicy, reportUpdatePolicy, reportDeletePolicy]) {
    assert.ok(policy)
    assert.match(policy, /foldername\(storage\.objects\.name\).*reports/i)
    assert.match(policy, /can_manage_item_photo/i)
    assert.doesNotMatch(policy, /valuable_items|'valuable'/i)
  }
})
