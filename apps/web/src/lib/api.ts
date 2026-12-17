import { hc } from "hono/client";
import type { AppType } from "@physicslab/api";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";

export const apiClient = hc<AppType>(apiUrl);

export const getApiHealth = () => apiClient.health.$get();
