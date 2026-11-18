from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from rdkit import Chem
from rdkit.Chem import AllChem

router = APIRouter(prefix="/molecule", tags=["Molecule"])

class MoleculeRequest(BaseModel):
    smiles: str

class MoleculeResponse(BaseModel):
    sdf_data: str

def _smiles_to_sdf(smiles: str) -> str:
    """Convert a SMILES string to a 3D SDF block using RDKit."""
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        raise ValueError("Invalid SMILES string")
    
    mol = Chem.AddHs(mol)
    params = AllChem.ETKDGv3()
    params.randomSeed = 42
    AllChem.EmbedMolecule(mol, params)
    AllChem.UFFOptimizeMolecule(mol)
    
    return Chem.MolToMolBlock(mol)

@router.post("/structure", response_model=MoleculeResponse)
def generate_3d_structure(request: MoleculeRequest):
    """
    Generate a 3D conformer SDF representation from a SMILES string.
    Note: These are computationally generated coordinates for visualization, 
    not experimentally validated structures.
    """
    try:
        sdf_block = _smiles_to_sdf(request.smiles)
        return {"sdf_data": sdf_block}
        
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid SMILES provided: {str(e)}"
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate 3D structure"
        )

import requests

def _fetch_smiles_from_pubchem(drug_name: str) -> str:
    """Fetch SMILES from PubChem REST API as a fallback."""
    try:
        url = f"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/{drug_name}/property/SMILES/JSON"
        response = requests.get(url, timeout=5)
        if response.status_code == 200:
            data = response.json()
            props = data.get("PropertyTable", {}).get("Properties", [])
            if props:
                prop = props[0]
                return prop.get("SMILES") or prop.get("CanonicalSMILES") or prop.get("IsomericSMILES") or ""
    except Exception as e:
        print(f"PubChem fallback failed for {drug_name}: {e}")
    return ""

@router.get("/drug/{drug_id}", response_model=MoleculeResponse)
def get_drug_structure(drug_id: str):
    """
    Look up a drug's SMILES from Neo4j by its DrugBank ID, then
    generate and return the 3D SDF structure. Fallback to PubChem if missing.
    """
    try:
        from app.database.neo4j import neo4j_db
        session = neo4j_db.get_session()
        result = session.run(
            "MATCH (d:Drug {id: $id}) RETURN d.smiles AS smiles, d.name AS name",
            id=drug_id
        )
        record = result.single()
        session.close()
        
        if not record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No drug found for ID {drug_id}"
            )
            
        smiles = record["smiles"]
        drug_name = record["name"]
        
        if not smiles:
            # Fallback to PubChem API using the drug's name
            smiles = _fetch_smiles_from_pubchem(drug_name)
            
        if not smiles:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No SMILES found for drug {drug_id} ({drug_name})"
            )
        
        sdf_block = _smiles_to_sdf(smiles)
        return {"sdf_data": sdf_block}
        
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid SMILES for drug {drug_id}: {str(e)}"
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate structure for drug {drug_id}: {str(e)}"
        )

