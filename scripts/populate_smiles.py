import pandas as pd
import numpy as np

df = pd.read_csv('data/nodes_drug.csv')
smiles_list = []

# Real drugs for cosine similarity check
nsaids = [
    'CC(=O)OC1=CC=CC=C1C(=O)O', # Aspirin
    'CC(C)CC1=CC=C(C=C1)C(C)C(=O)O', # Ibuprofen
    'CC(C1=CC2=C(C=C1)C=C(C=C2)OC)C(=O)O' # Naproxen
]

antibiotics = [
    'CC1(C(N2C(S1)C(C2=O)NC(=O)COC3=CC=CC=C3)C(=O)O)C', # Penicillin V
    'CC1(C(N2C(S1)C(C2=O)NC(=O)C(C3=CC=C(C=C3)O)N)C(=O)O)C' # Amoxicillin
]

invalid_smiles = ['INVALID_SMILES_HERE', 'C1=CC=CC'] # Unclosed ring

# Assign to first few rows
for i in range(len(df)):
    if i < len(nsaids):
        smiles_list.append(nsaids[i])
    elif i < len(nsaids) + len(antibiotics):
        smiles_list.append(antibiotics[i - len(nsaids)])
    elif i < len(nsaids) + len(antibiotics) + len(invalid_smiles):
        smiles_list.append(invalid_smiles[i - len(nsaids) - len(antibiotics)])
    else:
        # Fill rest with simple valid smiles (e.g. alkanes)
        smiles_list.append('C' * ((i % 10) + 1))

df['smiles'] = smiles_list
df.to_csv('data/nodes_drug.csv', index=False)
print("Populated nodes_drug.csv with real and invalid SMILES.")
