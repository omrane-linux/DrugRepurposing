import { create } from 'zustand';

export const useAppStore = create((set) => ({
  user: null,
  isAuthenticated: false,
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  
  // Search state
  searchQuery: '',
  setSearchQuery: (query) => set({ searchQuery: query }),
  searchResults: [],
  setSearchResults: (results) => set({ searchResults: results }),
  
  // Prediction state
  currentPrediction: null,
  predictionStatus: 'idle', // 'idle', 'queued', 'processing', 'completed', 'failed'
  setCurrentPrediction: (prediction) => set({ currentPrediction: prediction }),
  setPredictionStatus: (status) => set({ predictionStatus: status }),
}));
