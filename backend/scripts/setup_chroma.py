import os
import sys
import torch

# Add backend directory to sys.path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.database.chroma import chroma_db

def setup_chroma():
    print("Ingesting mock embeddings to ChromaDB...")
    
    # Generate random embeddings of size 384 (common for sentence transformers or molecular embeddings)
    embedding_dim = 384
    
    # Drugs
    drug_ids = ["D001", "D002"]
    for d_id in drug_ids:
        # Random vector
        emb = torch.rand(embedding_dim).tolist()
        chroma_db.add_drug_embedding(
            drug_id=d_id,
            embedding=emb,
            metadata={"source": "mock_data", "type": "drug"}
        )
        print(f"Added embedding for Drug {d_id}")
        
    # Diseases
    disease_ids = ["DIS001", "DIS002"]
    for dis_id in disease_ids:
        emb = torch.rand(embedding_dim).tolist()
        chroma_db.add_disease_embedding(
            disease_id=dis_id,
            embedding=emb,
            metadata={"source": "mock_data", "type": "disease"}
        )
        print(f"Added embedding for Disease {dis_id}")
        
    print("ChromaDB setup complete.")

if __name__ == "__main__":
    setup_chroma()
