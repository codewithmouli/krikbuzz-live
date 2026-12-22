
import axios from "axios";

// Base URL of the Krikbuzz Live backend
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json"
  }
});

// Automatically attach the login token to API requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("krikbuzz_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;