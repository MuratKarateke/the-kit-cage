import axios from "axios";

export const api = axios.create({
  baseURL: "/api",
  timeout: import.meta.env.PROD ? 30000 : 5000,
  withCredentials: true,
  headers: {
    "X-Kit-Cage-Request": "1",
  },
});
