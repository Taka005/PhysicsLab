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

export async function getAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
  const token = forceRefresh || !getAccessToken()
    ? await refreshAccessToken()
    : getAccessToken()!;

  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function callWithAuth<T>(
  request: (headers: Record<string, string>) => Promise<Response>
): Promise<T> {
  let res = await request(await getAuthHeaders());

  if (res.status === 401) {
    const freshHeaders = await getAuthHeaders(true);
    res = await request(freshHeaders);
  }

  if (!res.ok) {
    throw new Error(`API error: ${res.status}`);
  }

  return res.json() as Promise<T>;
}