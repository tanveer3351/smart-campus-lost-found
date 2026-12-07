import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const migrationUrl = new URL(
  '../../supabase/migrations/20261207130000_claims_recovery_moderation.sql',
  import.meta.url,
)
const autoApprovalMigrationUrl = new URL(
  '../../supabase/migrations/20261207220000_admin_report_auto_approval.sql',
  import.meta.url,
)
const [migration, autoApprovalMigration] = await Promise.all([
  readFile(migrationUrl, 'utf8'),
  readFile(autoApprovalMigrationUrl, 'utf8'),
])

function functionBody(name, source = migration) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = source.match(
    new RegExp(
      `create or replace function public\\.${escapedName}\\([\\s\\S]*?\\n\\$\\$;`,
      'i',
    ),
  )
  assert.ok(match, `Expected migration function ${name} to exist`)
  return match[0]
}

test('claims migration is additive and transaction-wrapped', () => {
  assert.match(migration.trimStart(), /^begin;/i)
  assert.match(migration.trimEnd(), /commit;$/i)
  assert.match(
    migration,
    /revoke insert,\s*update on table public\.claims\s+from public,\s*anon,\s*authenticated/i,
  )
  assert.match(
    migration,
    /grant select,\s*delete on table public\.claims to authenticated/i,
  )
  assert.match(
    migration,
    /create policy claims_delete_own_open[\s\S]*?claimant_id = \(select auth\.uid\(\)\)[\s\S]*?status in \([\s\S]*?'pending'::public\.claim_status[\s\S]*?'needs_information'::public\.claim_status/i,
  )
})

test('report edits retain only editable columns and do not grant lifecycle changes', () => {
  assert.match(
    migration,
    /revoke update on table public\.items from public,\s*anon,\s*authenticated/i,
  )
  const grant = migration.match(
    /grant update\s*\(([\s\S]*?)\)\s*on table public\.items to authenticated/i,
  )
  assert.ok(grant, 'Expected a column-scoped report update grant')
  assert.deepEqual(
    grant[1]
      .split(',')
      .map((column) => column.trim())
      .sort(),
    [
      'brand',
      'category_id',
      'color',
      'description',
      'item_condition',
      'keywords',
      'location',
      'occurrence_date',
      'time_range',
      'title',
    ].sort(),
  )
  assert.doesNotMatch(grant[1], /\b(owner_id|status|moderation_status|image_path)\b/i)
})

test('claim RPCs derive identity from JWT claims and serialize eligibility checks', () => {
  const submit = functionBody('submit_item_claim')
  assert.match(submit, /actor_id uuid := auth\.uid\(\)/i)
  assert.match(submit, /for update of i/i)
  assert.match(submit, /item_report_type <> 'found'/i)
  assert.match(submit, /item_status <> 'unclaimed'/i)
  assert.match(submit, /item_moderation_status <> 'approved'/i)
  assert.match(submit, /item_owner_id = actor_id/i)
  assert.match(submit, /c\.claimant_id = actor_id[\s\S]*?c\.status <> 'rejected'/i)
  assert.match(submit, /insert into public\.claims \(item_id, claimant_id, details\)[\s\S]*?actor_id/i)
  assert.match(
    migration,
    /grant execute on function public\.submit_item_claim\(uuid, text\)\s+to authenticated/i,
  )
  assert.match(
    migration,
    /revoke all on function public\.submit_item_claim\(uuid, text\)\s+from public,\s*anon,\s*authenticated/i,
  )
})

test('claim decisions are admin-only, locked, audited, and reject competing claims', () => {
  const review = functionBody('review_item_claim')
  assert.match(review, /actor_id is null or not public\.is_admin\(\)/i)
  assert.match(review, /p_decision is null or p_decision not in/i)
  assert.match(review, /from public\.items as i[\s\S]*?for update/i)
  assert.match(review, /item_owner_id = actor_id/i)
  assert.match(review, /from public\.claims as c[\s\S]*?for update/i)
  assert.match(review, /set status = 'claimed'::public\.item_status/i)
  assert.match(review, /set status = 'rejected'::public\.claim_status[\s\S]*?where item_id = target_item_id/i)
  assert.match(review, /insert into public\.admin_activity_logs/i)
  assert.match(review, /'claim_status_changed'/i)

  const completion = functionBody('complete_item_recovery')
  assert.match(completion, /actor_id is null or not public\.is_admin\(\)/i)
  assert.match(completion, /current_claim_status <> 'approved'/i)
  assert.match(completion, /current_item_status <> 'claimed'/i)
  assert.match(completion, /item_owner_id = actor_id/i)
  assert.match(completion, /set status = 'resolved'::public\.item_status/i)
  assert.match(completion, /'recovery_completed'/i)
})

test('claimant response trigger only permits the requested-information transition', () => {
  assert.match(
    migration,
    /old\.claimant_id = \(select auth\.uid\(\)\)[\s\S]*?old\.status = 'needs_information'::public\.claim_status[\s\S]*?new\.status = 'pending'::public\.claim_status[\s\S]*?new\.details is distinct from old\.details/i,
  )
  const response = functionBody('respond_to_claim_request')
  assert.match(response, /existing_details = btrim\(p_details\)/i)
  assert.match(response, /current_status <> 'needs_information'/i)
  assert.match(response, /for update/i)
})

test('moderation cannot approve arbitrary states and maps rejection to hidden', () => {
  const moderation = functionBody('moderate_item_report')
  assert.match(moderation, /actor_id is null or not public\.is_admin\(\)/i)
  assert.match(moderation, /p_decision is null or p_decision not in/i)
  assert.match(moderation, /current_moderation_status not in/i)
  assert.match(moderation, /item_owner_id = actor_id/i)
  assert.match(moderation, /'approved'::public\.item_moderation_status[\s\S]*?'hidden'::public\.item_moderation_status/i)
  assert.match(moderation, /'report_approved'/i)
  assert.match(moderation, /'report_rejected'/i)
  assert.match(moderation, /insert into public\.admin_activity_logs/i)
})

test('admin auto-approval is owner-scoped, pending-only, and atomically audited', () => {
  const approval = functionBody(
    'approve_own_admin_item_report',
    autoApprovalMigration,
  )

  assert.match(autoApprovalMigration.trimStart(), /^begin;/i)
  assert.match(autoApprovalMigration.trimEnd(), /commit;$/i)
  assert.match(
    autoApprovalMigration,
    /alter function public\.approve_own_admin_item_report\(uuid\)\s+owner to postgres/i,
  )
  assert.match(approval, /security definer/i)
  assert.match(approval, /set search_path\s*=\s*''/i)
  assert.match(approval, /actor_id uuid := auth\.uid\(\)/i)
  assert.match(approval, /actor_id is null or not public\.is_admin\(\)/i)
  assert.match(approval, /from public\.items as i[\s\S]*?for update/i)
  assert.match(approval, /item_owner_id <> actor_id/i)
  assert.match(
    approval,
    /current_moderation_status <> 'pending'::public\.item_moderation_status/i,
  )
  assert.match(
    approval,
    /set moderation_status = 'approved'::public\.item_moderation_status/i,
  )
  assert.match(
    approval,
    /insert into public\.admin_activity_logs[\s\S]*?values\s*\(\s*actor_id,\s*'report_approved',\s*'item',\s*p_item_id[\s\S]*?now_at/i,
  )
  assert.doesNotMatch(autoApprovalMigration, /create policy|grant update on table/i)
  assert.match(
    autoApprovalMigration,
    /revoke all on function public\.approve_own_admin_item_report\(uuid\)\s+from public,\s*anon,\s*authenticated/i,
  )
  assert.match(
    autoApprovalMigration,
    /grant execute on function public\.approve_own_admin_item_report\(uuid\)\s+to authenticated/i,
  )
})

test('privileged workflow RPCs are not executable by anonymous or public roles', () => {
  for (const signature of [
    'submit_item_claim(uuid, text)',
    'respond_to_claim_request(uuid, text)',
    'review_item_claim(uuid, public.claim_status, text)',
    'complete_item_recovery(uuid)',
    'moderate_item_report(uuid, text, text)',
  ]) {
    const escaped = signature.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    assert.match(
      migration,
      new RegExp(
        `revoke all on function public\\.${escaped}\\s+from public,\\s*anon,\\s*authenticated`,
        'i',
      ),
    )
    assert.match(
      migration,
      new RegExp(
        `grant execute on function public\\.${escaped}\\s+to authenticated`,
        'i',
      ),
    )
  }
})

test('the existing moderator decision RPC still rejects self-moderation', () => {
  const moderation = functionBody('moderate_item_report')
  assert.match(moderation, /item_owner_id = actor_id/i)
  assert.match(moderation, /insert into public\.admin_activity_logs/i)
})
