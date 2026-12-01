# Guarded Chat frontend

React (Vite) frontend for the Express chat backend. It only talks to Express; the FastAPI guard key never reaches the browser.

## Run

```bash
cd frontend
cp .env.example .env      # VITE_API_URL=http://localhost:5000
npm install
npm run dev               # http://localhost:5173 (port is fixed: Express CORS allows only this origin)
```

Start Express (`npm start` in the backend folder) and the FastAPI guard first.

## Structure

- `src/services/` all API calls (`apiClient`, `authApi`, `chatApi`, `adminApi`)
- `src/context/` auth (cookie session) and theme
- `src/routes/guards.jsx` protected, public-only and admin routes
- `src/pages/` AuthPage, Chat, InputGuard, NeedsBackend (Output Scanner, Red Team)
- `src/components/` UI kit and chat components

## Notes

- Auth uses the HTTP-only cookie. Nothing secret is stored in the browser (only the theme preference).
- Admin status is detected by calling `/admin/stats/summary` (the auth API does not return `role`).
- Output Scanner and Red Team pages show what backend support they need; they display no data until it exists.
