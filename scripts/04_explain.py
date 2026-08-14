"""
Phase 4 — Explainable AI.

Uses PyG's built-in Explainer (GNNExplainer algorithm) to find the subgraph
of proteins/genes that most influenced a specific drug-disease prediction.
Returns node/edge importance so the backend can render the "3-4 hop"
explanatory path.

Note: PyG's Explainer works most directly on homogeneous GNNs. For a
HeteroData model, the common workaround (used below) is to wrap the model's
forward pass with a fixed drug/disease pair and explain w.r.t. the protein
subgraph feeding into it, treating the heterogeneous edge_index_dict as
context rather than something Explainer perturbs directly. If you outgrow
this wrapper approach, `torch_geometric.explain` also has an
`experimental` heterogeneous mode worth checking against your installed PyG
version — the API has moved around across releases.
"""

import torch

import sys, os
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from models.gnn_model import RepurposingGNN

def explain_via_occlusion(model, x_dict, edge_index_dict, drug_id, disease_id):
    """Computes edge importance by removing each edge one by one and measuring
    the drop in the predicted score. Simple, foolproof fallback for HeteroData."""
    model.eval()
    with torch.no_grad():
        base_logits, _ = model(x_dict, edge_index_dict, torch.tensor([drug_id]), torch.tensor([disease_id]))
        base_score = torch.sigmoid(base_logits).item()
        
        edge_importances = {et: torch.zeros(edge_index_dict[et].size(1)) for et in edge_index_dict}
        
        for et in edge_index_dict:
            ei = edge_index_dict[et]
            for i in range(ei.size(1)):
                # Mask out edge i
                mask = torch.ones(ei.size(1), dtype=torch.bool)
                mask[i] = False
                masked_ei = ei[:, mask]
                
                # Copy dict and replace this edge type
                masked_dict = dict(edge_index_dict)
                masked_dict[et] = masked_ei
                
                # Forward pass
                logits, _ = model(x_dict, masked_dict, torch.tensor([drug_id]), torch.tensor([disease_id]))
                score = torch.sigmoid(logits).item()
                
                # Importance is how much the score DROPPED
                edge_importances[et][i] = base_score - score
                
    return edge_importances

from models.inference import extract_subgraph

def explain_prediction(model_path: str, data_path: str, drug_id: int, disease_id: int,
                        hidden_channels: int = 128, out_channels: int = 64):
    data = torch.load(data_path, weights_only=False)
    model = RepurposingGNN(hidden_channels, out_channels, data.metadata(), conv_type="gat")
    model.load_state_dict(torch.load(model_path, weights_only=True))
    model.eval()

    x_dict = {nt: data[nt].x for nt in data.node_types}
    edge_index_dict = {et: data[et].edge_index for et in data.edge_types}

    subset, edge_index, edge_mask = extract_subgraph(data, drug_id, disease_id)

    logits, _ = model(x_dict, edge_index_dict,
                       torch.tensor([drug_id]), torch.tensor([disease_id]))
    score = torch.sigmoid(logits).item()

    print(f"Predicted repurposing score: {score:.4f}")
    print(f"Explanatory subgraph: {subset.numel()} nodes within 4 hops")
    print("Running occlusion-based edge-importance fallback...")
    importances = explain_via_occlusion(model, x_dict, edge_index_dict, drug_id, disease_id)
    
    # Flatten and sort to find top edges
    all_edges = []
    for et, imp_tensor in importances.items():
        ei = edge_index_dict[et]
        for i in range(ei.size(1)):
            all_edges.append({
                "type": et,
                "src": ei[0, i].item(),
                "dst": ei[1, i].item(),
                "importance": imp_tensor[i].item()
            })
            
    all_edges.sort(key=lambda x: x["importance"], reverse=True)
    
    print("\nTop 5 most important edges (largest score drop when removed):")
    for i, edge in enumerate(all_edges[:5]):
        if edge["importance"] > 0:
            print(f"  {i+1}. {edge['type'][0]}[{edge['src']}] -{edge['type'][1]}-> {edge['type'][2]}[{edge['dst']}] : drop = {edge['importance']:.4f}")
        else:
            if i == 0:
                print("  (No edges positively contributed to the score)")
            break
        
    return {
        "score": score,
        "subgraph_nodes": subset.tolist(),
        "subgraph_edge_index": edge_index.tolist(),
    }


if __name__ == "__main__":
    explain_prediction("models/repurposing_gnn.pth", "data/hetero_graph.pt",
                        drug_id=0, disease_id=0)
