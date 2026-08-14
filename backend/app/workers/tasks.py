import os
from celery import Celery
from app.services.model_service import get_engine
from app.workers.celery_app import celery_app

@celery_app.task(name="predict_task")
def predict_task(drug_id: str, disease_id: str, explain: bool = False) -> dict:
    engine = get_engine()
    result = engine.predict(drug_id, disease_id, explain=explain)
    result["note"] = "Score is a ranking signal, not a calibrated probability."
    return result

@celery_app.task(name="rank_task")
def rank_task(disease_id: str, top_k: int = 10) -> dict:
    engine = get_engine()
    candidates = engine.rank_candidates(disease_id, top_k=top_k)
    return {"disease_id": disease_id, "candidates": candidates}
