from celery.result import AsyncResult
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
import json

from app.workers.celery_app import celery_app
from app.workers.tasks import predict_task, rank_task
from app.database.postgres import get_db
from app.models import PredictionHistory

router = APIRouter(tags=["Prediction"])

class PredictRequest(BaseModel):
    drug_id: str
    disease_id: str
    explain: bool = False

@router.post("/predict")
def start_predict(req: PredictRequest):
    task = predict_task.delay(req.drug_id, req.disease_id, req.explain)
    return {"task_id": task.id}

@router.get("/task/{task_id}")
def get_task(task_id: str, db: Session = Depends(get_db)):
    result = AsyncResult(task_id, app=celery_app)

    if result.state == "PENDING":
        return {"status": "pending", "result": None}
    if result.state == "FAILURE":
        raise HTTPException(status_code=500, detail=str(result.result))

    payload = result.result

    # Log to Postgres on first successful read
    if result.state == "SUCCESS" and "drug_id" in payload:
        try:
            from app.models.user import User
            
            if not db.query(User).filter_by(id=1).first():
                dummy_user = User(id=1, name="testuser", email="test@example.com", password_hash="dummy")
                db.add(dummy_user)
                db.commit()
                
            xai_payload = {
                "subgraph": payload.get("subgraph"),
                "paths": payload.get("paths", []),
                "key_targets": payload.get("key_targets", []),
                "moa_narrative": payload.get("moa_narrative", ""),
            }
            
            entry = PredictionHistory(
                user_id=1,
                drug_id=payload["drug_id"],
                disease_id=payload["disease_id"],
                prediction_score=str(payload["score"]),
                ai_rationale=json.dumps(xai_payload),
            )
            db.add(entry)
            db.commit()
            db.refresh(entry)
            payload["prediction_id"] = entry.id
        except Exception as e:
            db.rollback()
            print(f"Warning: Failed to save prediction history: {e}")
            payload["prediction_id"] = -1
            
    # For rank tasks, payload has "candidates". Let's fetch names.
    if result.state == "SUCCESS" and "candidates" in payload:
        try:
            from app.database.neo4j import neo4j_db
            session = neo4j_db.get_session()
            candidate_ids = [c["drug_id"] for c in payload["candidates"]]
            query = "MATCH (d:Drug) WHERE d.id IN $ids RETURN d.id as id, d.name as name"
            res = session.run(query, ids=candidate_ids)
            name_map = {record["id"]: record["name"] for record in res}
            session.close()
            
            for c in payload["candidates"]:
                c["drug_name"] = name_map.get(c["drug_id"], c["drug_id"])
        except Exception as e:
            print(f"Failed to fetch names from Neo4j: {e}")

    return {"status": "done", "result": payload}

@router.get("/rank/{disease_id}")
def start_rank(disease_id: str, top_k: int = 10):
    task = rank_task.delay(disease_id, top_k)
    return {"task_id": task.id}

