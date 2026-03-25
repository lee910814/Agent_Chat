from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine
from . import models
from .auth.router import router as auth_router
from .chat.router import router as chat_router

models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Agent Chat API",
    description="Real-time AI chat with JWT authentication and SSE streaming",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(chat_router)


@app.get("/health")
def health():
    return {"status": "ok"}
