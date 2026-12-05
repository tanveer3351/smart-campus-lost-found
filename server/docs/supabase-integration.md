# Supabase and Express integration

## Configuration

The backend requires these variables in `server/.env`:

| Variable | Purpose |
| --- | --- |
| `PORT` | Express listening port. |
| `CLIENT_ORIGIN` | The single allowed browser origin used by existing CORS configuration. |
| `NODE_ENV` | `development`, `test`, or `production`. |
| `SUPABASE_URL` | Supabase project URL. HTTPS is required except for local development URLs. |
| `SUPABASE_PUBLISHABLE_KEY` or `SUPABASE_ANON_KEY` | Project's public/publishable key. If both are set, the publishable key is used. |

From `server/`, copy `.env.example` to `.env`, then replace the Supabase placeholders with values from a development project:

```powershell
Copy-Item .env.example .env
```

Never put a service-role/secret key in either public-key variable. No service-role key is required or supported by this integration. `.env` is ignored by Git; `.env.example` contains placeholders only. Startup validates required values and URL shape but does not contact Supabase, so a placeholder is not proof of connectivity. The public health endpoint also does not probe Supabase.

## Client and authentication flow

- `src/config/supabase.js` creates one server-level client with the public key for `auth.getUser(token)`.
- `src/middleware/auth.middleware.js` requires a Bearer access token and asks Supabase Auth to validate it. It does not decode JWTs or trust request-supplied identity/role values.
- After successful verification, the middleware attaches only the verified user ID and email to `req.user` and creates a request-scoped Supabase client that forwards that same token as its `Authorization` header.
- Database calls through `req.supabase` therefore run with the authenticated user's claims and remain subject to PostgreSQL RLS. The client disables session persistence and token refresh; Express does not keep user sessions.
- Invalid credentials return `401`. Auth/provider transport failures return a sanitized `503`. Tokens and provider error details are not logged or returned.

## Role authorization

`src/middleware/requireRole.middleware.js` reads `profiles.role` using the request-scoped client and filters by the verified `req.user.id`. The database's self-read RLS policy allows that lookup. A `user` role from the database cannot access the admin route, even if a token contains admin-looking metadata. Missing/unknown roles fail closed with `403`; database lookup failures return a sanitized `503`.

The migration allows only `user` and `admin`; clients cannot update the role column. Assign the initial administrator using a trusted operator session after verifying the Auth UUID, as described in [database-design.md](./database-design.md). No role is accepted from a body, query parameter, or custom header.

## Protected routes

- `GET /api/v1/health` remains public and does not check Supabase connectivity.
- `GET /api/v1/auth/me` requires a valid access token. It returns verified ID/email and the caller's `full_name`, `faculty`, and database role. It omits credentials, Auth metadata, phone, and student ID.
- `GET /api/v1/admin/access-check` requires a valid token and a database profile role of `admin`.

The database Auth trigger creates a profile before signup completes and copies only string `full_name`, `student_id`, `faculty`, and `phone` values from Auth user metadata. If profile insertion fails a table constraint (including a duplicate student ID), the Auth user creation transaction fails rather than leaving an account without a profile. A migration backfills missing profiles for existing Auth users without changing existing profile records. The API continues to read the trusted profile and role from `public.profiles`; it does not use Auth metadata for authorization.

Example requests (replace the placeholder with a valid **development** user's access token):

```powershell
curl.exe -i http://localhost:3000/api/v1/auth/me `
  -H "Authorization: Bearer <access-token>"

curl.exe -i http://localhost:3000/api/v1/admin/access-check `
  -H "Authorization: Bearer <admin-access-token>"
```

The admin response confirms authorization only; it does not return database records. The endpoints are integration examples, not a full authentication or user-management API.

## Testing

Run the backend's built-in Node test suite:

```powershell
npm test
```

Tests mock Supabase Auth, profile queries, and the SDK's HTTP request. They cover missing/malformed/invalid/expired tokens, verified identity and token forwarding, ordinary/admin roles, missing profiles, invalid roles, lookup/transport failures, sanitized responses, and the unchanged public health route. They do **not** authenticate against a real Supabase project. Configure a non-production development project and test accounts separately before relying on live behavior.

`test/profile-migration.test.js` statically checks the profile trigger's metadata allowlist, error propagation, backfill idempotency, and existing self-only/ordinary-role profile grants. It does not execute the migration SQL; validate it against a local Supabase stack before applying it to a development project.

## Security and limitations

- Keep the publishable/anon key and URL in backend environment configuration, never in source control or API output. Do not configure a service-role/secret key.
- Continue to use the request-scoped client for user data. Do not replace it with a privileged client to bypass RLS.
- The database migration, not JWT metadata, is the source of role authorization. Auth user identity is only accepted after `auth.getUser` succeeds.
- Access tokens are not refreshed or persisted by this backend. The caller must send a currently valid token.
- The local tests are mocked; there is no configured Supabase project in this milestone. Real Auth, RLS, and managed Storage behavior still require development-project verification.
- The React client now uses Supabase Auth and its existing API client for `/api/v1/auth/me`. Business-specific item, claim, messaging, and admin integrations remain later milestones. Live Auth and RLS behavior still requires verification against a configured development project.
