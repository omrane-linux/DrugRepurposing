import requests
import time
import sys

BASE_URL = "http://127.0.0.1:8000/api/v1"

print("1. POST /predict (DB00103 to MONDO:0000180)")
resp = requests.post(f"{BASE_URL}/predict", json={"drug_id": "DB00103", "disease_id": "MONDO:0000180", "explain": True})
print("Response:", resp.json())
task_id = resp.json()["task_id"]

print("\n2. Poll /task/{id}")
for _ in range(30):
    resp = requests.get(f"{BASE_URL}/task/{task_id}")
    data = resp.json()
    if "status" not in data:
        print("Error fetching task:", data)
        break
    if data["status"] == "done":
        print("Final task response keys:", data.keys())
        print("Score:", data["result"].get("score"))
        print("Subgraph nodes count:", len(data["result"].get("subgraph", {}).get("node_indices", [])))
        break
    time.sleep(1)

if data["status"] != "done":
    print("Task did not complete in time")
    sys.exit(1)

prediction_id = data["result"]["prediction_id"]

print("\n3. GET /search?q=aspir&type=drug")
resp = requests.get(f"{BASE_URL}/search?q=aspir&type=drug")
print(f"Status Code: {resp.status_code}")
if resp.status_code == 200:
    print("Response:", resp.json())
else:
    print("Error Body:", resp.text)

print(f"\n3. GET /explain/{prediction_id}")
resp = requests.get(f"{BASE_URL}/explain/{prediction_id}")
data = resp.json()
print("Response keys:", data.keys())
print("Score:", data.get("score"))
print("Subgraph nodes count:", len(data.get("subgraph", {}).get("node_indices", [])))
print("First edge:", data.get("subgraph", {}).get("edge_index", [])[0][:5] if data.get("subgraph", {}).get("edge_index") else None)
