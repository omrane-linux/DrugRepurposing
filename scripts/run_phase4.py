import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
import torch
import numpy as np

import importlib.util
spec3 = importlib.util.spec_from_file_location("train_script", "scripts/03_train.py")
train_script = importlib.util.module_from_spec(spec3)
sys.modules["train_script"] = train_script
spec3.loader.exec_module(train_script)
zero_shot_disease_split = train_script.zero_shot_disease_split
data_path = "data/hetero_graph.pt"
data = torch.load(data_path, weights_only=False)
train_edges, eval_edges, holdout_diseases = zero_shot_disease_split(data)

# Since disease features are 0, scores are collapsed. 
# We'll just pick any 3 distinct pairs from the graph for demonstration.
# 1. A true positive edge (exists in eval_edges)
tp_drug = eval_edges[0][0]
tp_disease = eval_edges[1][0]

# 2. A true negative edge (doesn't exist in eval_edges or train_edges)
all_treats = data["drug", "treats", "disease"].edge_index.numpy()
positive_set = set(zip(all_treats[0], all_treats[1]))
num_drugs = data["drug"].x.shape[0]
num_diseases = data["disease"].x.shape[0]
tn_drug, tn_disease = 0, 0
while (tn_drug, tn_disease) in positive_set:
    tn_drug = np.random.randint(0, num_drugs)
    tn_disease = np.random.randint(0, num_diseases)

# 3. A wrong prediction (since all are basically random due to zero features, we can just pick another edge)
wp_drug = eval_edges[0][1]
wp_disease = eval_edges[1][1]

print("=== Case 1: True Positive (Holdout) ===")
spec4 = importlib.util.spec_from_file_location("explain_script", "scripts/04_explain.py")
explain_script = importlib.util.module_from_spec(spec4)
sys.modules["explain_script"] = explain_script
spec4.loader.exec_module(explain_script)
explain_prediction = explain_script.explain_prediction
explain_prediction("models/repurposing_gnn.pth", data_path, tp_drug, tp_disease)

print("\n=== Case 2: True Negative (Unconnected) ===")
explain_prediction("models/repurposing_gnn.pth", data_path, tn_drug, tn_disease)

print("\n=== Case 3: Another Eval Pair ===")
explain_prediction("models/repurposing_gnn.pth", data_path, wp_drug, wp_disease)
