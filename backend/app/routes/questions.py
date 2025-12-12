from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, desc
from sqlalchemy.orm import selectinload
from pydantic import BaseModel, validator
from typing import List, Optional
from datetime import datetime
from ..database import get_db
from ..models import User, Question, Answer, QuestionStatus
from ..auth import get_current_user, get_current_admin
from ..websocket import manager
import httpx
import os

router = APIRouter(prefix="/questions", tags=["questions"])

class QuestionCreate(BaseModel):
    message: str
    guest_name: Optional[str] = None
    
    @validator('message')
    def message_not_empty(cls, v):
        if not v or not v.strip():
            raise ValueError('Question cannot be empty')
        if len(v.strip()) < 5:
            raise ValueError('Question must be at least 5 characters')
        return v.strip()

class AnswerCreate(BaseModel):
    message: str
    guest_name: Optional[str] = None
    
    @validator('message')
    def message_not_empty(cls, v):
        if not v or not v.strip():
            raise ValueError('Answer cannot be empty')
        return v.strip()

class StatusUpdate(BaseModel):
    status: QuestionStatus

class QuestionResponse(BaseModel):
    question_id: int
    message: str
    status: QuestionStatus
    timestamp: datetime
    author: str
    answers: List[dict]
    
    class Config:
        from_attributes = True

@router.post("/", response_model=QuestionResponse)
async def create_question(
    question: QuestionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user)
):
    new_question = Question(
        user_id=current_user.user_id if current_user else None,
        message=question.message,
        guest_name=question.guest_name if not current_user else None
    )
    
    db.add(new_question)
    await db.commit()
    await db.refresh(new_question)
    
    # Prepare response
    author = current_user.username if current_user else (question.guest_name or "Anonymous")
    
    response_data = {
        "question_id": new_question.question_id,
        "message": new_question.message,
        "status": new_question.status,
        "timestamp": new_question.timestamp,
        "author": author,
        "answers": []
    }
    
    # Broadcast to all users
    await manager.broadcast({
        "type": "new_question",
        "data": response_data
    })
    
    # Notify admins
    await manager.notify_admins({
        "type": "admin_notification",
        "message": f"New question from {author}",
        "data": response_data
    })
    
    # Optional: Send webhook
    webhook_url = os.getenv("WEBHOOK_URL")
    if webhook_url:
        try:
            async with httpx.AsyncClient() as client:
                await client.post(webhook_url, json={
                    "event": "new_question",
                    "question_id": new_question.question_id,
                    "message": new_question.message,
                    "author": author
                }, timeout=5.0)
        except Exception as e:
            print(f"Webhook error: {e}")
    
    return response_data

@router.get("/", response_model=List[QuestionResponse])
async def get_questions(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Question)
        .options(selectinload(Question.answers).selectinload(Answer.user))
        .options(selectinload(Question.user))
        .order_by(
            # Escalated questions first
            desc(Question.status == QuestionStatus.ESCALATED),
            # Then by timestamp descending
            desc(Question.timestamp)
        )
    )
    questions = result.scalars().all()
    
    response = []
    for q in questions:
        author = q.user.username if q.user else (q.guest_name or "Anonymous")
        
        answers = []
        for a in q.answers:
            answer_author = a.user.username if a.user else (a.guest_name or "Anonymous")
            answers.append({
                "answer_id": a.answer_id,
                "message": a.message,
                "timestamp": a.timestamp,
                "author": answer_author
            })
        
        response.append({
            "question_id": q.question_id,
            "message": q.message,
            "status": q.status,
            "timestamp": q.timestamp,
            "author": author,
            "answers": answers
        })
    
    return response

@router.post("/{question_id}/answers")
async def add_answer(
    question_id: int,
    answer: AnswerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user)
):
    # Check if question exists
    result = await db.execute(select(Question).filter(Question.question_id == question_id))
    question = result.scalar_one_or_none()
    
    if not question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found"
        )
    
    new_answer = Answer(
        question_id=question_id,
        user_id=current_user.user_id if current_user else None,
        message=answer.message,
        guest_name=answer.guest_name if not current_user else None
    )
    
    db.add(new_answer)
    await db.commit()
    await db.refresh(new_answer)
    
    author = current_user.username if current_user else (answer.guest_name or "Anonymous")
    
    answer_data = {
        "answer_id": new_answer.answer_id,
        "question_id": question_id,
        "message": new_answer.message,
        "timestamp": new_answer.timestamp,
        "author": author
    }
    
    # Broadcast new answer
    await manager.broadcast({
        "type": "new_answer",
        "data": answer_data
    })
    
    return answer_data

@router.patch("/{question_id}/status")
async def update_question_status(
    question_id: int,
    status_update: StatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin)
):
    result = await db.execute(select(Question).filter(Question.question_id == question_id))
    question = result.scalar_one_or_none()
    
    if not question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found"
        )
    
    old_status = question.status
    question.status = status_update.status
    await db.commit()
    await db.refresh(question)
    
    # Broadcast status change
    await manager.broadcast({
        "type": "status_update",
        "data": {
            "question_id": question_id,
            "status": question.status,
            "old_status": old_status
        }
    })
    
    # Send webhook if answered
    if status_update.status == QuestionStatus.ANSWERED:
        webhook_url = os.getenv("WEBHOOK_URL")
        if webhook_url:
            try:
                async with httpx.AsyncClient() as client:
                    await client.post(webhook_url, json={
                        "event": "question_answered",
                        "question_id": question_id,
                        "message": question.message
                    }, timeout=5.0)
            except Exception as e:
                print(f"Webhook error: {e}")
    
    return {
        "question_id": question_id,
        "status": question.status,
        "message": "Status updated successfully"
    }