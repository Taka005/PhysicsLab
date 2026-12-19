"use client";

import { useEngine } from "@/context/EngineContext";
import { ChangeEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { useSpawnState } from "@/context/SpawnContext";
import { useConnectionState } from "@/context/ConnectionContext";
import { useCanvasExport } from "@/context/CanvasExportContext";
type SettingPanelProps = {
  onOpenScriptManager: () => void;
  onOpenWorldManager: () => void;
};

export default function DataPanel({ onOpenScriptManager, onOpenWorldManager }: SettingPanelProps) {
  const engine = useEngine();
  const { updateSpawnConfig } = useSpawnState();
  const { updateConnectionConfig } = useConnectionState();
  const { exporter, gifRecorder } = useCanvasExport();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recordingControllerRef = useRef<AbortController | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  if (!engine||!gifRecorder) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (typeof content === "string") {
        try {
          engine.import(content);
          toast.success("ファイルを読み込みました");
        } catch {
          toast.error("ファイルの読み込みに失敗しました", {
            description: "ファイル形式が不正です"
          });
        }
      } else {
        toast.error("ファイルの読み込みに失敗しました", {
          description: "選択された形式が正しくありません"
        });
      }
    };

    reader.readAsText(file);
    e.target.value = "";
  };

  const handleDownload = () => {
    const blob = new Blob([engine.export()], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "world.json";
    document.body.appendChild(a);
    a.click();

    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePngDownload = async () => {
    if (!exporter) {
      toast.error("描画の準備ができていません");
      return;
    }

    try {
      const blob = await exporter();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "physics-lab.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error("描画を保存できませんでした", {
        description: error instanceof Error ? error.message : "不明なエラーが発生しました"
      });
    }
  };

  const handleGifRecord = async () => {
    if (recordingControllerRef.current) {
      recordingControllerRef.current.abort();
      return;
    }

    if (!gifRecorder) {
      toast.error("描画の準備ができていません");
      return;
    }

    const controller = new AbortController();
    recordingControllerRef.current = controller;

    setIsRecording(true);

    toast.info("録画を開始しました",{
      description: "最大10秒で自動的に保存します"
    });

    try {
      const blob = await gifRecorder(controller.signal);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "physics-lab.gif";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      toast.success("録画を終了しました");
    } catch (error) {
      toast.error("録画に失敗しました", {
        description: error instanceof Error ? error.message : "不明なエラーが発生しました"
      });
    } finally {
      recordingControllerRef.current = null;
      setIsRecording(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".json"
          className="hidden"
        />
      <div className="flex gap-2">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex-1 px-4 py-2 bg-sky-500 text-white rounded hover:bg-sky-600 transition focus:outline-none"
        >
          インポート
        </button>
        <button
          onClick={handleDownload}
          className="flex-1 px-4 py-2 bg-lime-500 text-white rounded hover:bg-lime-600 transition focus:outline-none"
        >
          エクスポート
        </button>
      </div>
      <div className="flex gap-2">
        <button
          onClick={handlePngDownload}
          className="flex-1 px-3 py-2 bg-indigo-500 text-white rounded hover:bg-indigo-600 transition focus:outline-none"
        >
          描画を保存
        </button>
        <button
          onClick={handleGifRecord}
          className="flex-1 px-3 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 transition focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isRecording ? "停止して保存" : "録画"}
        </button>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onOpenScriptManager}
          className="flex-1 px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600 transition focus:outline-none"
        >
          スクリプトの管理
        </button>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onOpenWorldManager}
          className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition focus:outline-none"
        >
          ワールドの管理
        </button>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => engine.clearTrack()}
          className="flex-1 px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition focus:outline-none"
        >
          トラッキングを削除
        </button>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => engine.scriptManager.resetMap()}
          className="flex-1 px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition focus:outline-none"
        >
          グローバル変数をリセット
        </button>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => {
            updateSpawnConfig({
              type: "circle",
              diameter: 15,
              mass: 10,
              stiffness: 0.8,
              width: 10,
              velocityX: 0,
              velocityY: 0,
              scriptId: null
            });

            updateConnectionConfig({
              type: "dynamic",
              stiffness: 0.8,
            });

            engine.reset();
          }}
          className="flex-1 px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition focus:outline-none"
        >
          デフォルト設定に戻す
        </button>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => {
            engine.clear(true);
            toast.success("リセットしました");
          }}
          className="flex-1 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition focus:outline-none"
        >
          すべてリセット
        </button>
      </div>
    </div>
  );
}