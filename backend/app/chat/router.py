import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, cast, Date
from datetime import datetime
from pydantic import BaseModel
from typing import List
from .. import models
from ..database import get_db, SessionLocal
from ..auth.router import get_current_user
from ..config import settings
from .service import stream_openai

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessage] = []


def get_today_count(user_id: int, db: Session) -> int:
    today = datetime.utcnow().date()
    count = (
        db.query(func.count(models.Message.id))
        .filter(
            models.Message.user_id == user_id,
            models.Message.role == "user",
            cast(models.Message.created_at, Date) == today,
        )
        .scalar()
    )
    return count or 0


@router.post("/stream")
async def chat_stream(
    request: ChatRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Rate limit check
    count = get_today_count(current_user.id, db)
    if count >= settings.DAILY_MESSAGE_LIMIT:
        raise HTTPException(
            status_code=429,
            detail=f"Daily limit of {settings.DAILY_MESSAGE_LIMIT} messages reached. Try again tomorrow.",
        )

    # Save user message before streaming
    user_msg = models.Message(
        user_id=current_user.id,
        role="user",
        content=request.message,
    )
    db.add(user_msg)
    db.commit()

    # Build Claude message list
    messages = [
        {"role": m.role, "content": m.content} for m in request.history
    ] + [{"role": "user", "content": request.message}]

    user_id = current_user.id

    async def generate():
        collected: list[str] = []
        try:
            async for json_text in stream_openai(messages):
                collected.append(json.loads(json_text))
                yield f"data: {json_text}\n\n"
        except Exception as e:
            error_payload = json.dumps({"error": str(e)})
            yield f"data: {error_payload}\n\n"
        finally:
            yield "data: [DONE]\n\n"
            # Save assistant response with a fresh session (original may be closed)
            if collected:
                save_db = SessionLocal()
                try:
                    assistant_msg = models.Message(
                        user_id=user_id,
                        role="assistant",
                        content="".join(collected),
                    )
                    save_db.add(assistant_msg)
                    save_db.commit()
                finally:
                    save_db.close()

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@router.get("/history")
def get_history(
    limit: int = 50,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    messages = (
        db.query(models.Message)
        .filter(models.Message.user_id == current_user.id)
        .order_by(models.Message.created_at.asc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": m.id,
            "role": m.role,
            "content": m.content,
            "created_at": m.created_at.isoformat(),
        }
        for m in messages
    ]


@router.get("/usage")
def get_usage(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    count = get_today_count(current_user.id, db)
    return {
        "used": count,
        "limit": settings.DAILY_MESSAGE_LIMIT,
        "remaining": max(0, settings.DAILY_MESSAGE_LIMIT - count),
    }


@router.delete("/history")
def clear_history(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(models.Message).filter(
        models.Message.user_id == current_user.id
    ).delete()
    db.commit()
    return {"message": "Chat history cleared"}
