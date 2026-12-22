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
    avatarUrl: string | null;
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

    loadWorlds();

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
        throw new Error("ワールドデータが上限の10000文字を超えています");
      }

      const image = await exporter();
      if (image.type !== "image/png") {
        throw new Error("サムネイル画像をPNG形式で作成できませんでした");
      }

      if (image.size > 3 * 1024 * 1024) {
        throw new Error("サムネイル画像が上限の3MBを超えています");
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
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto scrollbar-none">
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
            <div className="grid grid-cols-3 items-stretch gap-2">
              {worlds.map((item) => (
                <div
                  key={item.worlds.id}
                  className="flex min-w-0 flex-col rounded-lg border border-gray-300 bg-gray-50/60 p-2"
                >
                  <img
                    src={apiClient.worlds[":id"].thumbnail.$url({
                      param: { id: item.worlds.id },
                    }).toString()}
                    className="aspect-video w-full shrink-0 rounded object-cover"
                  />
                  <div className="mt-2 flex min-w-0 items-center gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-200 text-gray-600">
                      {item.users?.avatarUrl ? (
                        <img
                          src={item.users.avatarUrl}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <svg
                          viewBox="0 0 24 24"
                          className="h-5 w-5 fill-current"
                          aria-hidden="true"
                        >
                          <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.14 0-7.5 2.69-7.5 6v1h15v-1c0-3.31-3.36-6-7.5-6Z" />
                        </svg>
                      )}
                    </div>
                    <p className="truncate text-xs text-gray-600">
                      {item.users?.name ?? "存在しないユーザー"}
                    </p>
                  </div>
                  <p className="mt-2 truncate font-semibold" title={item.worlds.title}>
                    {item.worlds.title}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {new Date(item.worlds.createdAt).toLocaleDateString("ja-JP", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  <div className="mt-auto flex gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => handleLoad(item)}
                      className="min-w-0 flex-1 rounded-md border border-blue-500 bg-white px-2 py-1 text-blue-500 transition-colors hover:bg-blue-50 disabled:opacity-50"
                    >
                      ロード
                    </button>
                    {isMineTab && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="min-w-0 flex-1 rounded-md border border-red-500 bg-white px-2 py-1 text-red-500 transition-colors hover:bg-red-50 disabled:opacity-50"
                      >
                        削除
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {activeTab === "upload" && (
        <div className="flex flex-1 flex-col items-center justify-center">
          {!isAuthenticated ? (
            <div className="text-center text-gray-500">
              この機能はログインをすることで利用できます
            </div>
          ) : (
            <>
              <form onSubmit={handleUpload} className="flex w-full max-w-sm flex-col gap-3">
                <label htmlFor="shared-world-title" className="font-medium text-gray-700">
                  タイトル
                </label>
                <input
                  id="shared-world-title"
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  minLength={3}
                  maxLength={30}
                  required
                  className="rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                  placeholder="3〜30文字でタイトルを設定"
                />
                <button
                  type="submit"
                  disabled={isUploading || !exporter}
                  className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isUploading ? "投稿中..." : "投稿する"}
                </button>
              </form>
              <div className="text-center text-gray-500 pt-5">
                投稿は1分に1回することができます
              </div>
              <div className="text-center text-gray-500">
                重複したデータを投稿することはできません
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}