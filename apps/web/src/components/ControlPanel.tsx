"use client";

import { useEngine } from "@/context/EngineContext";
import { useEngineState } from "@/hooks/useEngineState";
import Link from "next/link";
import { useRef, useState } from "react";
import Draggable from "react-draggable";
import EnvSettings from "./settings/EnvSettings";
import SpawnSettings from "./settings/SpawnSettings";
import SettingPanel from "./settings/SettingPanel";
import SelectField from "./ui/SelectField";
import FillSettings from "./settings/FillSettings";
import { useToolMode } from "@/context/ToolModeContext";
import ConnectionSettings from "./settings/ConnectionSettings";
import EditSettings from "./settings/EditSettings";
import { useEditState } from "@/context/EditContext";
import ScriptManager from "./managers/ScriptManager";
import WorldManager from "./managers/WorldManager";
import WorldShare from "./managers/WorldShare";

export default function ControlPanel() {
  const engine = useEngine();
  const state = useEngineState();
  const { setSelectedObjectId, setSelectedObjectType } = useEditState();
  const [isSettingOpen, setIsSettingOpen] = useState(false);
  const [isScriptManagerOpen, setIsScriptManagerOpen] = useState(false);
  const [isWorldManagerOpen, setIsWorldManagerOpen] = useState(false);
  const [isWorldShareOpen, setIsWorldShareOpen] = useState(false);
  const settingNodeRef = useRef<HTMLDivElement>(null);
  const scriptManagerNodeRef = useRef<HTMLDivElement>(null);
  const worldManagerNodeRef = useRef<HTMLDivElement>(null);
  const worldShareNodeRef = useRef<HTMLDivElement>(null);
  const { mode, setMode } = useToolMode();

  if (!engine) return null;

  const modeOptions = [
    { label: "生成", value: "spawn" },
    { label: "充填", value: "fill" },
    { label: "移動", value: "move" },
    { label: "削除", value: "delete" },
    { label: "編集", value: "edit" },
    { label: "接続", value: "connect" },
    { label: "切断", value: "disconnect" }
  ];

  return (
    <>
      <div className="w-80 h-full bg-white rounded-lg shadow-sm p-4 flex flex-col gap-2 overflow-y-auto scrollbar-none">
        <div className="flex flex-col gap-2">
          <details className="group rounded-lg border border-gray-200 bg-gray-50 text-sm">
            <summary className="flex text-center list-none items-center justify-center px-3 py-2 font-medium text-gray-700 hover:bg-gray-100">
              ヘルプ・情報
            </summary>
            <div className="flex flex-col border-t border-gray-200 p-2">
              <Link href="/docs" className="rounded px-2 py-1.5 text-gray-700 hover:bg-gray-100">
                ドキュメント
              </Link>
              <Link
                href="https://github.com/Taka005/PhysicsLab/"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded px-2 py-1.5 text-gray-700 hover:bg-gray-100"
              >
                GitHub
              </Link>
              <div className="my-1 border-t border-gray-200" />
              <Link href="/terms" className="rounded px-2 py-1.5 text-gray-700 hover:bg-gray-100">
                利用規約
              </Link>
              <Link href="/privacy" className="rounded px-2 py-1.5 text-gray-700 hover:bg-gray-100">
                プライバシーポリシー
              </Link>
            </div>
          </details>
          <div className="flex gap-2">
            {state.isStarted ? (
              <button
                onClick={() => engine.stop()}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition focus:outline-none"
              >
                停止
              </button>
            ) : (
              <button
                onClick={() => engine.start()}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition focus:outline-none"
              >
                実行
              </button>
            )}
            <button
              onClick={() => engine.step()}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition disabled:bg-gray-300 focus:outline-none"
              disabled={state.isStarted}
            >
              ステップ
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setIsSettingOpen(!isSettingOpen)}
              className="flex-1 px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition focus:outline-none"
            >
              設定
            </button>
            <button
              onClick={() => engine.clear()}
              className="flex-1 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition focus:outline-none"
            >
              リセット
            </button>
          </div>
        </div>
        <hr className="my-1 border-t border-gray-400" />
        <EnvSettings/>
        <hr className="my-1 border-t border-gray-400" />
        <SelectField
          label="モード"
          value={mode}
          options={modeOptions}
          onChange={(value) => {
            setMode(value);

            setSelectedObjectId(null);
            setSelectedObjectType(null);
          }}
        />
        <hr className="my-1 border-t border-gray-400" />
        {mode == "spawn" && (
        <SpawnSettings/>
        )}
        {mode == "fill" && (
        <FillSettings/>
        )}
        {mode == "connect" && (
        <ConnectionSettings/>
        )}
        {mode == "edit" && (
        <EditSettings/>
        )}
      </div>
      {isSettingOpen && (
      <Draggable handle=".setting-handle" nodeRef={settingNodeRef} bounds="body">
        <div ref={settingNodeRef} className="absolute top-10 right-100 w-72 rounded-lg border-white bg-white/80 shadow-xl backdrop-blur-md overflow-hidden z-50">
          <div className="setting-handle text-gray-700 px-4 py-2 flex justify-between items-center cursor-move text-sm font-semibold border-b border-gray-200/70">
            <span>設定</span>
            <button
              onClick={() => setIsSettingOpen(false)}
              className="cursor-pointer rounded px-2 text-gray-600 hover:bg-gray-200/70 focus:outline-none"
            >
              ✕
            </button>
          </div>
          <SettingPanel onOpenScriptManager={() => setIsScriptManagerOpen((prev) => !prev)} onOpenWorldManager={() => setIsWorldManagerOpen((prev) => !prev)} onOpenWorldShare={() => setIsWorldShareOpen((prev) => !prev)} />
        </div>
      </Draggable>
      )}
      {isScriptManagerOpen && (
      <Draggable handle=".scriptManagerHandle" nodeRef={scriptManagerNodeRef} bounds="body">
        <div ref={scriptManagerNodeRef} className="absolute top-50 right-50 rounded-lg border-white bg-white/80 shadow-xl backdrop-blur-md overflow-hidden z-50 w-[750px] h-[500px] flex flex-col">
          <div className="scriptManagerHandle text-gray-700 px-4 py-2 flex justify-between items-center cursor-move text-sm font-semibold border-b border-gray-200/70">
            <span>スクリプト管理</span>
            <button
              onClick={() => setIsScriptManagerOpen((prev) => !prev)}
              className="cursor-pointer rounded px-2 text-gray-600 hover:bg-gray-200/70 focus:outline-none"
            >
              ✕
            </button>
          </div>
          <ScriptManager/>
        </div>
      </Draggable>
      )}
      {isWorldManagerOpen && (
      <Draggable handle=".worldManagerHandle" nodeRef={worldManagerNodeRef} bounds="body">
        <div ref={worldManagerNodeRef} className="absolute top-50 right-120 rounded-lg border-white bg-white/80 shadow-xl backdrop-blur-md overflow-hidden z-50 w-70 flex flex-col">
          <div className="worldManagerHandle text-gray-700 px-4 py-2 flex justify-between items-center cursor-move text-sm font-semibold border-b border-gray-200/70">
            <span>ワールド管理</span>
            <button
              onClick={() => setIsWorldManagerOpen((prev) => !prev)}
              className="cursor-pointer rounded px-2 text-gray-600 hover:bg-gray-200/70 focus:outline-none"
            >
              ✕
            </button>
          </div>
          <WorldManager/>
        </div>
      </Draggable>
      )}
      {isWorldShareOpen && (
      <Draggable handle=".worldShareHandle" nodeRef={worldShareNodeRef} bounds="body">
        <div ref={worldShareNodeRef} className="absolute top-50 right-120 rounded-lg border-white bg-white/80 shadow-xl backdrop-blur-md overflow-hidden z-50 w-[750px] h-[500px] flex flex-col">
          <div className="worldShareHandle text-gray-700 px-4 py-2 flex justify-between items-center cursor-move text-sm font-semibold border-b border-gray-200/70">
            <span>ワールド共有</span>
            <button
              onClick={() => setIsWorldShareOpen((prev) => !prev)}
              className="cursor-pointer rounded px-2 text-gray-600 hover:bg-gray-200/70 focus:outline-none"
            >
              ✕
            </button>
          </div>
          <WorldShare/>
        </div>
      </Draggable>
      )}
    </>
  )
}