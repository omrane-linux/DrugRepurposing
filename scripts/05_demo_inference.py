import sys
import os

# Add parent dir to path so we can import from models
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from models.inference import RepurposingEngine

def main():
    print("Instantiating RepurposingEngine (loading PyTorch models into memory)...")
    
    # Check imports directly in sys.modules to verify no deepchem/node2vec
    engine = RepurposingEngine(
        model_path="models/repurposing_gnn_gat.pth",
        graph_path="data/hetero_graph.pt",
        id_map_path="data/id_maps.json",
        conv_type="gat"
    )
    
    print("\n--- Verifying Imports ---")
    if 'deepchem' in sys.modules:
        print("FAIL: deepchem was imported!")
    else:
        print("PASS: deepchem is NOT in memory.")
        
    if 'node2vec' in sys.modules:
        print("FAIL: node2vec was imported!")
    else:
        print("PASS: node2vec is NOT in memory.")
    
    print("\n--- Running .predict() on 2 pairs ---")
    
    # 1. Predict a known pair (just grabbing one from the graph manually or using a known one if available)
    # Let's predict DB00001 to MONDO:0007739 (if it exists) or just the first drug and disease in our dict
    drug_id_1 = list(engine.drug_id_to_idx.keys())[0]
    disease_id_1 = list(engine.disease_id_to_idx.keys())[0]
    
    res1 = engine.predict(drug_id_1, disease_id_1, explain=True)
    print(f"Prediction for {drug_id_1} -> {disease_id_1}: Score = {res1['score']:.4f}")
    print(f"  Explanation Subgraph Nodes: {len(res1['subgraph']['node_indices'])}")
    
    drug_id_2 = list(engine.drug_id_to_idx.keys())[1]
    disease_id_2 = list(engine.disease_id_to_idx.keys())[1]
    
    res2 = engine.predict(drug_id_2, disease_id_2, explain=False)
    print(f"Prediction for {drug_id_2} -> {disease_id_2}: Score = {res2['score']:.4f}")
    
    print("\n--- Running .rank_candidates() for 1 disease ---")
    disease_to_rank = list(engine.disease_id_to_idx.keys())[2]
    print(f"Ranking top 10 drug candidates for {disease_to_rank}:")
    top_candidates = engine.rank_candidates(disease_to_rank, top_k=10)
    for i, c in enumerate(top_candidates):
        print(f"  {i+1}. Drug {c['drug_id']} | Score: {c['score']:.4f}")

if __name__ == "__main__":
    main()
