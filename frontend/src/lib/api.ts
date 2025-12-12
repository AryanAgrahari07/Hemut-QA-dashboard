import axios from 'axios';
import { AuthResponse, Question, QuestionStatus } from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: async (username: string, email: string, password: string): Promise<AuthResponse> => {
    const response = await api.post('/auth/register', { username, email, password });
    return response.data;
  },

  login: async (username: string, password: string): Promise<AuthResponse> => {
    const response = await api.post('/auth/login', { username, password });
    return response.data;
  },

  getMe: async (): Promise<{ user_id: number; username: string; email: string; is_admin: boolean }> => {
    const response = await api.get('/auth/me');
    return response.data;
  },
};

export const questionsAPI = {
  getAll: async (): Promise<Question[]> => {
    const response = await api.get('/questions/');
    return response.data;
  },

  create: async (message: string, guestName?: string): Promise<Question> => {
    const response = await api.post('/questions/', { message, guest_name: guestName });
    return response.data;
  },

  addAnswer: async (questionId: number, message: string, guestName?: string) => {
    const response = await api.post(`/questions/${questionId}/answers`, {
      message,
      guest_name: guestName,
    });
    return response.data;
  },

  updateStatus: async (questionId: number, status: QuestionStatus) => {
    const response = await api.patch(`/questions/${questionId}/status`, { status });
    return response.data;
  },
};

export default api;