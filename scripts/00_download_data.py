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
        downloaded = 0
        total_size = int(r.headers.get('content-length', 0))
        with open(out_path, 'wb') as f:
            for chunk in r.iter_content(chunk_size=1024*1024):
                f.write(chunk)
                downloaded += len(chunk)
                if downloaded % (50 * 1024 * 1024) < 1024 * 1024:
                    print(f"Downloaded {downloaded / (1024*1024):.1f} MB...")
    print(f"PrimeKG download complete: {os.path.getsize(out_path) / (1024*1024):.2f} MB saved to {out_path}.")

if __name__ == "__main__":
    os.makedirs("data", exist_ok=True)
    out_file = "data/kg.csv"
    if not os.path.exists(out_file) or os.path.getsize(out_file) < 10 * 1024 * 1024:
        download_primekg(out_file)
    else:
        print(f"PrimeKG dataset already exists at {out_file} ({os.path.getsize(out_file) / (1024*1024):.2f} MB).")
