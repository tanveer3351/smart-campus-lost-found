# Smart Campus Lost & Found React Client

Run the frontend locally:

```powershell
Set-Location client
npm install
Copy-Item .env.example .env
npm run dev
```

The client uses `VITE_API_BASE_URL` as the backend API base URL. The example value `http://localhost:3000/api/v1` matches `PORT=3000` in `server/.env.example`. If the server's `PORT` changes, update the frontend URL to the same port. Set the value to your deployed HTTPS API base URL before building for production.

## Running the frontend and backend together

Use separate terminals:

```powershell
cd server
npm install
Copy-Item .env.example .env
npm run dev
```

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

Configure `server/.env` with the development project's URL and public key for backend Auth verification. Configure `client/.env` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`) for frontend Auth. The browser only needs the public key; never put a service-role key or other backend secret in a `VITE_` variable. The backend health endpoint does not require Supabase connectivity.

The shared API client is in `src/services/api/`, with public exports from `src/services/api/index.js`. It unwraps the Express `{ success, message, data }` response envelope and uses `ApiError` for consistent HTTP/network failures. `AuthProvider` registers the current Supabase session token with the existing token provider; the API client itself does not store tokens.

`authService.js` and `adminService.js` call only the backend's existing `/auth/me` and `/admin/access-check` endpoints. Item, claims, categories, valuable-item, notification, and conversation services are deferred until their business API endpoints exist; existing pages continue to use prototype data.

The current React login identifier is email plus password. The original static `login.html` used a Campus ID form field but contained no authentication handler or Campus-ID-to-email mapping. Campus ID login should remain deferred until a verified lookup feature is implemented; no mapping is inferred by the frontend.

## Supabase Auth setup

1. In a development Supabase project, enable the Email provider under **Authentication → Sign In / Providers**. Choose whether email confirmation is required; the registration page supports either a returned session or a confirmation-email step.
2. Copy the project URL and its publishable key (or legacy anon key) into `client/.env`. Use the same project URL and public key in `server/.env` for Express token verification. Do not copy any service-role/secret key into the frontend.
3. Under **Authentication → URL Configuration**, set the Site URL to the frontend origin (default `http://localhost:5173`) and add the exact origin you browse from to Redirect URLs. Registration returns to `window.location.origin` (for example, `http://localhost:5173` or `http://127.0.0.1:5173`); add the deployed frontend origin to both settings when deploying.
4. Ensure the backend `CLIENT_ORIGIN` matches the frontend origin and `VITE_API_BASE_URL` matches the backend's configured `PORT`.

The `on_auth_user_created` trigger creates exactly one `profiles` row and copies only string `full_name`, `student_id`, `faculty`, and optional `phone` values from registration metadata. It ignores all other metadata, including role, and the database assigns the default `user` role. Profile insertion errors abort Auth user creation, so a successful signup cannot leave an account without its required profile. A migration backfills only profiles that are missing and does not overwrite existing profile data. Existing Auth metadata that violates profile constraints must be resolved before applying that migration. `/api/v1/auth/me` remains the source of frontend profile and role information; user metadata is never used for authorization.

`AuthProvider` restores the Supabase session and listens for auth changes. Its token-provider callback reads the latest in-memory session, and protected `/auth/me` requests use the existing API client. The context exposes profile role data from the backend but this milestone adds no role-based route guards.

Auth tests use mocked Supabase clients and `/auth/me` responses. Live sign-up, confirmation links, session persistence across a browser reload, and the dashboard URL settings still require a configured development Supabase project.

`useApiRequest` provides loading, data, error, refetch, and cancellation behavior for future API-driven views. Its request callback should be memoized with `useCallback` so it does not restart on every render.

Run the API and authentication tests with `npm test` from `client/`. They use mocked Fetch responses, Auth clients, and `/auth/me` responses; they do not contact a Supabase project.

- `src/components/layout/` - shared page layout components.
- `src/components/common/` - reusable shared UI components.
- `src/components/home/` - home page components.
- `src/components/items/` - lost and found item components.
- `src/components/forms/` - reporting and input form components.
- `src/components/dashboard/` - user dashboard components.
- `src/components/admin/` - admin interface components.
- `src/pages/public/` - public-facing pages.
- `src/pages/auth/` - login and registration pages.
- `src/pages/user/` - authenticated user pages.
- `src/pages/admin/` - administrator pages.
- `src/routes/` - application route definitions.
- `src/hooks/` - reusable React hooks.
- `src/context/` - React context providers and state.
- `src/services/` - API and external service integrations.
- `src/data/` - static or mock application data.
- `src/utils/` - shared helper functions.
- `src/styles/` - future shared styles.
- `src/assets/` - imported images and other assets.
- `public/images/` - public image assets.
