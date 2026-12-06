# AdGrowGen Auto Dialer

Converted from the original `CJ Excel Auto Dialer` prototype into:
- Frontend: React + TypeScript + Vite + Tailwind CSS
- Backend: Python + FastAPI + JWT authentication + MVC-style separation
- Database: MongoDB Atlas

## Features
- Register / sign in with JWT
- Import `.xlsx`, `.xls`, or `.csv` contact sheets in the browser
- Map name and phone columns, then save contacts to MongoDB
- Search contacts, navigate one at a time, record call result and notes
- Export saved contacts and outcomes to CSV
- Click-to-call using the device's `tel:` handler

**Calling limitation:** browsers cannot silently place SIM calls. The Call button opens the device's calling app; the user must confirm the call. Background/automatic dialing is not implemented.

## Requirements
- Node.js 20+
- Python 3.10+
- MongoDB Atlas cluster and database user

## 1. Backend setup
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\\Scripts\\Activate.ps1
# macOS/Linux:
source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env   # Windows
# cp .env.example .env   # macOS/Linux
```
Edit `backend/.env`:
- `MONGODB_URL`: your Atlas connection string
- `MONGODB_DB`: database name
- `JWT_SECRET`: replace with a long random secret
- `CORS_ORIGINS`: frontend origin(s), comma separated

Run:
```bash
uvicorn app.main:app --reload
```
API docs: http://127.0.0.1:8000/docs

## 2. Frontend setup
In another terminal:
```bash
cd frontend
npm install
copy .env.example .env   # Windows
# cp .env.example .env   # macOS/Linux
npm run dev
```
Open the URL printed by Vite (usually http://localhost:5173).

Set `VITE_API_URL` in `frontend/.env` if the API is not at `http://127.0.0.1:8000`.

## API overview
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/contacts`
- `POST /api/contacts/import`
- `PATCH /api/contacts/{contact_id}`
- `DELETE /api/contacts/{contact_id}`
- `GET /api/contacts/export`

All contact routes require `Authorization: Bearer <JWT>`.

## Project structure
```text
AdGrowGen_AutoDialer/
  frontend/                 React + TypeScript + Tailwind
  backend/
    app/
      controllers/          Request handlers
      models/               Pydantic schemas
      routers/              API routes
      services/             Business logic / MongoDB operations
      core/                 Settings and JWT/security
      database/             MongoDB connection
```

## Security notes
- Configure a unique, high-entropy `JWT_SECRET`.
- Use HTTPS in production.
- Restrict Atlas network access to trusted IPs; do not expose database credentials.
- Add rate limiting, email verification, password reset, audit logging and production monitoring before public SaaS launch.
