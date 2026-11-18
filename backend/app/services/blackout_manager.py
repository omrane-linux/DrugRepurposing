import os
import json
from datetime import datetime
from app.database.postgres import engine, Base
from app.models.history import PredictionHistory
from app.models.user import User
from sqlalchemy.orm import Session

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "data")
WAL_FILE = os.path.join(DATA_DIR, "wal.jsonl")
BLACKOUT_FLAG_FILE = os.path.join(DATA_DIR, ".blackout_active")

class BlackoutManager:
    @staticmethod
    def is_blackout():
        return os.path.exists(BLACKOUT_FLAG_FILE)

    @staticmethod
    def trigger_blackout():
        # Create blackout flag
        with open(BLACKOUT_FLAG_FILE, "w") as f:
            f.write("active")
        
        # Drop all tables in Postgres to simulate catastrophic failure
        Base.metadata.drop_all(bind=engine)
        
        # Ensure WAL file is empty/created
        open(WAL_FILE, 'w').close()

    @staticmethod
    def recover_blackout():
        # Recreate all tables
        Base.metadata.create_all(bind=engine)
        
        # Replay WAL
        if os.path.exists(WAL_FILE):
            with Session(engine) as session:
                with open(WAL_FILE, "r") as f:
                    for line in f:
                        if not line.strip(): continue
                        try:
                            record = json.loads(line)
                            action = record.get("action")
                            data = record.get("data")
                            
                            if action == "save_prediction":
                                # Ensure user exists
                                if not session.query(User).filter_by(id=1).first():
                                    dummy_user = User(id=1, name="testuser", email="test@example.com", password_hash="dummy")
                                    session.add(dummy_user)
                                    session.commit()
                                
                                entry = PredictionHistory(
                                    user_id=data.get("user_id", 1),
                                    drug_id=data.get("drug_id"),
                                    disease_id=data.get("disease_id"),
                                    prediction_score=data.get("prediction_score"),
                                    ai_rationale=data.get("ai_rationale"),
                                    created_at=datetime.fromisoformat(data.get("created_at")) if data.get("created_at") else datetime.utcnow()
                                )
                                session.add(entry)
                        except Exception as e:
                            print(f"Failed to replay WAL record: {e}")
                session.commit()
            
            # Clear WAL
            open(WAL_FILE, 'w').close()
            
        # Remove blackout flag
        if os.path.exists(BLACKOUT_FLAG_FILE):
            os.remove(BLACKOUT_FLAG_FILE)

    @staticmethod
    def log_write(action, data):
        if "created_at" not in data:
            data["created_at"] = datetime.utcnow().isoformat()
        
        record = {
            "timestamp": datetime.utcnow().isoformat(),
            "action": action,
            "data": data
        }
        with open(WAL_FILE, "a") as f:
            f.write(json.dumps(record) + "\n")

    @staticmethod
    def get_wal_entries(action_type=None):
        entries = []
        if os.path.exists(WAL_FILE):
            with open(WAL_FILE, "r") as f:
                for line in f:
                    if not line.strip(): continue
                    try:
                        record = json.loads(line)
                        if action_type is None or record.get("action") == action_type:
                            entries.append(record.get("data"))
                    except Exception:
                        pass
        # Return in reverse chronological order
        return entries[::-1]
