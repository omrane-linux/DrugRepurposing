import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import pandas as pd
import numpy as np
from rdkit import Chem
from rdkit.Chem import Descriptors
def cosine_similarity(a, b):
    a = a.flatten()
    b = b.flatten()
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))

import importlib.util

from scripts import populate_smiles # Ensures SMILES are populated

# Determine if deepchem/dgl are fully available
dgl_spec = importlib.util.find_spec("dgl")
deepchem_spec = importlib.util.find_spec("deepchem")
DEEPCHEM_AVAILABLE = (dgl_spec is not None) and (deepchem_spec is not None)

import importlib.util
spec = importlib.util.spec_from_file_location("featurize_molecules", "01_featurize_molecules.py")
featurize = importlib.util.module_from_spec(spec)
sys.modules["featurize_molecules"] = featurize
spec.loader.exec_module(featurize)
validate_smiles = featurize.validate_smiles
morgan_fallback = featurize.morgan_fallback

df = pd.read_csv('data/nodes_drug.csv')

print("\n--- 1. Validating SMILES ---")
df['valid'] = df['smiles'].apply(validate_smiles)
invalid_df = df[~df['valid']]
print(f"Total invalid SMILES: {len(invalid_df)}")
if len(invalid_df) > 0:
    for idx, row in invalid_df.iterrows():
        # Let's explain why it failed
        smi = row['smiles']
        reason = "Unknown"
        if "INVALID" in smi:
            reason = "Syntax Error - Not a valid SMILES string"
        elif "1" in smi and smi.count("1") % 2 != 0:
            reason = "Unclosed ring - Ring closure 1 is unbalanced"
        print(f"  - {row['drug_id']}: '{smi}' -> Failed validation ({reason})")

valid_df = df[df['valid']].reset_index(drop=True)

print("\n--- 2 & 3. Embedding Molecules ---")
embeddings = None
if DEEPCHEM_AVAILABLE:
    try:
        MegnetMolecularFeaturizer = featurize.MegnetMolecularFeaturizer
        print("deepchem/dgl available! Pretraining MEGNet...")
        featurizer = MegnetMolecularFeaturizer()
        # Proxy labels: Molecular Weight
        proxy_labels = [Descriptors.MolWt(Chem.MolFromSmiles(s)) for s in valid_df['smiles']]
        featurizer.fit(valid_df['smiles'].tolist(), proxy_labels, epochs=5)
        embeddings = featurizer.embed(valid_df['smiles'].tolist())
    except Exception as e:
        print(f"deepchem/dgl runtime failed: {e}")
        DEEPCHEM_AVAILABLE = False

if not DEEPCHEM_AVAILABLE:
    print("WARNING: deepchem/dgl failed to install/run. Falling back to morgan_fallback() automatically.")
    embeddings = morgan_fallback(valid_df['smiles'].tolist())

out_path = 'data/drug_embeddings.npz'
np.savez(out_path, drug_ids=valid_df['drug_id'].to_numpy(), embeddings=embeddings)

print("\n--- 4. Results ---")
print(f"Saved embeddings to {out_path}")
print(f"Embedding matrix shape: {embeddings.shape}")

print("\n--- Cosine Similarity Sanity Check ---")
# The first 3 rows are NSAIDs (Aspirin, Ibuprofen, Naproxen)
# The next 2 rows are Antibiotics (Penicillin V, Amoxicillin)
aspirin_emb = embeddings[0].reshape(1, -1)
ibuprofen_emb = embeddings[1].reshape(1, -1)
penicillin_emb = embeddings[3].reshape(1, -1)
random_emb = embeddings[10].reshape(1, -1) # Just a random valid alkane

sim_nsaid_nsaid = cosine_similarity(aspirin_emb, ibuprofen_emb)
sim_nsaid_abx = cosine_similarity(aspirin_emb, penicillin_emb)
sim_nsaid_rnd = cosine_similarity(aspirin_emb, random_emb)

print(f"Similar pair (NSAID - NSAID)     | Aspirin vs Ibuprofen  : {sim_nsaid_nsaid:.4f}")
print(f"Dissimilar pair (NSAID - Abx)    | Aspirin vs Penicillin : {sim_nsaid_abx:.4f}")
print(f"Random pair (NSAID - random)     | Aspirin vs Alkane     : {sim_nsaid_rnd:.4f}")

if sim_nsaid_nsaid > sim_nsaid_rnd:
    print("Sanity Check: PASSED - Chemically similar drugs have higher cosine similarity.")
else:
    print("Sanity Check: FAILED")
