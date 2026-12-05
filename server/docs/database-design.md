# Database design and security foundation

## Architecture

Supabase Auth owns credentials and authenticated identities. The `public` schema stores application records, and Supabase Storage keeps uploaded images in a private bucket. The Express 5 backend remains independent; this milestone does not connect it or the React application to Supabase.

The UI currently uses sample records. Its registration form, report forms, valuable-item registry, admin pages, and status labels inform the fields below. The Messages page is only a local support-request prototype, and Potential Matches has no matching data or service. The database includes conversation/message records because those are explicit application entities, but it does not add match tables or matching infrastructure.

## Tables and relationships

| Table | Responsibility |
| --- | --- |
| `profiles` | Public-app profile fields linked one-to-one to `auth.users`; contains the protected `user`/`admin` role. |
| `categories` | Shared category options, active flag, and admin-managed names/slugs. Seeded with the nine current form categories. |
| `items` | Lost/found reports, public listing details, category, occurrence date/time, condition, optional photo path, lifecycle status, and moderation state. |
| `item_private_details` | Owner/admin-only unique identifier and contact preference, kept outside publicly readable listings. |
| `claims` | A claimant's private claim details and review status for a found item. |
| `conversations` | At most one conversation per claim. Participants are derived from the claimant and the owner of the claimed item, avoiding duplicate participant identities. |
| `messages` | Immutable message records in a conversation. |
| `notifications` | User-specific notification data and read timestamp. Creation is reserved for trusted server-side code. |
| `admin_activity_logs` | Append-only administrative action records. `target_type`/`target_id` are polymorphic so history survives target removal. |
| `valuable_items` | Separate, private personal valuable-item register (including QR reference, optional identifier, and photo). It is not a lost/found report. |

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "id"
  PROFILES ||--o{ ITEMS : owns
  CATEGORIES ||--o{ ITEMS : classifies
  ITEMS ||--o| ITEM_PRIVATE_DETAILS : protects
  PROFILES ||--o{ CLAIMS : submits
  ITEMS ||--o{ CLAIMS : receives
  CLAIMS ||--o| CONVERSATIONS : discusses
  CONVERSATIONS ||--o{ MESSAGES : contains
  PROFILES ||--o{ NOTIFICATIONS : receives
  PROFILES ||--o{ ADMIN_ACTIVITY_LOGS : acts
  PROFILES ||--o{ VALUABLE_ITEMS : registers
  CATEGORIES ||--o{ VALUABLE_ITEMS : classifies
```

### Important constraints and indexes

- UUID primary keys use `gen_random_uuid()` where appropriate. Profiles use the Auth UUID as their primary/foreign key.
- Roles are `user` and `admin`; new profiles default to `user`. User-controlled profile columns exclude role and student ID updates.
- Item lifecycle values are `pending`, `matched`, `resolved`, `unclaimed`, and `claimed`. A check prevents lost/found-incompatible states; new found reports start `unclaimed`, while lost reports start `pending`.
- Moderation is separate: `pending`, `approved`, `flagged`, `in_review`, or `hidden`. Only approved reports are visible to the public. Users cannot edit lifecycle or moderation fields.
- Report unique identifiers and contact preferences are stored in the one-to-one `item_private_details` table, not the public-readable listing row. Only the report owner and an administrator can read those values.
- Claim statuses correspond to the UI examples: `pending`, `under_review`, `needs_information`, `approved`, and `rejected`.
- Categories have unique slugs and case-insensitive unique names. Foreign keys preserve used categories (deactivate rather than delete).
- `items` and `claims` validate required text and lengths. Found-item condition choices match the report form; contact preference matches its platform/email/phone options.
- Relevant indexes cover owner history, public item browsing, category/type filters, location, claim ownership/status, conversation message chronology, unread notifications, and admin log chronology.
- Updated timestamps are database-maintained for mutable profile, category, item, private-item-detail, claim, and valuable-item rows.

## Profiles, roles, and permissions

The `on_auth_user_created` security-definer trigger uses an empty search path and creates one profile for each Auth user. It copies only string values from the allowlisted `full_name`, `student_id`, `faculty`, and `phone` keys in `raw_user_meta_data`, trims whitespace, and treats empty strings as null. It ignores all other metadata, including `role`; the profile's role is always supplied by the database default (`user`). The trigger does not catch profile insertion errors, so a failed insert aborts the Auth user insert instead of leaving a successfully registered user without a profile.

The profile-sync migration also backfills only Auth users whose profile ID is absent. Existing profiles are not updated. Both the trigger and backfill use `ON CONFLICT (id) DO NOTHING` to avoid duplicate profiles. Existing metadata that violates a profile length constraint or the unique `student_id` constraint will fail the migration rather than be silently truncated or overwrite another profile; resolve those data conflicts before retrying. Auth user metadata is user-controlled and is not an authorization source.

The existing profile RLS and grants remain unchanged: authenticated users can insert only a profile for their own Auth UUID with the ordinary role, and role is not granted for client insert/update. Administrators are assigned only through a trusted operator-controlled SQL session after confirming the Auth UUID; never use client metadata or a browser call for promotion.

Credentials and Auth secrets remain in Supabase Auth and are not copied into profiles. The UI collects student ID, faculty, phone, and full name; student ID uniqueness is enforced, but campus affiliation is not verified by this schema. Profile reads are self/admin only, and the item table's column grants omit `owner_id`. No user-facing contact values or private identifiers are included in public item fields. Treat photo paths as opaque storage references; their ownership-scoped path contains a UUID but no profile contact information.

## RLS summary

RLS is enabled on all ten application tables. The `SECURITY DEFINER` helpers (`is_admin`, `is_item_owner`, `can_claim_item`, `is_claim_participant`, and `can_send_message`) use a fixed empty search path and are executable only by `authenticated`. They return narrow booleans rather than exposing protected rows and avoid recursive policies when a rule needs to check an item owner or conversation participant.

- Profiles: read and update permitted profile fields for self; administrators can read profiles. Role changes are not available through authenticated table grants.
- Categories: anyone can read active categories; only admins can view inactive categories and insert/update categories.
- Items: anon/authenticated users can read approved listings; owners can read their own pending/hidden reports; admins can read all. Insert identity and review fields are set by the database. A trigger blocks owner changes, non-admin lifecycle/moderation changes, and cross-owner photo paths. Owners can update their own reports and delete only their own pending-moderation reports; admins can moderate.
- Private item details: only an item's owner or an administrator can read or edit its identifier/contact preference.
- Claims: claimant, related found-item owner, and admin can read; authenticated users can submit only for another user's approved found item. Only the item owner/admin can update claim review state; claimants can delete only their own pending claim.
- Conversations/messages: conversation access is derived from the corresponding claim and item owner. Only those two users may create/read a conversation or read/send its messages. Rejected claims cannot start conversations or receive new messages. Message update/delete is not granted.
- Notifications: users can read their own and update only the read timestamp. No client role can insert notifications.
- Admin logs: administrators can read and append records attributed to themselves. There are no update/delete grants or policies; ordinary users cannot read/write them.
- Valuable items: only the owner can read, insert, update, or delete their records; the identifier and photos are not publicly readable.
- No service-role key, RLS bypass, or production project connection is included.

The helper and trigger functions use schema-qualified objects and fixed search paths. `auth.uid()` is the source of user identity. Authenticated-table grants are explicitly revoked and re-granted by column/operation where practical; RLS further limits rows. In particular, item SELECT grants omit `owner_id`, while the RLS policies still enforce ownership.

## Storage strategy

- Bucket: `item-photos`, private, 5 MiB maximum per object.
- Allowed formats: JPEG, PNG, and WebP, matching both report and valuable-item upload forms.
- Path layout: `<auth-user-uuid>/reports/<item-uuid>/<filename>` or `<auth-user-uuid>/valuable/<valuable-item-uuid>/<filename>`.
- Upload requires an existing owned item/valuable-item record and an ownership-matching path. The database validates photo-path ownership on both insert and update; the corresponding record stores the exact object path.
- Report photos may be read publicly only when the linked report is approved; the owner and an admin can read report photos before approval. Valuable-item photos are owner-only. Deletes and replacements are limited to the path owner.
- The bucket limit and MIME allowlist are configured in the migration. Enforce them again in the Storage dashboard if the bucket already exists; client-side checks are not a security boundary. Do not store data URLs or credentials in the database.

## Applying and operating migrations

The ordered migrations are `supabase/migrations/20261205160000_initial_database_foundation.sql` and `supabase/migrations/20261205172000_sync_auth_user_profiles.sql`. With the Supabase CLI installed and a local Supabase stack running, apply them using:

```powershell
supabase start
supabase db reset
```

For a linked non-production project, use the project's approved deployment process (for example `supabase db push`) only after reviewing the target and migration. This work did not link to, connect to, or modify any Supabase project. Do not use a production project for local validation.

Manual setup after creating a project:

1. Review the Auth provider, signup policies, email verification, and allowed campus domains in the Supabase dashboard; domain/student ID validation is not implemented here.
2. Apply the migration to the intended development project, and inspect that the `item-photos` bucket is private with the configured 5 MiB and MIME limits.
3. Assign the initial admin role in the trusted SQL editor using the Auth user's UUID, for example:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = '<verified-auth-user-uuid>';
   ```

4. Confirm no client-facing process has a service-role key. Later backend work should forward authenticated user context or use narrow, audited server-side operations; never put service-role credentials in React.
5. Before enabling uploads, make item/valuable-item rows first, then upload into the owner-scoped path and set the record's matching `image_path`/`photo_path`. The UI is not wired to this flow yet.

## Assumptions and limitations

- The current source provides nine categories, report fields, condition/contact-preference choices, claim labels, moderation examples, and a 5 MiB image limit. The seeded categories reflect those options; admin changes do not dynamically edit frontend constants yet.
- Valuable registrations have different ownership/lifecycle from lost/found reports, so `valuable_items` is separate rather than an `is_valuable` flag on `items`.
- The current Messages page saves local support requests only. Conversations/messages model the explicitly requested future claim communication but do not implement support requests or real-time delivery.
- Potential matching is not implemented and no match table/function is introduced.
- Activity-log target IDs are polymorphic and intentionally not foreign keys so audit history survives target deletion. Administrative rows are append-only for API roles, but a future moderation workflow should write the state change and log atomically (for example through a narrowly scoped database function).
- Profile phone and campus ID are private by RLS; student ID is unique but not independently verified. Public reports disclose their location, description, category, and approved photo, so users should not include secret identifying details in public report text.
- Conversation/message access is limited to the claimant and found-item owner; administrators do not receive blanket access to private message bodies.
- The Supabase CLI and local Supabase environment are unavailable. The initial database-foundation migration was previously applied to an ephemeral PGlite PostgreSQL engine with minimal mock `auth` and `storage` schemas; smoke checks covered profile self-promotion and the listed RLS/Storage boundaries. This is not a Supabase stack and does not verify managed Auth triggers, Storage API behavior, or deployment compatibility. The profile-sync migration has only static migration-contract tests and has not been executed against PostgreSQL or Supabase. Neither migration nor RLS has been tested against a running Supabase environment.
