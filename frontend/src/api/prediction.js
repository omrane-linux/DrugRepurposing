import apiClient from './client';

export const startPrediction = async (diseaseId) => {
  const response = await apiClient.get(`/rank/${diseaseId}`);
  return response.data; // { task_id, status }
};

export const startSpecificPrediction = async (drugId, diseaseId) => {
  const response = await apiClient.post('/predict', { drug_id: drugId, disease_id: diseaseId, explain: true });
  return response.data; // { task_id }
};

export const getTaskStatus = async (taskId) => {
  const response = await apiClient.get(`/task/${taskId}`);
  return response.data; // { task_id, status, prediction_id, error }
};

export const getPredictionResult = async (predictionId) => {
  const response = await apiClient.get(`/prediction/${predictionId}`);
  return response.data;
};

export const getPredictionHistory = async (limit = 50, offset = 0) => {
  const response = await apiClient.get('/history', { params: { limit, offset } });
  return response.data;
};

export const deletePredictionHistory = async (predictionId) => {
  const response = await apiClient.delete(`/history/${predictionId}`);
  return response.data;
};

