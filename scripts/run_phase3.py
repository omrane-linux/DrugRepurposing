import sys
import os
import shutil
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import importlib.util
spec = importlib.util.spec_from_file_location("train_script", "scripts/03_train.py")
train_script = importlib.util.module_from_spec(spec)
sys.modules["train_script"] = train_script
spec.loader.exec_module(train_script)

print("=== Training with SAGE ===")
_, auc_sage = train_script.train(conv_type="sage")

print("\n=== Training with GAT ===")
_, auc_gat = train_script.train(conv_type="gat")

print("\n=== Results ===")
print(f"SAGE AUC: {auc_sage:.4f}")
print(f"GAT AUC: {auc_gat:.4f}")

if auc_sage >= auc_gat:
    print(f"SAGE won by {auc_sage - auc_gat:.4f}")
    shutil.copy("models/repurposing_gnn_sage.pth", "models/repurposing_gnn.pth")
else:
    print(f"GAT won by {auc_gat - auc_sage:.4f}")
    shutil.copy("models/repurposing_gnn_gat.pth", "models/repurposing_gnn.pth")
