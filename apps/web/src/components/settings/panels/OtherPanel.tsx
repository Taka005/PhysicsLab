"use client";

import { useEngine } from "@/context/EngineContext";
import { useEffect, useState } from "react";
import GoogleIcon from "../../ui/GoogleIcon";
import { apiClient, getAccessToken, withAuthHeaders } from "@/lib/api";
import Link from "next/link";
import InputField from "@/components/ui/InputField";

type User = {
 id: string;
 name: string | null;
 avatarUrl: string | null;
 createdAt: number;
 updatedAt: number;
}

export default function OtherPanel() {
  const engine = useEngine();
  const [userInfo, setUserInfo] = useState<User|null>(null);

  if (!engine) return null;

  useEffect(()=>{
    (async()=>{
      if(!getAccessToken()) return null;

      let res = await apiClient.users.me.$post(
        {},
        { headers: await withAuthHeaders() }
      );

      if(!res.ok) return null;

      const user = await res.json();

      setUserInfo(user);
    })();
  },[])

  if(userInfo){
    return (
      <div className="flex flex-col gap-2">
        <InputField
          label="ユーザー名"
          value={userInfo.name ?? ""}
          onChange={(e) => {

          }}
          required={false}
        />
        <hr className="my-1 border-t border-gray-400" />
        <Link
          href={`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/logout`}
          className="flex items-center justify-center gap-2 rounded bg-red-500 px-4 py-2 text-white hover:bg-red-600"
        >
          <span>ログアウト</span>
        </Link>
      </div>
    )
  }else{
    return (
      <div className="flex flex-col gap-2">
        {process.env.NEXT_PUBLIC_API_BASE_URL && (
          <Link
            href={`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/login`}
            className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            <GoogleIcon/>
            <span>Googleでログイン</span>
          </Link>
        )}
        <p className="text-center">ログインするとワールドを投稿できます</p>
      </div>
    );
  }
}