import apiClient from './client';

export const login = async (email, password) => {
  const formData = new URLSearchParams();
  formData.append('username', email); // FastAPI OAuth2 expects 'username'
  formData.append('password', password);

  const response = await apiClient.post('/auth/login', formData, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  if (response.data.access_token) {
    localStorage.setItem('token', response.data.access_token);
  }
  return response.data;
};

export const register = async (userData) => {
  const response = await apiClient.post('/auth/register', userData);
  return response.data;
};

export const getMe = async () => {
  const response = await apiClient.get('/auth/me');
  return response.data;
};

export const logout = () => {
  localStorage.removeItem('token');
};
