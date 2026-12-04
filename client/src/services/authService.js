import axios from 'axios';
import { readJSONStorage } from '../utils/storage';

let envUrl = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? 'https://mindflow-api-k5ex.onrender.com/api' : 'http://localhost:3000/api');
if (envUrl.endsWith('/')) envUrl = envUrl.slice(0, -1);
if (!envUrl.endsWith('/api')) envUrl += '/api';
const API_URL = envUrl + '/auth';

export const login = async (email, password) => {
    const response = await axios.post(`${API_URL}/login`, { email, password });
    if (response.data.token) {
        localStorage.setItem('user', JSON.stringify(response.data));
    }
    return response.data;
};

export const register = async (name, email, password) => {
    const response = await axios.post(`${API_URL}/register`, { name, email, password });
    if (response.data.token) {
        localStorage.setItem('user', JSON.stringify(response.data));
    }
    return response.data;
};

export const logout = () => {
    localStorage.removeItem('user');
};

export const getCurrentUser = () => {
    return readJSONStorage('user', null);
};
