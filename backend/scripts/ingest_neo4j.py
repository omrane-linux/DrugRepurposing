import os
import sys
import csv
from neo4j import GraphDatabase

# Add backend directory to sys.path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.config import settings

def ingest_data():
    driver = GraphDatabase.driver(
        settings.NEO4J_URI,
        auth=(settings.NEO4J_USER, settings.NEO4J_PASSWORD)
    )
    
    data_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data")

    with driver.session() as session:
        print("Clearing existing data...")
        session.run("MATCH (n) DETACH DELETE n")

        print("Creating constraints...")
        session.run("CREATE CONSTRAINT IF NOT EXISTS FOR (d:Drug) REQUIRE d.id IS UNIQUE")
        session.run("CREATE CONSTRAINT IF NOT EXISTS FOR (d:Disease) REQUIRE d.id IS UNIQUE")
        session.run("CREATE CONSTRAINT IF NOT EXISTS FOR (p:Protein) REQUIRE p.id IS UNIQUE")

        def batch_ingest(file_path, cypher_query, transform_row, batch_size=10000):
            records = []
            with open(file_path, newline='', encoding='utf-8') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    records.append(transform_row(row))
                    if len(records) >= batch_size:
                        session.run(cypher_query, batch=records)
                        records = []
                if records:
                    session.run(cypher_query, batch=records)

        print("Loading Drug nodes...")
        batch_ingest(
            os.path.join(data_dir, "nodes_drug.csv"),
            """
            UNWIND $batch AS row
            MERGE (d:Drug {id: row.id})
            SET d.name = row.name, d.smiles = row.smiles
            """,
            lambda r: {"id": r["drug_id"], "name": r["name"], "smiles": r.get("smiles", "")}
        )

        print("Loading Disease nodes...")
        batch_ingest(
            os.path.join(data_dir, "nodes_disease.csv"),
            """
            UNWIND $batch AS row
            MERGE (d:Disease {id: row.id})
            SET d.name = row.name
            """,
            lambda r: {"id": r["disease_id"], "name": r["name"]}
        )

        print("Loading Protein nodes...")
        batch_ingest(
            os.path.join(data_dir, "nodes_protein.csv"),
            """
            UNWIND $batch AS row
            MERGE (p:Protein {id: row.id})
            SET p.name = row.name
            """,
            lambda r: {"id": r["protein_id"], "name": r["name"]}
        )

        print("Loading TARGETS edges...")
        batch_ingest(
            os.path.join(data_dir, "edges_targets.csv"),
            """
            UNWIND $batch AS row
            MATCH (d:Drug {id: row.drug_id})
            MATCH (p:Protein {id: row.protein_id})
            MERGE (d)-[:TARGETS]->(p)
            """,
            lambda r: {"drug_id": r["drug_id"], "protein_id": r["protein_id"]}
        )

        print("Loading TREATS edges...")
        batch_ingest(
            os.path.join(data_dir, "edges_treats.csv"),
            """
            UNWIND $batch AS row
            MATCH (d:Drug {id: row.drug_id})
            MATCH (dis:Disease {id: row.disease_id})
            MERGE (d)-[:TREATS]->(dis)
            """,
            lambda r: {"drug_id": r["drug_id"], "disease_id": r["disease_id"]}
        )

        print("Loading ASSOCIATED_WITH edges...")
        batch_ingest(
            os.path.join(data_dir, "edges_associates.csv"),
            """
            UNWIND $batch AS row
            MATCH (p:Protein {id: row.protein_id})
            MATCH (dis:Disease {id: row.disease_id})
            MERGE (p)-[:ASSOCIATED_WITH]->(dis)
            """,
            lambda r: {"protein_id": r["protein_id"], "disease_id": r["disease_id"]}
        )

        print("\nIngestion complete!")
        print("-" * 30)
        
        result = session.run("MATCH (n) RETURN labels(n)[0] AS label, count(n) AS count")
        total = 0
        for r in result:
            print(f"{r['label']} count: {r['count']}")
            total += r['count']
        print(f"Total node count: {total}")

        edge_result = session.run("MATCH ()-[r]->() RETURN type(r) AS type, count(r) AS count")
        total_edges = 0
        for r in edge_result:
            print(f"{r['type']} count: {r['count']}")
            total_edges += r['count']
        print(f"Total edge count: {total_edges}")
        print("-" * 30)

    driver.close()

if __name__ == "__main__":
    ingest_data()
