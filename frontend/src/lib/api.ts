import axios from "axios";

const demo = import.meta.env.VITE_DEMO === "true";

export const api = axios.create({
  adapter: demo ? async config => (await import("../demo/adapter")).demoAdapter(config) : axios.defaults.adapter,
  baseURL: demo ? undefined : import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:8000/api/v1" : "/api/v1"),
  withCredentials: !demo,
  headers: {
    "Content-Type": "application/json",
  },
});

// Concurrent requests must share a single refresh because cookies rotate.
let refresh: Promise<unknown> | undefined;

if (!demo) api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    if (error.response?.status !== 401 || !request || request._retry ||
        ["/auth/login", "/auth/register", "/auth/refresh"].includes(request.url)) {
      throw error;
    }
    request._retry = true;
    refresh ??= api.post("/auth/refresh").finally(() => { refresh = undefined; });
    try {
      await refresh;
    } catch (failure) {
      if (axios.isAxiosError(failure) && failure.response?.status === 401) {
        window.dispatchEvent(new Event("session-expired"));
      }
      throw failure;
    }
    return api(request);
  }
);
