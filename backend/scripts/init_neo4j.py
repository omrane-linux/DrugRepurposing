from neo4j import GraphDatabase
import os
from dotenv import load_dotenv

load_dotenv()

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "adminpassword")

def init_neo4j():
    print(f"Connecting to Neo4j at {NEO4J_URI}...")
    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
    
    with driver.session() as session:
        # 1. Create constraints & indexes (unique IDs are implicitly indexed)
        print("Creating constraints and indexes...")
        
        queries = [
            "CREATE CONSTRAINT IF NOT EXISTS FOR (d:Drug) REQUIRE d.id IS UNIQUE",
            "CREATE CONSTRAINT IF NOT EXISTS FOR (d:Disease) REQUIRE d.id IS UNIQUE",
            "CREATE CONSTRAINT IF NOT EXISTS FOR (p:Protein) REQUIRE p.id IS UNIQUE",
            "CREATE CONSTRAINT IF NOT EXISTS FOR (g:Gene) REQUIRE g.id IS UNIQUE",
            
            # Additional indexes on names for fast searching
            "CREATE INDEX IF NOT EXISTS FOR (d:Drug) ON (d.name)",
            "CREATE INDEX IF NOT EXISTS FOR (d:Disease) ON (d.name)",
            "CREATE INDEX IF NOT EXISTS FOR (p:Protein) ON (p.name)"
        ]
        
        for q in queries:
            session.run(q)
            
        print("Indexes created successfully.")
        
        # 2. Example: Insert a tiny slice of seed data just to verify the graph works
        print("Inserting seed data (Aspirin -> PTGS1 -> Pain)...")
        seed_query = """
        MERGE (drug:Drug {id: 'DB00945', name: 'Aspirin'})
        MERGE (prot:Protein {id: 'P23219', name: 'PTGS1'})
        MERGE (disease:Disease {id: 'DOID:8469', name: 'Pain'})
        
        MERGE (drug)-[:TARGETS]->(prot)
        MERGE (prot)-[:ASSOCIATED_WITH]->(disease)
        MERGE (drug)-[:TREATS]->(disease)
        """
        session.run(seed_query)
        
        print("Seed data inserted.")

    driver.close()
    print("Neo4j initialization complete!")

if __name__ == "__main__":
    init_neo4j()
