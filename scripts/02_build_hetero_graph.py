"""
Phase 1 (Graph Structuring) + Phase 2 (Graph Embeddings).

Reads cleaned node/edge CSVs (Drug, Disease, Protein / Targets, Treats,
Associates) and assembles a PyG HeteroData object. Also runs Node2Vec over
the full graph structure to give every node a structural embedding — this is
concatenated with content features (MEGNet for drugs, whatever's available
for disease/protein) so no node type is left with only one feature source.

Expected input CSVs (adjust column names to match your PrimeKG/DisGeNET
cleaning output):
  nodes_drug.csv     : drug_id, name, ...
  nodes_disease.csv  : disease_id, name, ...
  nodes_protein.csv  : protein_id, name, ...
  edges_targets.csv  : drug_id, protein_id
  edges_treats.csv   : drug_id, disease_id
  edges_associates.csv : protein_id, disease_id
"""

import numpy as np
import pandas as pd
import json
import torch
import networkx as nx
from torch_geometric.data import HeteroData

from scipy.sparse.linalg import svds


def load_node_maps(data_dir: str):
    drugs = pd.read_csv(f"{data_dir}/nodes_drug.csv")
    diseases = pd.read_csv(f"{data_dir}/nodes_disease.csv")
    proteins = pd.read_csv(f"{data_dir}/nodes_protein.csv")

    drug_map = {v: i for i, v in enumerate(drugs["drug_id"])}
    disease_map = {v: i for i, v in enumerate(diseases["disease_id"])}
    protein_map = {v: i for i, v in enumerate(proteins["protein_id"])}
    return drugs, diseases, proteins, drug_map, disease_map, protein_map


def compute_node2vec_embeddings(edge_lists, dims: int = 64) -> nx.Graph:
    """Builds a plain NetworkX graph across all node types and generates structural
    embeddings using SVD (Spectral Embedding) as a pure-Python alternative to Node2Vec."""
    g = nx.Graph()
    for (src_prefix, dst_prefix, df, src_col, dst_col) in edge_lists:
        for _, row in df.iterrows():
            g.add_edge(f"{src_prefix}_{row[src_col]}", f"{dst_prefix}_{row[dst_col]}")

    node_list = list(g.nodes())
    node_to_idx = {n: i for i, n in enumerate(node_list)}
    
    print(f"Generating structural embeddings for {len(node_list)} nodes using SVD (Node2Vec alternative)...")
    
    # Compute adjacency matrix
    adj = nx.adjacency_matrix(g, nodelist=node_list).astype(float)
    
    # Run SVD
    u, s, vt = svds(adj, k=dims)
    embeddings = u @ np.diag(np.sqrt(s))
    
    class MockN2V:
        def __init__(self, emb_matrix, node_map):
            self.wv = {node: emb_matrix[idx] for node, idx in node_map.items()}
    
    return MockN2V(embeddings, node_to_idx), g


