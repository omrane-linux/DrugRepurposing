from sqlalchemy import Column, Integer, String, JSON, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database.postgres import Base

class DigitalTwin(Base):
    __tablename__ = "digital_twins"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    patient_profile = Column(JSON) # e.g. age, gender, genetic markers, conditions
    simulated_outcomes = Column(JSON, nullable=True) 
    created_at = Column(DateTime, default=datetime.utcnow)
    
    owner = relationship("User", back_populates="twins")
