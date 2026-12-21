"use client";

import { useEngine } from "@/context/EngineContext";
import { useEffect, useState } from "react";
import GoogleIcon from "../../ui/GoogleIcon";
import { apiClient, getAccessToken, withAuthHeaders } from "@/lib/api";
import Link from "next/link";
import InputField from "@/components/ui/InputField";
import { toast } from "sonner";

type User = {
  id: string;
  name: string | null;
  avatarUrl: string | null;
  createdAt: number;
  updatedAt: number;
};

type OtherPanelProps = {
  onOpenWorldShare: () => void;
};

export default function OtherPanel({ onOpenWorldShare }: OtherPanelProps) {
  const engine = useEngine();
  const [userInfo, setUserInfo] = useState<User | null>(null);
  const [editedName, setEditedName] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);

  useEffect(() => {
    let isActive = true;

    const loadUser = async () => {
      if (!getAccessToken()) return;

      try {
        const res = await apiClient.users.me.$get(
          {},
          { headers: await withAuthHeaders() }
        );

        if(res.ok){
          const user = await res.json();

          if (isActive) setUserInfo(user);
        }
      }catch{
        toast.error("ユーザー情報を取得できませんでした");
      }
    };

    loadUser();

    return () => {
      isActive = false;
    };
  }, []);

  if (!engine) return null;

  const handleSaveName = async() => {
    const name = editedName.trim();
    if (!userInfo || !name) return;

    try{
      const res = await apiClient.users.me.$post(
        { json: { name } },
        { headers: await withAuthHeaders() }
      );

      if(res.ok){
        const user = await res.json();
        setUserInfo(user);

        toast.success("ユーザー名を保存しました");
      }else{
        toast.error("ユーザー名を変更できませんでした");
      }
    }catch{
      toast.error("ユーザー名を変更できませんでした");
    }

    setIsEditingName(false);
  };

  if (userInfo) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <button
            onClick={onOpenWorldShare}
            className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition focus:outline-none"
          >
            ワールド共有
          </button>
        </div>
        <hr className="my-1 border-t border-gray-400" />
        <div className="flex justify-center pt-2">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-200 text-lg font-semibold text-gray-600">
            {userInfo.avatarUrl ? (
              <img
                src={userInfo.avatarUrl}
                alt="ユーザーアイコン"
                className="h-full w-full object-cover"
              />
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="h-8 w-8 fill-current"
              >
                <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.14 0-7.5 2.69-7.5 6v1h15v-1c0-3.31-3.36-6-7.5-6Z" />
              </svg>
            )}
          </div>
        </div>
        {isEditingName ? (
          <div className="flex flex-col gap-2">
            <InputField
              label="ユーザー名"
              value={editedName}
              onChange={(event) => setEditedName(event.target.value)}
              required
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingName(false)}
                className="rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleSaveName}
                disabled={editedName.trim().length < 3}
                className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                保存
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-gray-700">ユーザー名</span>
            <button
              type="button"
              onClick={() => {
                setEditedName(userInfo.name ?? "");
                setIsEditingName(true);
              }}
              className="w-full rounded-lg border border-gray-300 bg-gray-100 px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-200"
            >
              {userInfo.name || "ユーザー名を設定"}
            </button>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-gray-700">ユーザーID</span>
          <p className="break-all rounded-lg border border-gray-300 bg-gray-100 px-3 py-2 text-sm text-gray-700">
            {userInfo.id}
          </p>
        </div>
        <Link
          href={`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/logout`}
          className="flex items-center justify-center gap-2 rounded bg-red-500 px-4 py-2 text-white hover:bg-red-600 mt-2"
        >
          <span>ログアウト</span>
        </Link>
      </div>
    )
  } else {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <button
            onClick={onOpenWorldShare}
            className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition focus:outline-none"
          >
            ワールド共有
          </button>
        </div>
        <hr className="my-1 border-t border-gray-400" />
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