def build_hetero_data(data_dir: str = "data", drug_embedding_npz: str = "data/drug_embeddings.npz",
                       n2v_dims: int = 64) -> HeteroData:
    drugs, diseases, proteins, drug_map, disease_map, protein_map = load_node_maps(data_dir)

    targets = pd.read_csv(f"{data_dir}/edges_targets.csv")
    treats = pd.read_csv(f"{data_dir}/edges_treats.csv")
    associates = pd.read_csv(f"{data_dir}/edges_associates.csv")

    n2v_model, _ = compute_node2vec_embeddings(
        [("drug", "protein", targets, "drug_id", "protein_id"),
         ("drug", "disease", treats, "drug_id", "disease_id"),
         ("protein", "disease", associates, "protein_id", "disease_id")],
        dims=n2v_dims,
    )

    def n2v_vec(prefix, raw_id):
        key = f"{prefix}_{raw_id}"
        if key in n2v_model.wv:
            return n2v_model.wv[key]
        return np.zeros(n2v_dims, dtype=np.float32)  # unseen node -> zero structural vec

    # --- Drug features: MEGNet embedding concat Node2Vec ---
    dc_data = np.load(drug_embedding_npz, allow_pickle=True)
    dc_ids, dc_embs = dc_data["drug_ids"], dc_data["embeddings"]
    dc_lookup = {did: emb for did, emb in zip(dc_ids, dc_embs)}

    drug_feats = []
    for did in drugs["drug_id"]:
        mol_vec = dc_lookup.get(did, np.zeros(dc_embs.shape[1], dtype=np.float32))
        struct_vec = n2v_vec("drug", did)
        drug_feats.append(np.concatenate([mol_vec, struct_vec]))
    drug_feats = torch.tensor(np.stack(drug_feats), dtype=torch.float)

    # --- Disease / Protein features: structural only unless you wire in
    # DisGeNET attributes or a protein language model here ---
    disease_feats = torch.tensor(
        np.stack([n2v_vec("disease", d) for d in diseases["disease_id"]]), dtype=torch.float
    )
    protein_feats = torch.tensor(
        np.stack([n2v_vec("protein", p) for p in proteins["protein_id"]]), dtype=torch.float
    )

    data = HeteroData()
    data["drug"].x = drug_feats
    data["disease"].x = disease_feats
    data["protein"].x = protein_feats

    def to_edge_index(df, src_col, dst_col, src_map, dst_map):
        valid_df = df[df[src_col].isin(src_map) & df[dst_col].isin(dst_map)]
        src = valid_df[src_col].map(src_map).to_numpy()
        dst = valid_df[dst_col].map(dst_map).to_numpy()
        return torch.tensor(np.stack([src, dst]), dtype=torch.long)

    data["drug", "targets", "protein"].edge_index = to_edge_index(
        targets, "drug_id", "protein_id", drug_map, protein_map)
    data["drug", "treats", "disease"].edge_index = to_edge_index(
        treats, "drug_id", "disease_id", drug_map, disease_map)
    data["protein", "associates", "disease"].edge_index = to_edge_index(
        associates, "protein_id", "disease_id", protein_map, disease_map)

    # Reverse edges so message passing flows both directions (PyG HeteroConv
    # needs an explicit relation per direction)
    data["protein", "rev_targets", "drug"].edge_index = data["drug", "targets", "protein"].edge_index.flip(0)
    data["disease", "rev_treats", "drug"].edge_index = data["drug", "treats", "disease"].edge_index.flip(0)
    data["disease", "rev_associates", "protein"].edge_index = data["protein", "associates", "disease"].edge_index.flip(0)

    # Save id maps
    id_maps = {
        "drug_id_to_idx": drug_map,
        "disease_id_to_idx": disease_map,
        "protein_id_to_idx": protein_map
    }
    with open(f"{data_dir}/id_maps.json", "w") as f:
        json.dump(id_maps, f)

    torch.save(data, f"{data_dir}/hetero_graph.pt")
    
    print("\n--- HeteroData Summary ---")
    print(data)
    
    # Check for all-zero features
    def count_zero_features(node_type):
        feats = data[node_type].x
        zero_rows = (feats.abs().sum(dim=1) == 0).sum().item()
        return zero_rows, feats.shape[0]

    for ntype in ["drug", "disease", "protein"]:
        zeros, total = count_zero_features(ntype)
        if zeros > 0:
            print(f"WARNING: {ntype} has {zeros}/{total} nodes with ALL-ZERO features!")
        else:
            print(f"{ntype}: All {total} nodes have valid features.")

    print("\n--- Embedding Verification ---")
    print("Sample Disease Embeddings:")
    for i, d in enumerate(list(diseases["disease_id"])[:3]):
        vec = data["disease"].x[i]
        print(f"Disease {d}: sum={vec.sum().item():.4f}, std={vec.std().item():.4f}")
        print(f"Vector preview: {vec[:5].tolist()}")
    
    return data


if __name__ == "__main__":
    build_hetero_data()
