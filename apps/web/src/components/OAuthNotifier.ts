"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useApi } from "@/context/ApiContext";

export function OAuthNotifier() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const handledRef = useRef<string | null>(null);
  const { refreshAuth } = useApi();

  useEffect(() => {
    const notice = searchParams.get("oauth");
    if (!notice) return;

    const key = `${pathname}?${searchParams.toString()}`;
    if(handledRef.current === key) return;
    handledRef.current = key;

    if(notice === "succeed"){
      (async () => {
        const isAuthenticated = await refreshAuth();
        if (isAuthenticated) {
          toast.success("ログインに成功しました");
        } else {
          toast.error("ログインに失敗しました",{
            description: "もう一度ログインしてください"
          });
        }
      })();
    }else if(notice === "failed"){
      toast.error("ログインに失敗しました");
    }else if(notice === "logout"){
      toast.success("ログアウトしました");
    }

    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("oauth");
    const nextQuery = nextParams.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  }, [searchParams, pathname, router]);

  return null;
}