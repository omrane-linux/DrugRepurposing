import chromadb
from chromadb.config import Settings
import os

# Create a local persistent Chroma DB in the backend directory
CHROMA_PERSIST_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), ".chroma_db")

class ChromaClient:
    def __init__(self):
        self.client = chromadb.PersistentClient(path=CHROMA_PERSIST_DIR)
        
        # Create or get collections for embeddings
        self.drug_collection = self.client.get_or_create_collection(
            name="drugs",
            metadata={"hnsw:space": "cosine"} # Use cosine similarity for high-dimensional AI embeddings
        )
        
        self.disease_collection = self.client.get_or_create_collection(
            name="diseases",
            metadata={"hnsw:space": "cosine"}
        )

    def add_drug_embedding(self, drug_id: str, embedding: list, metadata: dict = None):
        """Store an AI-generated molecular embedding for a drug"""
        self.drug_collection.add(
            ids=[drug_id],
            embeddings=[embedding],
            metadatas=[metadata] if metadata else [{}]
        )

    def find_similar_drugs(self, embedding: list, n_results: int = 5):
        """Find drugs with similar vector structures"""
        results = self.drug_collection.query(
            query_embeddings=[embedding],
            n_results=n_results
        )
        return results

    def add_disease_embedding(self, disease_id: str, embedding: list, metadata: dict = None):
        """Store an AI-generated molecular embedding for a disease"""
        self.disease_collection.add(
            ids=[disease_id],
            embeddings=[embedding],
            metadatas=[metadata] if metadata else [{}]
        )

    def find_similar_diseases(self, embedding: list, n_results: int = 5):
        """Find diseases with similar vector structures"""
        results = self.disease_collection.query(
            query_embeddings=[embedding],
            n_results=n_results
        )
        return results

chroma_db = ChromaClient()
