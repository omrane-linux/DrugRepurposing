"""
Phase 3 — Training Pipeline + Evaluation.

Trains RepurposingGNN on the "treats" edge type using random negative sampling
(unconnected drug-disease pairs). Holds out a fraction of *diseases entirely*
(not just edges) so evaluation measures true zero-shot generalization to
diseases the model never trained a "treats" edge against — this is the
hold-out set of "rare diseases" called for in the plan.
"""

import numpy as np
import torch
import torch.nn.functional as F
from sklearn.metrics import roc_auc_score

import sys, os
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from models.gnn_model import RepurposingGNN


def negative_sample(num_drugs, num_diseases, positive_pairs_set, n_samples, holdout_diseases=None):
    neg = []
    while len(neg) < n_samples:
        d = np.random.randint(0, num_drugs)
        s = np.random.randint(0, num_diseases)
        if holdout_diseases is not None and s in holdout_diseases:
            continue
        if (d, s) not in positive_pairs_set:
            neg.append((d, s))
    return np.array(neg)


def zero_shot_disease_split(data, holdout_frac: float = 0.15, seed: int = 42):
    """Removes a random subset of diseases' 'treats' edges entirely from
    training, keeping them only in the eval set. This is the difference
    between "held-out edges" (transductive, easier) and "held-out disease
    nodes" (the zero-shot claim in Phase 3) — do not skip this distinction,
    it's the whole point of the requirement."""
    rng = np.random.default_rng(seed)
    edge_index = data["drug", "treats", "disease"].edge_index.numpy()
    num_diseases = data["disease"].x.shape[0]

    all_disease_ids = np.arange(num_diseases)
    n_holdout = int(num_diseases * holdout_frac)
    holdout_diseases = set(rng.choice(all_disease_ids, size=n_holdout, replace=False))

    train_mask = np.array([d not in holdout_diseases for d in edge_index[1]])
    train_edges = edge_index[:, train_mask]
    eval_edges = edge_index[:, ~train_mask]
    
    # Sanity-check for label leakage: confirm none of the eval_edges disease IDs appear in train_edges
    assert set(train_edges[1]).isdisjoint(set(eval_edges[1])), "Label leakage! Eval diseases found in train edges."
    
    return train_edges, eval_edges, holdout_diseases



def train(data_path: str = "data/hetero_graph.pt", hidden_channels: int = 128,
          out_channels: int = 64, epochs: int = 100, lr: float = 1e-3, conv_type: str = "sage"):
    data = torch.load(data_path, weights_only=False)
    train_edges, eval_edges, holdout_diseases = zero_shot_disease_split(data)

    num_drugs = data["drug"].x.shape[0]
    num_diseases = data["disease"].x.shape[0]
    positive_set = set(zip(train_edges[0], train_edges[1]))

    # Rebuild edge_index_dict with the zero-shot-safe training edges for "treats"
    x_dict = {nt: data[nt].x for nt in data.node_types}
    edge_index_dict = {et: data[et].edge_index for et in data.edge_types}
    edge_index_dict[("drug", "treats", "disease")] = torch.tensor(train_edges, dtype=torch.long)
    edge_index_dict[("disease", "rev_treats", "drug")] = torch.tensor(train_edges, dtype=torch.long).flip(0)

    model = RepurposingGNN(hidden_channels, out_channels, data.metadata(), conv_type=conv_type)
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)

    for epoch in range(1, epochs + 1):
        model.train()
        optimizer.zero_grad()

        pos_drug, pos_disease = train_edges[0], train_edges[1]
        neg_pairs = negative_sample(num_drugs, num_diseases, positive_set, len(pos_drug), holdout_diseases)
        neg_drug, neg_disease = neg_pairs[:, 0], neg_pairs[:, 1]
        
        # Enforce that holdout diseases never appear as negatives during training
        assert set(neg_disease).isdisjoint(holdout_diseases), "Holdout disease found in training negative samples!"

        drug_idx = torch.tensor(np.concatenate([pos_drug, neg_drug]), dtype=torch.long)
        disease_idx = torch.tensor(np.concatenate([pos_disease, neg_disease]), dtype=torch.long)
        labels = torch.tensor(
            np.concatenate([np.ones(len(pos_drug)), np.zeros(len(neg_drug))]), dtype=torch.float
        )

        logits, _ = model(x_dict, edge_index_dict, drug_idx, disease_idx)
        loss = F.binary_cross_entropy_with_logits(logits, labels)
        loss.backward()
        optimizer.step()

        if epoch % 10 == 0 or epoch == epochs:
            auc = evaluate(model, x_dict, edge_index_dict, eval_edges, num_drugs, num_diseases)
            print(f"epoch {epoch:3d} | loss {loss.item():.4f} | zero-shot AUC-ROC {auc:.4f}")

    torch.save(model.state_dict(), f"models/repurposing_gnn_{conv_type}.pth")
    print(f"Saved model. Zero-shot holdout diseases: {len(holdout_diseases)}")
    return model, auc


@torch.no_grad()
def evaluate(model, x_dict, edge_index_dict, eval_edges, num_drugs, num_diseases):
    model.eval()
    pos_drug, pos_disease = eval_edges[0], eval_edges[1]
    if len(pos_drug) == 0:
        return float("nan")
    positive_set = set(zip(pos_drug, pos_disease))
    neg_pairs = negative_sample(num_drugs, num_diseases, positive_set, len(pos_drug))

    drug_idx = torch.tensor(np.concatenate([pos_drug, neg_pairs[:, 0]]), dtype=torch.long)
    disease_idx = torch.tensor(np.concatenate([pos_disease, neg_pairs[:, 1]]), dtype=torch.long)
    labels = np.concatenate([np.ones(len(pos_drug)), np.zeros(len(neg_pairs))])

    logits, _ = model(x_dict, edge_index_dict, drug_idx, disease_idx)
    scores = torch.sigmoid(logits).numpy()
    return roc_auc_score(labels, scores)


if __name__ == "__main__":
    conv = sys.argv[1] if len(sys.argv) > 1 else "sage"
    train(conv_type=conv)
