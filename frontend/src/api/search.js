import apiClient from './client';

export const searchEntities = async (query, type) => {
  const response = await apiClient.get(`/search`, {
    params: { q: query, type },
  });
  return response.data;
};
