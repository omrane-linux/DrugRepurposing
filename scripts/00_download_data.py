import os
import requests

def download_primekg(out_path="data/kg.csv"):
    """
    Downloads the PrimeKG dataset from Harvard Dataverse.
    Note: The file is approximately 1.7GB.
    """
    url = "https://dataverse.harvard.edu/api/access/datafile/6180620"
    print(f"Downloading PrimeKG from {url}...")
    
    with requests.get(url, stream=True) as r:
        r.raise_for_status()
        with open(out_path, 'wb') as f:
            for chunk in r.iter_content(chunk_size=8192):
                f.write(chunk)
    print("PrimeKG download complete.")

if __name__ == "__main__":
    os.makedirs("data", exist_ok=True)
    out_file = "data/kg.csv"
    if not os.path.exists(out_file):
        download_primekg(out_file)
    else:
        print("PrimeKG already exists.")
