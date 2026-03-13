# Team Task Manager - Frontend

This is a React + Vite + Tailwind frontend for the Team Task Manager backend (Django).

## Setup

1. Install dependencies:

```bash
npm install
```

2. Start dev server:

```bash
npm run dev
```

3. Open `http://localhost:3000` and use the app. The frontend expects the backend under the same origin (`/auth`, `/teams`, `/tasks`). If the backend runs on another port change `API_BASE` in `src/api.js`.

## Notes
- The UI uses Django session-based auth. When using separate hosts/ports you may need to configure CORS and cookie settings on the backend (allow credentials).
- The frontend will automatically include CSRF token from cookie when doing POST/PUT/DELETE.
