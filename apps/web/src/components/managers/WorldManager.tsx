"use client";

import { useEngine } from "@/context/EngineContext";
import { useCanvasExport } from "@/context/CanvasExportContext";
import { deleteThumbnail, getThumbnailId, saveThumbnail } from "@/lib/thumbnailStorage";
import { useEffect, useState, type MouseEvent } from "react";
import { toast } from "sonner";
import Thumbnail from "../ui/Thumbnail";

const STORAGE_KEY = "saveDataSlots";
const MAX_SLOT = 5;
const PRESET_SLOT = 3;

export default function WorldManagerPanel() {
  const engine = useEngine();
  const { exporter } = useCanvasExport();
  const [slots, setSlots] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"save" | "preset">("save");

  if (!engine) return null;

  useEffect(() => {
    try {
      const savedSlots = localStorage.getItem(STORAGE_KEY);
      if (!savedSlots) return;

      const parsed = JSON.parse(savedSlots);

      if(
        Array.isArray(parsed) &&
        parsed.length <= MAX_SLOT &&
        parsed.every((slot) =>
          typeof slot === "string" ||
          (typeof slot === "object" &&
            slot !== null &&
            typeof slot.id === "string" &&
            typeof slot.data === "string")
        )
      ){
        const restoredSlots: string[] = parsed.map((slot) =>
          typeof slot === "string" ? slot : slot.data
        );

        restoredSlots.forEach((data)=>{
          engine.parseValidData(data);
        });

        setSlots(restoredSlots);
      }else{
        toast.error("セーブデータの形式が不正です");
      }
    } catch (error) {
      toast.error("セーブデータを読み込めませんでした", {
        description: error instanceof Error ? error.message : "不明なエラーが発生しました"
      });
    }
  }, []);

  const updateSlots = (nextSlots: string[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSlots));

      setSlots(nextSlots);

      return true;
    } catch (error) {
      toast.error("保存できませんでした", {
        description: error instanceof Error ? error.message : "不明なエラーが発生しました",
      });

      return false;
    }
  };

  const handleSave = async () => {
    try {
      const data = engine.export();
      const thumbnailId = await getThumbnailId(data);
      let thumbnailError: unknown = null;

      if (exporter) {
        try {
          await saveThumbnail(thumbnailId, await exporter());
        } catch (error) {
          thumbnailError = error;
        }
      }

      if (updateSlots([...slots, data])) {
        toast.success("保存しました");
        if (thumbnailError) {
          console.log(thumbnailError);
          toast.error("サムネイル画像を保存できませんでした");
        }
      } else {
        if (!slots.includes(data)) {
          try {
            await deleteThumbnail(thumbnailId);
          } catch (error) {
            console.log(error);
            toast.error("サムネイル画像の処理に失敗しました");
          }
        }
      }
    } catch (error) {
      console.log(error);
      toast.error("ワールドの保存に失敗しました");
    }
  };

  const handleLoad = (index: number, event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();

    const data = slots[index];
    if (!data) return;

    try {
      engine.import(data);

      toast.success("ロードしました");
    } catch (error) {
      toast.error("ワールドの読み込みに失敗しました", {
        description: error instanceof Error ? error.message : "不明なエラーが発生しました"
      });
    }
  };

  const handlePresetLoad = async (index: number, event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();

    try {
      const response = await fetch(`/preset/${index + 1}.json`);
      if (!response.ok) {
        throw new Error("ファイルの取得に失敗しました");
      }

      const data = await response.text();

      engine.import(data);

      toast.success("ロードしました");
    } catch (error) {
      toast.error("ワールドの読み込みに失敗しました", {
        description: error instanceof Error ? error.message : "不明なエラーが発生しました"
      });
    }
  };

  const handleDelete = async (
    index: number,
    event: MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();

    const nextSlots = [...slots];
    const [deletedSlot] = nextSlots.splice(index, 1);

    if (updateSlots(nextSlots)) {
      toast.success("削除しました");
      if (!nextSlots.includes(deletedSlot)) {
        try {
          await deleteThumbnail(await getThumbnailId(deletedSlot));
        } catch (error) {
          toast.error("サムネイル画像を削除できませんでした", {
            description: error instanceof Error ? error.message : "不明なエラーが発生しました",
          });
        }
      }
    }
  };

  return (
    <div className="p-4 flex flex-col gap-3 text-sm">
      <div className="flex border-b border-gray-400">
        <button
          onClick={() => setActiveTab("save")}
          className={`flex-1 pb-2 font-medium text-center transition-colors border-b-2 focus:outline-none ${
            activeTab === "save"
              ? "border-blue-500 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          セーブ管理
        </button>
        <button
          onClick={() => setActiveTab("preset")}
          className={`flex-1 pb-2 font-medium text-center transition-colors border-b-2 focus:outline-none ${
            activeTab === "preset"
              ? "border-blue-500 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          プリセット
        </button>
      </div>
      {activeTab === "save" && (
      <div className="flex flex-col gap-2">
        {slots.map((slot, index) => (
        <div
          key={index}
          className="group flex items-center min-h-24 font-semibold gap-3 px-3 py-2 rounded-lg text-xs transition-colors bg-gray-50/60 hover:bg-gray-100/70 border border-gray-300"
        >
          <Thumbnail saveData={slot} />
          <div className="ml-auto flex w-20 shrink-0 flex-col gap-2 items-center">
            <button
              type="button"
              onClick={(event) => handleLoad(index, event)}
              disabled={!slot}
              className="w-full rounded-md border border-blue-500 bg-white px-2 py-1 text-blue-500 transition-colors hover:bg-blue-50 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ロード
            </button>
            <button
              type="button"
              onClick={(event) => handleDelete(index, event)}
              disabled={!slot}
              className="w-full rounded-md border border-red-500 bg-white px-2 py-1 text-red-500 transition-colors hover:bg-red-50 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
            >
              削除
            </button>
          </div>
        </div>
        ))}
        {slots.length < MAX_SLOT && (
        <div
          onClick={() => handleSave()}
          className="group flex items-center h-24 font-semibold justify-between gap-2 px-3 py-2 rounded-lg text-xs border border-dashed border-blue-400 cursor-pointer transition-colors hover:bg-blue-50/30"
        >
          <span className="truncate flex-1 ml-2 text-blue-500 hover:text-blue-600 text-center">
            ＋ セーブデータを追加
          </span>
        </div>
        )}
      </div>
      )}
      {activeTab === "preset" && (
        <div className="flex flex-col gap-2">
          {Array.from({ length: PRESET_SLOT }).map((_,index)=>(
          <div
            key={index}
            className="group flex items-center min-h-24 font-semibold gap-4 px-3 py-2 rounded-lg text-xs transition-colors bg-gray-50/60 hover:bg-gray-100/70 border border-gray-300"
          >
            <img
              src={`/preset/${index + 1}.png`}
              className="h-20 w-30 shrink-0 rounded object-cover"
            />
            <div className="ml-auto flex min-w-0 flex-1 flex-col gap-2 items-center">
              <span className="truncate text-gray-600">
                プリセット {index + 1}
              </span>
              <button
                type="button"
                onClick={(event) => handlePresetLoad(index, event)}
                className="w-full rounded-md border border-blue-500 bg-white px-3 py-1 text-blue-500 transition-colors hover:bg-blue-50 focus:outline-none"
              >
                ロード
              </button>
            </div>
          </div>
          ))}
        </div>
      )}
    </div>
  );
}