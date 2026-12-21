"use client";

import { useEngine } from "@/context/EngineContext";
import { useApi } from "@/context/ApiContext";
import { useState } from "react";

export default function WorldShare() {
  const engine = useEngine();
  const [activeTab, setActiveTab] = useState<"everyone" | "mine" | "upload">("everyone");
  const { isAuthenticated } = useApi();
  
  if (!engine) return null;

  return (
    <div className="h-full p-4 flex flex-col gap-3 text-sm">
      <div className="flex border-b border-gray-400">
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
          アップロード
        </button>
      </div>
      {activeTab === "everyone" && (
      <div className="flex-1 flex flex-col gap-2">

      </div>
      )}
      {activeTab === "mine" && (
        <div className="flex-1 flex items-center justify-center">
          {!isAuthenticated ? (
            <div className="text-center text-gray-500">
              この機能はログインをすることで利用できます
            </div>
          ) : (
            <div className="flex flex-col gap-2"></div>
          )}
        </div>
      )}
      {activeTab === "upload" && (
        <div className="flex-1 flex items-center justify-center">
          {!isAuthenticated ? (
            <div className="text-center text-gray-500">
              この機能はログインをすることで利用できます
            </div>
          ) : (
            <div className="flex flex-col gap-2"></div>
          )}
        </div>
      )}
    </div>
  );
}