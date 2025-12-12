from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime
import enum

Base = declarative_base()

class QuestionStatus(str, enum.Enum):
    PENDING = "Pending"
    ESCALATED = "Escalated"
    ANSWERED = "Answered"

class User(Base):
    __tablename__ = "users"
    
    user_id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password = Column(String, nullable=False)
    is_admin = Column(Integer, default=0)  # 0 = guest, 1 = admin
    created_at = Column(DateTime, default=datetime.utcnow)
    
    questions = relationship("Question", back_populates="user")
    answers = relationship("Answer", back_populates="user")

class Question(Base):
    __tablename__ = "questions"
    
    question_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    message = Column(String, nullable=False)
    status = Column(SQLEnum(QuestionStatus), default=QuestionStatus.PENDING)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    guest_name = Column(String, nullable=True)  # For non-logged-in users
    
    user = relationship("User", back_populates="questions")
    answers = relationship("Answer", back_populates="question", cascade="all, delete-orphan")

class Answer(Base):
    __tablename__ = "answers"
    
    answer_id = Column(Integer, primary_key=True, index=True)
    question_id = Column(Integer, ForeignKey("questions.question_id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    message = Column(String, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)
    guest_name = Column(String, nullable=True)  # For non-logged-in users
    
    question = relationship("Question", back_populates="answers")
    user = relationship("User", back_populates="answers")