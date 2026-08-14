import pandas as pd
import numpy as np
import os

os.makedirs('data', exist_ok=True)

# Generate mock PrimeKG dataset
np.random.seed(42)

# Create some nodes
drugs = [{'id': f'DB{i:05d}', 'name': f'Drug_{i}', 'type': 'drug'} for i in range(1, 601)]
diseases = [{'id': f'MONDO:{i:07d}', 'name': f'Disease_{i}', 'type': 'disease'} for i in range(1, 201)]
proteins = [{'id': str(i), 'name': f'Protein_{i}', 'type': 'gene/protein'} for i in range(1000, 1500)]

rows = []
# Drug-Disease (treats)
for _ in range(800):
    d = np.random.choice(drugs)
    s = np.random.choice(diseases)
    rows.append({
        'relation': 'indication',
        'display_relation': 'indication',
        'x_id': d['id'], 'x_type': d['type'], 'x_name': d['name'],
        'y_id': s['id'], 'y_type': s['type'], 'y_name': s['name']
    })

# Drug-Protein (targets)
for _ in range(1200):
    d = np.random.choice(drugs)
    p = np.random.choice(proteins)
    rows.append({
        'relation': 'target',
        'display_relation': 'target',
        'x_id': d['id'], 'x_type': d['type'], 'x_name': d['name'],
        'y_id': p['id'], 'y_type': p['type'], 'y_name': p['name']
    })

# Protein-Disease (associates)
for _ in range(1500):
    p = np.random.choice(proteins)
    s = np.random.choice(diseases)
    rows.append({
        'relation': 'disease-protein',
        'display_relation': 'disease-protein',
        'x_id': p['id'], 'x_type': p['type'], 'x_name': p['name'],
        'y_id': s['id'], 'y_type': s['type'], 'y_name': s['name']
    })

df = pd.DataFrame(rows)
# Add required columns
df['x_index'] = np.random.randint(0, 10000, size=len(df))
df['x_source'] = 'source'
df['y_index'] = np.random.randint(0, 10000, size=len(df))
df['y_source'] = 'source'

df.to_csv('data/kg.csv', index=False)
print("Generated mock kg.csv with", len(df), "rows for sample run.")
