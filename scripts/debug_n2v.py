import networkx as nx
import pandas as pd
import numpy as np
import os

# Emulate compute_node2vec_embeddings topology construction
print("Loading edge lists...")
targets = pd.read_csv("data/edges_targets.csv")
treats = pd.read_csv("data/edges_treats.csv")
associates = pd.read_csv("data/edges_associates.csv")

edge_lists = [
    ("drug", "protein", targets, "drug_id", "protein_id"),
    ("drug", "disease", treats, "drug_id", "disease_id"),
    ("protein", "disease", associates, "protein_id", "disease_id")
]

g = nx.Graph()
for (src_prefix, dst_prefix, df, src_col, dst_col) in edge_lists:
    for _, row in df.iterrows():
        u = f"{src_prefix}_{row[src_col]}"
        v = f"{dst_prefix}_{row[dst_col]}"
        g.add_edge(u, v)

print(f"NX Graph created with {g.number_of_nodes()} nodes and {g.number_of_edges()} edges.")

disease_nodes = [n for n in g.nodes() if n.startswith("disease_")]
protein_nodes = [n for n in g.nodes() if n.startswith("protein_")]
drug_nodes = [n for n in g.nodes() if n.startswith("drug_")]

print(f"Disease nodes in NX Graph: {len(disease_nodes)}")
print(f"Protein nodes in NX Graph: {len(protein_nodes)}")
print(f"Drug nodes in NX Graph: {len(drug_nodes)}")

# Check degree of disease nodes
if len(disease_nodes) > 0:
    degrees = [g.degree(n) for n in disease_nodes]
    print(f"Average degree of disease nodes: {np.mean(degrees):.2f}")
    print(f"Min degree: {np.min(degrees)}, Max degree: {np.max(degrees)}")
    isolated = [n for n in disease_nodes if g.degree(n) == 0]
    print(f"Isolated disease nodes: {len(isolated)}")
