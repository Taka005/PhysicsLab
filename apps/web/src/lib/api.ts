import { hc } from "hono/client";
import type { AppType } from "@physicslab/api";

const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL!;

export const apiClient = hc<AppType>(apiUrl,{
  init: {
    credentials: "include"
  }
});

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const res = await apiClient.auth.refresh.$post();
      if (!res.ok) {
        const err = await res.json();
        setAccessToken(null);

        throw new Error(JSON.stringify(err));
      }

      const data = await res.json();
      setAccessToken(data.accessToken);

      return data.accessToken;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

export async function withAuthHeaders(
  headers?: Record<string, string>,
  forceRefresh = false
): Promise<Record<string, string>> {
  const token =
    forceRefresh || !getAccessToken()
      ? await refreshAccessToken()
      : getAccessToken()!;

  return {
    ...headers,
    Authorization: `Bearer ${token}`,
  };
}