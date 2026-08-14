from sqlalchemy import Column, Integer, String, JSON, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database.postgres import Base

class SavedProject(Base):
    __tablename__ = "saved_projects"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, index=True)
    description = Column(String, nullable=True)
    project_data = Column(JSON, nullable=True)  # Stores frontend state layout
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationship back to user
    owner = relationship("User", back_populates="projects")
