"use client";

import { useApi } from "@/context/ApiContext";
import { useCanvasExport } from "@/context/CanvasExportContext";
import { useEngine } from "@/context/EngineContext";
import { apiClient, withAuthHeaders } from "@/lib/api";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type SharedWorld = {
  worlds: {
    id: string;
    title: string;
    data: string;
    createdAt: number;
  };
  users: {
    name: string | null;
  } | null;
};

async function getErrorMessage(response: {
  json: () => Promise<unknown>;
  status: number;
}): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (
    typeof body === "object" &&
    body !== null &&
    "message" in body &&
    typeof body.message === "string"
  ) {
    return body.message;
  }

  return `APIエラー (${response.status})`;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("サムネイル画像を読み込めませんでした"));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("サムネイル画像を読み込めませんでした"));
    reader.readAsDataURL(blob);
  });
}

export default function WorldShare() {
  const engine = useEngine();
  const { exporter } = useCanvasExport();
  const { user, isAuthenticated } = useApi();
  const [activeTab, setActiveTab] = useState<"everyone" | "mine" | "upload">("everyone");
  const [worlds, setWorlds] = useState<SharedWorld[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (activeTab === "upload" || (activeTab === "mine" && !user)) return;

    let cancelled = false;
    setIsLoading(true);

    const loadWorlds = async () => {
      try {
        const response = await apiClient.worlds.$get(
          activeTab === "mine" && user ? { query: { userId: user.id } } : {}
        );
        if (!response.ok) {
          throw new Error(await getErrorMessage(response));
        }

        const result: SharedWorld[] = await response.json();
        if (!cancelled) setWorlds(result);
      } catch (error) {
        console.log(error);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadWorlds();

    return () => {
      cancelled = true;
    };
  }, [activeTab, user]);

  const handleLoad = (world: SharedWorld) => {
    if (!engine) return;

    try {
      engine.import(world.worlds.data);
      toast.success("ロードしました");
    } catch (error) {
      toast.error("ワールドの読み込みに失敗しました", {
        description: error instanceof Error ? error.message : "不明なエラーが発生しました",
      });
    }
  };

  const handleUpload = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!engine || !exporter || isUploading) return;

    setIsUploading(true);
    try {
      const data = engine.export();
      if (data.length > 10000) {
        throw new Error("ワールドデータがAPIの上限（10000文字）を超えています");
      }

      const image = await exporter();
      if (image.type !== "image/png") {
        throw new Error("サムネイル画像をPNG形式で作成できませんでした");
      }
      if (image.size > 3 * 1024 * 1024) {
        throw new Error("サムネイル画像がAPIの上限（3MB）を超えています");
      }

      const thumbnail = await blobToDataUrl(image);
      const response = await apiClient.worlds.upload.$post(
        { json: { title: title.trim(), data, thumbnail } },
        { headers: await withAuthHeaders() }
      );
      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      setTitle("");
      toast.success("投稿しました");
    } catch (error) {
      toast.error("投稿に失敗しました", {
        description: error instanceof Error ? error.message : "不明なエラーが発生しました",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (world: SharedWorld) => {
    try {
      const response = await apiClient.worlds[":id"].$delete(
        { param: { id: world.worlds.id } },
        { headers: await withAuthHeaders() }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      setWorlds((current) => current.filter((item) => item.worlds.id !== world.worlds.id));
      toast.success("作品を削除しました");
    } catch (error) {
      toast.error("作品を削除できませんでした");
    }
  };

  if (!engine) return null;

  const isMineTab = activeTab === "mine";

  return (
    <div className="h-full min-h-0 p-4 flex flex-col gap-3 text-sm">
      <div className="flex shrink-0 border-b border-gray-400">
        <button
          onClick={() => setActiveTab("everyone")}
          className={`flex-1 pb-2 font-medium text-center transition-colors border-b-2 focus:outline-none ${
            activeTab === "everyone"
              ? "border-blue-500 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          みんなの作品
        </button>
        <button
          onClick={() => setActiveTab("mine")}
          className={`flex-1 pb-2 font-medium text-center transition-colors border-b-2 focus:outline-none ${
            activeTab === "mine"
              ? "border-blue-500 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          自分の作品
        </button>
        <button
          onClick={() => setActiveTab("upload")}
          className={`flex-1 pb-2 font-medium text-center transition-colors border-b-2 focus:outline-none ${
            activeTab === "upload"
              ? "border-blue-500 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          投稿
        </button>
      </div>
      {activeTab !== "upload" && (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          {!isAuthenticated && isMineTab ? (
            <div className="flex flex-1 items-center justify-center text-center text-gray-500">
              この機能はログインをすることで利用できます
            </div>
          ) : isLoading ? (
            <div className="flex flex-1 items-center justify-center text-center text-gray-500">
              読み込み中...
            </div>
          ) : worlds.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-center text-gray-500">
              作品はまだありません
            </div>
          ) : (
            worlds.map((item) => (
              <div
                key={item.worlds.id}
                className="flex shrink-0 items-center gap-3 rounded-lg border border-gray-300 bg-gray-50/60 px-3 py-2"
              >
                <img
                  src={apiClient.worlds[":id"].thumbnail.$url({
                    param: { id: item.worlds.id },
                  }).toString()}
                  className="h-20 w-30 shrink-0 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold" title={item.worlds.title}>
                    {item.worlds.title}
                  </p>
                  {!isMineTab && (
                    <p className="truncate text-xs text-gray-500">
                      {item.users?.name ?? "存在しないユーザー"}
                    </p>
                  )}
                  <p className="text-xs text-gray-500">
                    {new Date(item.worlds.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex w-20 shrink-0 flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoad(item)}
                    className="w-full rounded-md border border-blue-500 bg-white px-2 py-1 text-blue-500 transition-colors hover:bg-blue-50 disabled:opacity-50"
                  >
                    ロード
                  </button>
                  {isMineTab && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="w-full rounded-md border border-red-500 bg-white px-2 py-1 text-red-500 transition-colors hover:bg-red-50 disabled:opacity-50"
                    >
                      削除
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
      {activeTab === "upload" && (
        <div className="flex flex-1 items-center justify-center">
          {!isAuthenticated ? (
            <div className="text-center text-gray-500">
              この機能はログインをすることで利用できます
            </div>
          ) : (
            <form onSubmit={handleUpload} className="flex w-full max-w-sm flex-col gap-3">
              <label htmlFor="shared-world-title" className="font-medium text-gray-700">
                作品名
              </label>
              <input
                id="shared-world-title"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                minLength={3}
                maxLength={100}
                required
                className="rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                placeholder="3〜100文字で作品名を設定"
              />
              <button
                type="submit"
                disabled={isUploading || !exporter}
                className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isUploading ? "投稿中..." : "投稿する"}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}