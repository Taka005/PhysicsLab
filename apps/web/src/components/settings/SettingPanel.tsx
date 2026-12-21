"use client";

import { useEffect, useState } from "react";
import OtherPanel from "./panels/OtherPanel";
import { apiClient } from "@/lib/api";
import DisplayPanel from "./panels/DisplayPanel";
import DataPanel from "./panels/DataPanel";

type SettingPanelProps = {
  onOpenScriptManager: () => void;
  onOpenWorldManager: () => void;
  onOpenWorldShare: () => void;
};

export default function SettingPanel({ onOpenScriptManager, onOpenWorldManager, onOpenWorldShare }: SettingPanelProps) {
  const [activeTab, setActiveTab] = useState<"display" | "data" | "others">("display");
  const [isApiOnline, setIsApiOnline] = useState(false);

  useEffect(()=>{
    (async()=>{
      try{
        const res = await apiClient.index.$get();

        setIsApiOnline(res.ok);
      }catch{
        setIsApiOnline(false);
      }
    })();
  },[]);

  return (
    <>
      <div className="p-4 flex flex-col gap-3 text-sm">
        <div className="flex border-b border-gray-400">
          <button
            onClick={() => setActiveTab("display")}
            className={`flex-1 pb-2 font-medium text-center transition-colors border-b-2 focus:outline-none ${
              activeTab === "display"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            表示設定
          </button>
          <button
            onClick={() => setActiveTab("data")}
            className={`flex-1 pb-2 font-medium text-center transition-colors border-b-2 focus:outline-none ${
              activeTab === "data"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            データ管理
          </button>
          <button
            onClick={() => setActiveTab("others")}
            className={`flex-1 pb-2 font-medium text-center transition-colors border-b-2 focus:outline-none ${
              activeTab === "others"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            その他
          </button>
        </div>
        {activeTab === "display" && (
          <DisplayPanel/>
        )}
        {activeTab === "data" && (
          <DataPanel onOpenScriptManager={onOpenScriptManager} onOpenWorldManager={onOpenWorldManager} />
        )}
        {activeTab === "others" && (
          <>
            {isApiOnline ? (
              <OtherPanel onOpenWorldShare={onOpenWorldShare}/>
            ) : (
              <div className="flex flex-col gap-2">
                APIサーバーが停止しているため、利用できません
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}