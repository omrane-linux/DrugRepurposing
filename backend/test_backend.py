from app.database.neo4j import neo4j_db
from app.routers.molecule import _smiles_to_sdf, _fetch_smiles_from_pubchem

session = neo4j_db.get_session()
result = session.run("MATCH (d:Drug {id: $id}) RETURN d.smiles AS smiles, d.name AS name", id="DB04845")
record = result.single()
session.close()
print(record)
smiles = record["smiles"]
if not smiles:
    smiles = _fetch_smiles_from_pubchem(record["name"])
print("SMILES:", smiles)
try:
    sdf = _smiles_to_sdf(smiles)
    print(sdf[:50])
except Exception as e:
    print("ERROR:", e)
