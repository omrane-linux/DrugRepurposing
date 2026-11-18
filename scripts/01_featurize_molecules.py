"""
Phase 2 — Molecular Embeddings.

Converts each drug's SMILES string into a dense embedding using DeepChem's
MEGNetModel. These become the initial feature vectors for Drug nodes in the
heterogeneous graph (see scripts/02_build_hetero_graph.py).

Why MEGNet here specifically: it does message passing over the molecular graph
(atoms as nodes, bonds as edges) plus a global "state" vector, which tends to
capture both local substructure and whole-molecule properties better than a
fixed-radius fingerprint. If DeepChem/dgl install issues block you, the
`morgan_fallback` function gives you a drop-in Morgan fingerprint replacement
of the same interface so the rest of the pipeline doesn't need to change.
"""

import numpy as np
import pandas as pd
try:
    from rdkit import Chem
    from rdkit.Chem import AllChem
    RDKIT_AVAILABLE = True
except ImportError:
    RDKIT_AVAILABLE = False

try:
    import deepchem as dc
    from deepchem.feat import MolGraphConvFeaturizer
    from deepchem.models import MEGNetModel
    DEEPCHEM_AVAILABLE = True
except ImportError:
    DEEPCHEM_AVAILABLE = False


def validate_smiles(smiles: str) -> bool:
    """Phase 1 cheminformatics check — reject unparseable SMILES before
    they reach featurization instead of failing deep inside DeepChem."""
    if not RDKIT_AVAILABLE:
        return True # Trust the SMILES in mock mode
    mol = Chem.MolFromSmiles(smiles)
    return mol is not None


def morgan_fallback(smiles_list, n_bits: int = 256, radius: int = 2) -> np.ndarray:
    """Morgan fingerprint fallback with the same (n_molecules, n_bits) shape
    MEGNet would produce, so downstream code is agnostic to which was used."""
    if not RDKIT_AVAILABLE:
        print("RDKit unavailable — falling back to random embeddings for pipeline testing")
        return np.random.randn(len(smiles_list), n_bits).astype(np.float32)

    out = np.zeros((len(smiles_list), n_bits), dtype=np.float32)
    for i, smi in enumerate(smiles_list):
        mol = Chem.MolFromSmiles(smi)
        if mol is None:
            continue
        fp = AllChem.GetMorganFingerprintAsBitVect(mol, radius, nBits=n_bits)
        out[i] = np.array(fp, dtype=np.float32)
    return out


class MegnetMolecularFeaturizer:
    """Wraps DeepChem's MEGNetModel to produce a fixed-size embedding per
    drug SMILES. Call `.fit(smiles_list)` once if you want the model's own
    graph-conv layers to be pretrained on a property-prediction proxy task
    before you use it purely as a feature extractor (recommended — a randomly
    initialized MEGNet is not a meaningful embedding space)."""

    def __init__(self, n_tasks: int = 1, node_out_feats: int = 64):
        if not DEEPCHEM_AVAILABLE:
            raise ImportError(
                "deepchem/dgl not installed — use morgan_fallback() instead, "
                "or `pip install deepchem dgl`."
            )
        self.featurizer = MolGraphConvFeaturizer(use_edges=True)
        self.model = MEGNetModel(
            n_tasks=n_tasks,
            node_out_feats=node_out_feats,
            mode="regression",
        )
        self.node_out_feats = node_out_feats

    def fit(self, smiles_list, labels, epochs: int = 30):
        """Pretrain on any available proxy label (e.g. LogP, a DrugBank
        property, or even a dummy constant if none exists — you mainly want
        the graph-conv weights to move off their random init)."""
        graphs = self.featurizer.featurize(smiles_list)
        dataset = dc.data.NumpyDataset(X=graphs, y=np.array(labels).reshape(-1, 1))
        self.model.fit(dataset, nb_epoch=epochs)

    def embed(self, smiles_list) -> np.ndarray:
        """Returns (n_molecules, node_out_feats) embeddings. Invalid SMILES
        get a zero vector — filter those upstream with validate_smiles()."""
        graphs = self.featurizer.featurize(smiles_list)
        dataset = dc.data.NumpyDataset(X=graphs)
        embeddings = self.model.predict_embedding(dataset)
        return np.asarray(embeddings)


def build_drug_embeddings(drugbank_csv: str, smiles_col: str = "smiles",
                           id_col: str = "drug_id", out_path: str = "data/drug_embeddings.npz"):
    df = pd.read_csv(drugbank_csv)
    
    if smiles_col not in df.columns:
        print(f"Column '{smiles_col}' not found in {drugbank_csv}. Falling back to random embeddings.")
        embeddings = np.random.randn(len(df), 256).astype(np.float32)
        np.savez(out_path, drug_ids=df[id_col].to_numpy(), embeddings=embeddings)
        print(f"Saved {embeddings.shape} embeddings to {out_path}")
        return embeddings

    df["valid"] = df[smiles_col].apply(validate_smiles)
    invalid_count = (~df["valid"]).sum()
    if invalid_count:
        print(f"Dropping {invalid_count} rows with unparseable SMILES")
    df = df[df["valid"]].reset_index(drop=True)

    if DEEPCHEM_AVAILABLE:
        featurizer = MegnetMolecularFeaturizer()
        # Placeholder proxy labels — replace with a real DrugBank property
        # (e.g. molecular weight) before pretraining in production.
        proxy_labels = [Chem.Descriptors.MolWt(Chem.MolFromSmiles(s)) for s in df[smiles_col]]
        featurizer.fit(df[smiles_col].tolist(), proxy_labels)
        embeddings = featurizer.embed(df[smiles_col].tolist())
    else:
        print("deepchem unavailable — falling back to Morgan fingerprints")
        embeddings = morgan_fallback(df[smiles_col].tolist())

    np.savez(out_path, drug_ids=df[id_col].to_numpy(), embeddings=embeddings)
    print(f"Saved {embeddings.shape} embeddings to {out_path}")
    return embeddings


if __name__ == "__main__":
    build_drug_embeddings("data/nodes_drug.csv")
