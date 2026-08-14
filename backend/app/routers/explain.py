from fastapi import APIRouter, Depends
from neo4j import Session
from app.database.neo4j import get_neo4j_session
from app.services.graph_service import get_explanation_paths

router = APIRouter(prefix="/explain", tags=["Explainability"])

@router.get("/{prediction_id}")
def explain_prediction(prediction_id: str, session: Session = Depends(get_neo4j_session)):
    mock_drug_id = "DB00945"
    mock_disease_id = "D001"
    paths = get_explanation_paths(session, mock_drug_id, mock_disease_id)
    return {
        "prediction_id": prediction_id,
        "paths": paths
    }
