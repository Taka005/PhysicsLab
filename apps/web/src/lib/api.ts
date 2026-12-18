import { hc } from "hono/client";
import type { AppType } from "@physicslab/api";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const apiClient = hc<AppType>(apiUrl);

