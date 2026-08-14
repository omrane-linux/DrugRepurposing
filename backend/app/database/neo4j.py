from neo4j import GraphDatabase
from app.config import settings

class Neo4jConnection:
    def __init__(self):
        self.driver = None

    def connect(self):
        if not self.driver:
            self.driver = GraphDatabase.driver(
                settings.NEO4J_URI,
                auth=(settings.NEO4J_USER, settings.NEO4J_PASSWORD)
            )

    def close(self):
        if self.driver:
            self.driver.close()
            self.driver = None

    def get_session(self):
        if not self.driver:
            self.connect()
        return self.driver.session()

# Global singleton connection object
neo4j_db = Neo4jConnection()

def get_neo4j_session():
    """Dependency to provide a Neo4j session for FastAPI endpoints"""
    session = neo4j_db.get_session()
    try:
        yield session
    finally:
        session.close()
