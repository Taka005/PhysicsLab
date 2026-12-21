"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  apiClient,
  getAccessToken,
  refreshAccessToken,
  setAccessToken,
  withAuthHeaders,
} from "@/lib/api";

const ACCESS_TOKEN_REFRESH_INTERVAL = 25 * 60 * 1000;
const ACCESS_TOKEN_REFRESH_CHECK_INTERVAL = 60 * 1000;

export type ApiUser = {
  id: string;
  name: string | null;
  avatarUrl: string | null;
  createdAt: number;
  updatedAt: number;
};

type ApiContextType = {
  user: ApiUser | null;
  isAuthenticated: boolean;
  isApiOnline: boolean;
  refreshAuth: () => Promise<boolean>;
  refreshApiStatus: () => Promise<boolean>;
  setUser: React.Dispatch<React.SetStateAction<ApiUser | null>>;
};

const ApiContext = createContext<ApiContextType | null>(null);

export function ApiProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [isApiOnline, setIsApiOnline] = useState(false);

  const refreshApiStatus = useCallback(async () => {
    try {
      const res = await apiClient.index.$get();
      const isOnline = res.ok;
      setIsApiOnline(isOnline);

      return isOnline;
    } catch {
      setIsApiOnline(false);

      return false;
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      await refreshAccessToken();
      const res = await apiClient.users.me.$get(
        {},
        { headers: await withAuthHeaders() }
      );

      if (res.ok) {
        setUser(await res.json());

        return true;
      } else {
        setAccessToken(null);
        setUser(null);

        return false;
      }
    } catch {
      setAccessToken(null);
      setUser(null);
      
      return false;
    }
  }, []);

  useEffect(() => {
    let isActive = true;

    (async () => {
      const isOnline = await refreshApiStatus();
      if (!isActive) return;

      if (isOnline) {
        await refreshAuth();
      } else {
        setUser(null);
      }
    })();

    return () => {
      isActive = false;
    };
  }, [refreshApiStatus, refreshAuth]);

  useEffect(() => {
    if (!user) return;

    let isActive = true;
    let isRefreshing = false;
    let lastRefreshAt = Date.now();

    const refresh = async () => {
      if (
        !isActive ||
        isRefreshing ||
        Date.now() - lastRefreshAt < ACCESS_TOKEN_REFRESH_INTERVAL
      ) {
        return;
      }

      isRefreshing = true;
      const currentToken = getAccessToken();

      try {
        await refreshAccessToken();
        lastRefreshAt = Date.now();
      } catch (error) {
        if (isActive && currentToken !== null && getAccessToken() === null) {
          setUser(null);
        } else if (isActive) {
          console.error("アクセストークンの定期更新に失敗しました", error);
        }
      } finally {
        isRefreshing = false;
      }
    };

    const intervalId = window.setInterval(() => refresh(),ACCESS_TOKEN_REFRESH_CHECK_INTERVAL);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user]);

  return (
    <ApiContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isApiOnline,
        refreshAuth,
        refreshApiStatus,
        setUser,
      }}
    >
      {children}
    </ApiContext.Provider>
  );
}

export function useApi() {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error("useAppはAppProvider内で使用する必要があります");
  }

  return context;
}
