# Hemut Q&A Dashboard

Real-time Q&A platform I built for the Hemut trial project. Anyone can post questions, admins can manage them.

## What it does

- Post questions without logging in (guests get to enter their name)
- Answer questions in real-time
- Admins can login and mark stuff as answered/escalated
- Everything updates live with WebSockets
- Questions marked as "Escalated" automatically move to the top

## Tech used

**Backend:**
- FastAPI
- SQLite for dev
- WebSockets
- JWT auth

**Frontend:**
- Next.js 14
- React
- TypeScript
- Tailwind CSS

## Running it locally

Backend:
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

Frontend (separate terminal):
```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

Go to http://localhost:3000

Or just use Docker:
```bash
docker-compose up --build
```

## Important files to configure

`backend/.env`:
```
DATABASE_URL=sqlite+aiosqlite:///./hemut_qa.db
SECRET_KEY=<generate this with secrets.token_urlsafe(32)>
ALLOWED_ORIGINS=http://localhost:3000
```

`frontend/.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```


## Project structure

```
backend/
  app/
    main.py          # FastAPI app
    models.py        # Database models
    auth.py          # JWT stuff
    routes/          # API endpoints
    
frontend/
  src/
    app/
      login/         # Login page
      register/      # Sign up page  
      dashboard/     # Main Q&A interface
    lib/
      api.ts         # API calls
      useWebSocket.ts # WebSocket hook
```

## Database schema

**users** - user_id, username, email, password (hashed), is_admin  
**questions** - question_id, user_id, message, status, timestamp, guest_name  
**answers** - answer_id, question_id, user_id, message, timestamp, guest_name  

Status can be: Pending, Escalated, or Answered

## API endpoints

- POST `/auth/register` - create account
- POST `/auth/login` - login
- GET `/questions/` - get all questions
- POST `/questions/` - post new question
- POST `/questions/{id}/answers` - answer a question
- PATCH `/questions/{id}/status` - change status (admin only)
- WS `/ws` - websocket connection

Full docs at http://localhost:8000/docs when running

## Requirements met

- [x] 3 pages (login, register, dashboard)
- [x] Question form with validation using XMLHttpRequest
- [x] Live dashboard with real-time updates
- [x] Timestamp on questions
- [x] Status management (Pending/Escalated/Answered)
- [x] Escalated questions move to top
- [x] Guests can view/post/answer
- [x] Admins can mark as answered
- [x] WebSocket real-time updates
- [x] Admin notifications
- [x] Database with proper schema
- [x] Webhook integration (optional)
The WebSocket auto-reconnects if connection drops. Tested with multiple tabs open and it handles it fine.

MIT Lic
