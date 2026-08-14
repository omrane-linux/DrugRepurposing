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

from fastapi import APIRouter, Query
from neo4j import GraphDatabase
import os

router = APIRouter()

driver = GraphDatabase.driver(
    os.environ.get("NEO4J_URI", "bolt://localhost:7687"),
    auth=(os.environ.get("NEO4J_USER", "neo4j"), os.environ.get("NEO4J_PASSWORD", "")),
)


@router.get("/search")
def search(q: str = Query(..., min_length=2), type: str = Query("drug", regex="^(drug|disease)$")):
    label = "Drug" if type == "drug" else "Disease"
    cypher = f"""
        MATCH (n:{label})
        WHERE toLower(n.name) CONTAINS toLower($q)
        RETURN n.id AS id, n.name AS name
        LIMIT 10
    """
    with driver.session() as session:
        results = session.run(cypher, q=q)
        return {"results": [{"id": r["id"], "name": r["name"]} for r in results]}
