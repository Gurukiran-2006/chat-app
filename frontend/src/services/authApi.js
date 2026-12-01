import { request } from "./apiClient";

export const authApi = {
  me: () => request("/auth/me"),
  login: (email, password) => request("/auth/login", { method: "POST", body: { email, password } }),
  signup: (name, email, password) => request("/auth/signup", { method: "POST", body: { name, email, password } }),
  logout: () => request("/auth/logout", { method: "POST" }),
};
