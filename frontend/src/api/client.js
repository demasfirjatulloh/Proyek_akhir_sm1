import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("smart_canteen_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";
    const isLoginRequest = url.includes("/auth/login");

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem("smart_canteen_token");
      if (window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
    }

    return Promise.reject(error);
  }
);

export function getErrorMessage(error, fallback = "Terjadi kesalahan. Coba lagi.") {
  const detail = error?.response?.data?.detail;

  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }

  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => item?.msg || item?.detail || "")
      .filter(Boolean);
    if (messages.length > 0) return messages.join("\n");
  }

  if (error?.response?.data?.message) {
    return String(error.response.data.message);
  }

  if (error?.request) {
    return "Tidak ada respons dari server. Periksa koneksi backend.";
  }

  return error?.message || fallback;
}

export default api;