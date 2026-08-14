import apiClient from './client';

export const getMoleculeStructure = async (smiles) => {
  const response = await apiClient.post('/molecule/structure', { smiles });
  return response.data;
};

export const getDrugStructure = async (drugId) => {
  const response = await apiClient.get(`/molecule/drug/${drugId}`);
  return response.data;
};
