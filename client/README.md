# Smart Campus Lost & Found React Client

Run the frontend locally:

```powershell
Set-Location client
npm install
Copy-Item .env.example .env
npm run dev
```

The client uses `VITE_API_BASE_URL` as the backend API base URL. The default development value is `http://localhost:3000/api/v1`, matching the Express server's default port. Set the same variable to your deployed HTTPS API base URL before building for production; do not put credentials or Supabase keys in Vite environment variables.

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

Configure the backend's Supabase URL and public key in `server/.env` to test authenticated endpoints. The backend health endpoint does not require Supabase connectivity; protected endpoints require a valid access token. Frontend login and registration remain prototypes, and no token provider is registered by default.

The shared API client is in `src/services/api/`, with public exports from `src/services/api/index.js`. It unwraps the Express `{ success, message, data }` response envelope, uses `ApiError` for consistent HTTP/network failures, and accepts an access-token provider through `setAccessTokenProvider` when authentication is implemented later. No token is stored by this layer.

`authService.js` and `adminService.js` call only the backend's existing `/auth/me` and `/admin/access-check` endpoints. Item, claims, categories, valuable-item, notification, and conversation services are deferred until their business API endpoints exist; existing pages continue to use prototype data.

`useApiRequest` provides loading, data, error, refetch, and cancellation behavior for future API-driven views. Its request callback should be memoized with `useCallback` so it does not restart on every render.

Run the focused API-client tests with `npm test` from `client/`. The test suite uses mocked Fetch responses; it does not contact a Supabase project.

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
