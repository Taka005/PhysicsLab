"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  apiClient,
  refreshAccessToken,
  setAccessToken,
  withAuthHeaders,
} from "@/lib/api";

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