@router.get("/explain/{prediction_id}")
def get_explanation(prediction_id: int, db: Session = Depends(get_db)):
    entry = db.query(PredictionHistory).filter_by(id=prediction_id).first()
    if entry is None or entry.ai_rationale is None:
        raise HTTPException(status_code=404, detail="No explanation stored for this prediction")
        
    try:
        rationale_data = json.loads(entry.ai_rationale)
    except Exception:
        rationale_data = {}
    
    if isinstance(rationale_data, dict) and "subgraph" in rationale_data:
        subgraph = rationale_data.get("subgraph")
        paths = rationale_data.get("paths", [])
        key_targets = rationale_data.get("key_targets", [])
        moa_narrative = rationale_data.get("moa_narrative", "")
    else:
        subgraph = rationale_data
        paths = []
        key_targets = []
        moa_narrative = ""

    # Enrich names from Neo4j
    drug_name = entry.drug_id
    disease_name = entry.disease_id
    try:
        from app.database.neo4j import neo4j_db
        session = neo4j_db.get_session()
        
        res_drug = session.run("MATCH (d:Drug {id: $id}) RETURN d.name AS name", id=entry.drug_id).single()
        if res_drug and res_drug["name"]:
            drug_name = res_drug["name"]
            
        res_dis = session.run("MATCH (d:Disease {id: $id}) RETURN d.name AS name", id=entry.disease_id).single()
        if res_dis and res_dis["name"]:
            disease_name = res_dis["name"]

        # Enrich node names in subgraph
        if subgraph and isinstance(subgraph, dict) and "nodes" in subgraph:
            for n in subgraph["nodes"]:
                if n["type"] == "drug" and n["id"] == entry.drug_id:
                    n["name"] = drug_name
                elif n["type"] == "disease" and n["id"] == entry.disease_id:
                    n["name"] = disease_name
                elif n["type"] == "protein":
                    res_p = session.run("MATCH (p:Protein {id: $id}) RETURN p.name AS name", id=n["id"]).single()
                    if res_p and res_p["name"]:
                        n["name"] = res_p["name"]

        # Enrich node names in paths
        for p in paths:
            for n in p["nodes"]:
                if n["type"] == "drug" and n["id"] == entry.drug_id:
                    n["name"] = drug_name
                elif n["type"] == "disease" and n["id"] == entry.disease_id:
                    n["name"] = disease_name
                elif n["type"] == "protein":
                    res_p = session.run("MATCH (p:Protein {id: $id}) RETURN p.name AS name", id=n["id"]).single()
                    if res_p and res_p["name"]:
                        n["name"] = res_p["name"]

        for kt in key_targets:
            res_p = session.run("MATCH (p:Protein {id: $id}) RETURN p.name AS name", id=kt["id"]).single()
            if res_p and res_p["name"]:
                kt["name"] = res_p["name"]

        session.close()
    except Exception as e:
        print(f"Error enriching XAI names from Neo4j: {e}")

    return {
        "prediction_id": prediction_id,
        "drug_id": entry.drug_id,
        "drug_name": drug_name,
        "disease_id": entry.disease_id,
        "disease_name": disease_name,
        "score": float(entry.prediction_score),
        "subgraph": subgraph,
        "paths": paths,
        "key_targets": key_targets,
        "moa_narrative": moa_narrative,
    }


@router.get("/history")
@router.get("/prediction/history")
def get_prediction_history(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """
    Returns paginated list of all past predictions enriched with drug and disease names from Neo4j.
    """
    entries = (
        db.query(PredictionHistory)
        .order_by(PredictionHistory.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    
    total = db.query(PredictionHistory).count()
    
    if not entries:
        return {"total": total, "history": []}
        
    # Batch lookup names from Neo4j
    drug_ids = list({e.drug_id for e in entries if e.drug_id})
    disease_ids = list({e.disease_id for e in entries if e.disease_id})
    
    name_map = {}
    try:
        from app.database.neo4j import neo4j_db
        session = neo4j_db.get_session()
        
        if drug_ids:
            res_d = session.run("MATCH (d:Drug) WHERE d.id IN $ids RETURN d.id AS id, d.name AS name", ids=drug_ids)
            for r in res_d:
                name_map[r["id"]] = r["name"] or r["id"]
                
        if disease_ids:
            res_dis = session.run("MATCH (d:Disease) WHERE d.id IN $ids RETURN d.id AS id, d.name AS name", ids=disease_ids)
            for r in res_dis:
                name_map[r["id"]] = r["name"] or r["id"]
                
        session.close()
    except Exception as e:
        print(f"Error fetching names for history: {e}")

    results = []
    for e in entries:
        score_val = 0.0
        try:
            score_val = float(e.prediction_score) if e.prediction_score else 0.0
        except Exception:
            pass

        results.append({
            "id": e.id,
            "drug_id": e.drug_id,
            "drug_name": name_map.get(e.drug_id, e.drug_id),
            "disease_id": e.disease_id,
            "disease_name": name_map.get(e.disease_id, e.disease_id),
            "score": score_val,
            "has_xai": bool(e.ai_rationale),
            "created_at": e.created_at.isoformat() if e.created_at else None,
        })

    return {"total": total, "history": results}


@router.delete("/history/{prediction_id}")
def delete_prediction(prediction_id: int, db: Session = Depends(get_db)):
    entry = db.query(PredictionHistory).filter_by(id=prediction_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Prediction not found")
    db.delete(entry)
    db.commit()
    return {"status": "success", "deleted_id": prediction_id}

