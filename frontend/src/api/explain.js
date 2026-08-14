import apiClient from './client';

export const getExplainabilityGraph = async (predictionId) => {
  const response = await apiClient.get(`/explain/${predictionId}`);
  return response.data;
};
