"""
GET /search?q=<partial name>&type=drug|disease

Queries Neo4j for name matches (case-insensitive prefix/contains) and
returns the IDs the frontend needs to pass into /predict — this is the glue
between the search bar and the ML model, since the model only knows IDs
(DB00001, MONDO:...), not display names.

Assumes teammate 1's schema: (:Drug {id, name}), (:Disease {id, name})
per the roadmap's Phase 1 schema design. Adjust label/property names if
their actual schema differs.
"""

import csv
import os
from fastapi import APIRouter, Query
from neo4j import GraphDatabase

router = APIRouter()

driver = None
try:
    driver = GraphDatabase.driver(
        os.environ.get("NEO4J_URI", "bolt://localhost:7687"),
        auth=(os.environ.get("NEO4J_USER", "neo4j"), os.environ.get("NEO4J_PASSWORD", "")),
    )
except Exception as e:
    print(f"Neo4j driver init warning: {e}")

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "data")

@router.get("/search")
def search(q: str = Query(..., min_length=2), type: str = Query("drug", pattern="^(drug|disease)$")):
    label = "Drug" if type == "drug" else "Disease"
    
    if driver:
        cypher = f"""
            MATCH (n:{label})
            WHERE toLower(n.name) CONTAINS toLower($q) OR toLower(n.id) CONTAINS toLower($q)
            RETURN n.id AS id, n.name AS name
            LIMIT 10
        """
        try:
            with driver.session() as session:
                results = session.run(cypher, q=q)
                res_list = [{"id": r["id"], "name": r["name"]} for r in results if r["id"]]
                if res_list:
                    return {"results": res_list}
        except Exception as e:
            print(f"Neo4j search failed, falling back to CSV: {e}")

    csv_file = os.path.join(DATA_DIR, "nodes_drug.csv" if type == "drug" else "nodes_disease.csv")
    id_col = "drug_id" if type == "drug" else "disease_id"
    results = []
    if os.path.exists(csv_file):
        q_lower = q.lower()
        with open(csv_file, mode="r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                name_val = str(row.get("name", ""))
                id_val = str(row.get(id_col, ""))
                if q_lower in name_val.lower() or q_lower in id_val.lower():
                    results.append({"id": id_val, "name": name_val})
                    if len(results) >= 10:
                        break
    return {"results": results}

