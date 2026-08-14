import os
import sys
from neo4j import GraphDatabase

# Add backend directory to sys.path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.config import settings

def setup_database():
    driver = GraphDatabase.driver(
        settings.NEO4J_URI,
        auth=(settings.NEO4J_USER, settings.NEO4J_PASSWORD)
    )
    
    with driver.session() as session:
        # Create Constraints and Indexes
        print("Creating constraints and indexes...")
        session.run("CREATE CONSTRAINT IF NOT EXISTS FOR (d:Drug) REQUIRE d.id IS UNIQUE")
        session.run("CREATE CONSTRAINT IF NOT EXISTS FOR (d:Disease) REQUIRE d.name IS UNIQUE")
        session.run("CREATE CONSTRAINT IF NOT EXISTS FOR (p:Protein) REQUIRE p.id IS UNIQUE")
        
        # Ingest mock data
        print("Ingesting mock data...")
        # Clear existing data for demo purposes
        session.run("MATCH (n) DETACH DELETE n")
        
        query = """
        CREATE (aspirin:Drug {id: 'D001', name: 'Aspirin'})
        CREATE (ibuprofen:Drug {id: 'D002', name: 'Ibuprofen'})
        
        CREATE (headache:Disease {id: 'DIS001', name: 'Headache'})
        CREATE (fever:Disease {id: 'DIS002', name: 'Fever'})
        
        CREATE (cox1:Protein {id: 'P001', name: 'COX-1'})
        CREATE (cox2:Protein {id: 'P002', name: 'COX-2'})
        
        CREATE (aspirin)-[:TARGETS {affinity: 0.9}]->(cox1)
        CREATE (aspirin)-[:TREATS {confidence: 0.85}]->(headache)
        
        CREATE (ibuprofen)-[:TARGETS {affinity: 0.8}]->(cox1)
        CREATE (ibuprofen)-[:TARGETS {affinity: 0.95}]->(cox2)
        CREATE (ibuprofen)-[:TREATS {confidence: 0.9}]->(fever)
        """
        session.run(query)
        print("Neo4j setup complete.")
        
    driver.close()

if __name__ == "__main__":
    setup_database()
