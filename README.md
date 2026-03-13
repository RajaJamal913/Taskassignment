# Team Task Manager

A full-stack team task management app built with Django REST Framework (backend) and React + Vite (frontend).

## 🚀 Quickstart (Dev)

### 1) Backend (Django)

1. Create a virtualenv and activate it:

```bash
python -m venv .venv
.venv\Scripts\activate
```

2. Install Python dependencies:

```bash
pip install -r team_task_manager/requirements.txt
```

3. Create a `.env` file in `team_task_manager/config/` with required vars:

```dotenv
DJANGO_SECRET_KEY=your-secret
DJANGO_DEBUG=True
DB_NAME=your_db
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_HOST=localhost
DB_PORT=5432
```

4. Run migrations and start dev server:

```bash
django-admin migrate --settings=config.settings
python team_task_manager/manage.py runserver
```

> Backend will run at: `http://localhost:8000`

---

### 2) Frontend (React + Vite)

1. Install dependencies:

```bash
cd frontend
npm install
```

2. Start dev server:

```bash
npm run dev
```

> Frontend will run at: `http://localhost:3000`

---

## 🔌 API Endpoints (Examples)

- `POST /auth/register/` — create account
- `POST /auth/login/` — login
- `GET /tasks/` — list tasks
- `POST /tasks/` — create task
- `GET /teams/` — list teams

---

## 📝 Notes

- CORS is enabled in Django config for `localhost:3000` and `localhost:3001`.
- If you change the frontend port, update backend CORS settings.
- Use `npm run build` in `frontend/` to create a production build.
