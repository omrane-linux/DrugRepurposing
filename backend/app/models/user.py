from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database.postgres import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    projects = relationship("SavedProject", back_populates="owner", cascade="all, delete-orphan")
    predictions = relationship("PredictionHistory", back_populates="owner", cascade="all, delete-orphan")
    twins = relationship("DigitalTwin", back_populates="owner", cascade="all, delete-orphan")
