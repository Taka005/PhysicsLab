"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { apiClient, callWithAuth, refreshAccessToken } from "@/lib/api";

export function OAuthNotifier() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const handledRef = useRef<string | null>(null);

  useEffect(() => {
    const notice = searchParams.get("oauth");
    if (!notice) return;

    const key = `${pathname}?${searchParams.toString()}`;
    if (handledRef.current === key) return;
    handledRef.current = key;

    if (notice === "succeed") {
      (async () => {
        try{
          await refreshAccessToken();

          toast.success("ログインに成功しました");

          callWithAuth(async (headers) => {
            return apiClient.users.me.$post({}, { headers });
          })
            .then((data) => console.log(data))
            .catch(console.error);
        }catch(error){
          console.log(error);

          toast.error("ログインに失敗しました",{
            description: "もう一度ログインしてください"
          });
        }
      })();
    } else if (notice === "failed") {
      toast.error("ログインに失敗しました");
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