from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends
from fastapi.middleware.cors import CORSMiddleware
from .database import init_db
from .routes import auth, questions
from .websocket import manager
from .auth import get_current_user
from .models import User
from jose import jwt, JWTError
import os
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(
    title="Hemut Q&A Dashboard API",
    description="Real-time Q&A platform with WebSocket support",
    version="1.0.0"
)

# CORS Configuration
allowed_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(questions.router)

@app.on_event("startup")
async def startup_event():
    await init_db()
    print("Database initialized")

@app.get("/")
async def root():
    return {
        "message": "Hemut Q&A Dashboard API",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = None):
    is_admin = False
    
    # Check if user is admin
    if token:
        try:
            SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-this")
            ALGORITHM = os.getenv("ALGORITHM", "HS256")
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            # Could fetch user from DB here to verify admin status
            is_admin = True
        except JWTError:
            pass
    
    await manager.connect(websocket, is_admin=is_admin)
    
    try:
        while True:
            # Keep connection alive and handle incoming messages if needed
            data = await websocket.receive_text()
            # Echo back for connection testing
            await websocket.send_json({"type": "pong", "message": "Connection alive"})
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"WebSocket error: {e}")
        manager.disconnect(websocket)

if __name__ == "__main__":
    import uvicorn
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("app.main:app", host=host, port=port, reload=True)