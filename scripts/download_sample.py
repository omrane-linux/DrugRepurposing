import requests
import os

os.makedirs("data", exist_ok=True)
url = "https://dataverse.harvard.edu/api/access/datafile/6180620"
out_path = "data/kg_sample.csv"

print(f"Downloading sample from {url}...")
with requests.get(url, stream=True) as r:
    r.raise_for_status()
    with open(out_path, 'wb') as f:
        lines = 0
        for chunk in r.iter_lines():
            if chunk:
                f.write(chunk + b'\n')
                lines += 1
            if lines > 100000:
                break
print("Done.")
