"""
Phase 3 — Model Architecture.

Heterogeneous GraphSAGE/GAT encoder over (Drug, Disease, Protein) nodes and
(targets, treats, associates + reverse) edges, with a dot-product decoder for
Drug-Disease link prediction.

Zero-shot note: because disease node features come from Node2Vec + (optionally)
DisGeNET attributes rather than from the training edges themselves, the model
can score a Drug against a disease it never saw a "treats" edge for during
training, as long as that disease has at least one "associates" edge to a
protein the model has learned about. That's the mechanism behind the Phase 3
zero-shot requirement — it's not automatic, it depends on disease nodes having
non-trivial features and at least one graph connection.
"""

import torch
import torch.nn as nn
import torch.nn.functional as F
from torch_geometric.nn import HeteroConv, SAGEConv, GATConv, Linear


class HeteroGNNEncoder(nn.Module):
    def __init__(self, hidden_channels: int, out_channels: int,
                 metadata, conv_type: str = "sage", num_layers: int = 2):
        super().__init__()
        self.node_types, self.edge_types = metadata

        # Per-node-type input projection so heterogeneous feature dims
        # (MEGNet+Node2Vec for drugs vs Node2Vec-only for disease/protein)
        # land in the same hidden space before message passing.
        self.input_proj = nn.ModuleDict({
            nt: Linear(-1, hidden_channels) for nt in self.node_types
        })

        self.convs = nn.ModuleList()
        for _ in range(num_layers):
            conv_dict = {}
            for et in self.edge_types:
                if conv_type == "gat":
                    conv_dict[et] = GATConv((-1, -1), hidden_channels, add_self_loops=False)
                else:
                    conv_dict[et] = SAGEConv((-1, -1), hidden_channels)
            self.convs.append(HeteroConv(conv_dict, aggr="sum"))

        self.output_proj = nn.ModuleDict({
            nt: Linear(hidden_channels, out_channels) for nt in self.node_types
        })

    def forward(self, x_dict, edge_index_dict):
        x_dict = {nt: F.relu(self.input_proj[nt](x)) for nt, x in x_dict.items()}
        for conv in self.convs:
            x_dict = conv(x_dict, edge_index_dict)
            x_dict = {nt: F.relu(x) for nt, x in x_dict.items()}
        x_dict = {nt: self.output_proj[nt](x) for nt, x in x_dict.items()}
        return x_dict


class LinkPredictor(nn.Module):
    """Dot-product decoder over (drug_emb, disease_emb) pairs, passed through
    a small MLP so the score isn't purely linear-separable in embedding space."""

    def __init__(self, in_channels: int):
        super().__init__()
        self.lin1 = nn.Linear(in_channels * 2, in_channels)
        self.lin2 = nn.Linear(in_channels, 1)

    def forward(self, drug_emb, disease_emb):
        h = torch.cat([drug_emb, disease_emb], dim=-1)
        h = F.relu(self.lin1(h))
        return self.lin2(h).squeeze(-1)


class RepurposingGNN(nn.Module):
    def __init__(self, hidden_channels: int, out_channels: int, metadata, conv_type: str = "sage"):
        super().__init__()
        self.encoder = HeteroGNNEncoder(hidden_channels, out_channels, metadata, conv_type)
        self.predictor = LinkPredictor(out_channels)

    def forward(self, x_dict, edge_index_dict, drug_idx, disease_idx):
        z_dict = self.encoder(x_dict, edge_index_dict)
        drug_emb = z_dict["drug"][drug_idx]
        disease_emb = z_dict["disease"][disease_idx]
        return self.predictor(drug_emb, disease_emb), z_dict
