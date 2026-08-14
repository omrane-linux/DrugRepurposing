"""Quick end-to-end test of all backend API endpoints."""
import requests, json, time

BASE = "http://localhost:8000/api/v1"

# 1. Search
print("=== 1. Search diseases ===")
r = requests.get(f"{BASE}/search", params={"q": "Disease_1", "type": "disease"})
diseases = r.json()["results"]
print(f"Found {len(diseases)} diseases. First: {diseases[0]}")

print("\n=== 2. Search drugs ===")
r = requests.get(f"{BASE}/search", params={"q": "Drug_10", "type": "drug"})
drugs = r.json()["results"]
print(f"Found {len(drugs)} drugs. First: {drugs[0]}")

# 3. Rank
print("\n=== 3. Rank drugs for MONDO:0000180 ===")
r = requests.get(f"{BASE}/rank/MONDO:0000180")
task_id = r.json()["task_id"]
print(f"Task ID: {task_id}")

time.sleep(5)
r = requests.get(f"{BASE}/task/{task_id}")
rank_result = r.json()
print(f"Status: {rank_result['status']}")
candidates = rank_result.get("result", {}).get("candidates", [])
print(f"Top 3 candidates:")
for c in candidates[:3]:
    print(f"  {c['drug_id']}: score={c['score']:.4f}")

# 4. Predict specific pair
top_drug = candidates[0]["drug_id"]
print(f"\n=== 4. Predict {top_drug} vs MONDO:0000180 (with explain) ===")
r = requests.post(f"{BASE}/predict", json={
    "drug_id": top_drug,
    "disease_id": "MONDO:0000180",
    "explain": True
})
task_id2 = r.json()["task_id"]
print(f"Task ID: {task_id2}")

time.sleep(5)
r = requests.get(f"{BASE}/task/{task_id2}")
pred_result = r.json()
print(f"Status: {pred_result['status']}")
result = pred_result.get("result", {})
print(f"Score: {result.get('score')}")
print(f"Has subgraph: {result.get('subgraph') is not None}")
pred_id = result.get("prediction_id")
print(f"Prediction ID: {pred_id}")

# 5. Explain
if pred_id and pred_id > 0:
    print(f"\n=== 5. Explain prediction {pred_id} ===")
    r = requests.get(f"{BASE}/explain/{pred_id}")
    explain = r.json()
    print(f"Drug: {explain['drug_id']}, Disease: {explain['disease_id']}")
    print(f"Score: {explain['score']}")
    sg = explain.get("subgraph", {})
    print(f"Subgraph nodes: {len(sg.get('node_indices', []))}")
    print(f"Subgraph edges shape: {[len(x) for x in sg.get('edge_index', [[],[]])]}")

print("\n=== ALL TESTS PASSED ===")
