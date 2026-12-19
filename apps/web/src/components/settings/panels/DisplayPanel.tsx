"use client";

import { useEngine } from "@/context/EngineContext";
import { useEngineState } from "@/hooks/useEngineState";
import ToggleSwitch from "../../ui/ToggleSwitch";
import SliderField from "../../ui/SliderField";

export default function DisplayPanel() {
  const engine = useEngine();
  const state = useEngineState();

  if (!engine) return null;

  return (
    <div className="flex flex-col gap-2 h-[600px] overflow-y-auto scrollbar-none">
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="トラッキングモード"
          help="物体の過去位置を残像として表示します。記録間隔や保持数は下のスライダーで調整できます"
          checked={state.isTrackingMode}
          onChange={(checked) => {
            engine.isTrackingMode = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="動的トラッキングモード"
          help="トラッキング数を物体数×トラッキング数に変更します"
          checked={state.isDynamicTrackingMode}
          onChange={(checked) => {
            engine.isDynamicTrackingMode = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="予測モード"
          help="現在の速度と重力から物体の位置を予測して表示します。衝突や地面、接続の影響は予測に含まれません"
          checked={state.isPredictMode}
          onChange={(checked) => {
            engine.isPredictMode = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="グリッド交点設置モード"
          help="配置や移動の位置をグリッド交点に吸着させます。グリッド線の表示設定とは独立しています"
          checked={state.isSetGridCrossMode}
          onChange={(checked) => {
            engine.isSetGridCrossMode = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="グリッドを表示"
          help="キャンバスにグリッド線を表示します。配置位置を吸着させるには、別途グリッド交点設置モードを有効にします"
          checked={state.isDisplayGrid}
          onChange={(checked) => {
            engine.viewport.isDisplayGrid = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="ベクトルを表示"
          help="物体の速度ベクトルをキャンバスに表示します"
          checked={state.isDisplayVector}
          onChange={(checked) => {
            engine.viewport.isDisplayVector = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="接続を表示"
          help="エンティティー同士をつなぐ接続線をキャンバスに表示します"
          checked={state.isDisplayConnection}
          onChange={(checked) => {
            engine.viewport.isDisplayConnection = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="エッジを表示"
          help="直線・曲線・加速器の端点を表示します。移動モードで端点をドラッグして形状を編集できます"
          checked={state.isDisplayEdge}
          onChange={(checked) => {
            engine.viewport.isDisplayEdge = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="物体を非表示"
          help="物体の描画だけを隠します。物体や物理計算は削除されません"
          checked={state.isHiddenBody}
          onChange={(checked) => {
            engine.viewport.isHiddenBody = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="エフェクトを非表示"
          help="加速器の描画だけを隠します。加速器の効果は有効なままです"
          checked={state.isHiddenEffect}
          onChange={(checked) => {
            engine.viewport.isHiddenEffect = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="地面を非表示"
          help="直線と曲線の描画だけを隠します。地面との衝突計算は有効なままです"
          checked={state.isHiddenGround}
          onChange={(checked) => {
            engine.viewport.isHiddenGround = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="スクリプトを無効化"
          help="シミュレーション中のスクリプト実行を一時停止します。再度有効にすると実行が再開します"
          checked={state.isDisabledScript}
          onChange={(checked) => {
            engine.isDisabledScript = checked;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <ToggleSwitch
          label="デバッグモード"
          help="FPS、カーソル座標、オブジェクト数、カーソル位置のオブジェクト情報を表示します"
          checked={state.isDebugMode}
          onChange={(checked) => {
            engine.isDebugMode = checked;
          }}
        />
      </div>
      <hr className="my-1 border-t border-gray-400" />
      <div className="flex-1 gap-2">
        <SliderField
          label="グリッド間隔"
          help="グリッド線と、グリッド交点設置モードで吸着する間隔です"
          value={state.gridWidth}
          min="5"
          max="100"
          step="5"
          onChange={(value) => {
            engine.viewport.gridWidth = value;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <SliderField
          label="トラッキング間隔"
          help="円の位置をトラッキング履歴に記録する時間間隔（ミリ秒）です。短くすると細かい軌跡になります"
          value={state.trackingInterval}
          min="100"
          max="3000"
          step="10"
          onChange={(value) => {
            engine.trackingInterval = value;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <SliderField
          label="最大トラッキング数"
          help="保持するトラッキング履歴数の上限です。増やすと長い軌跡を表示できます"
          value={state.trackingLimit}
          min="10"
          max="1000"
          step="10"
          onChange={(value) => {
            engine.trackingLimit = value;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <SliderField
          label="最大予測数"
          help="予測モードで各物体について表示する予測点数です。増やすと、より先の位置まで表示します"
          value={state.predictLimit}
          min="1"
          max="50"
          step="1"
          onChange={(value) => {
            engine.predictLimit = value;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <SliderField
          label="スクリプト実行間隔"
          help="スクリプトを実行するシミュレーション時間間隔（ミリ秒）です。短くすると更新が細かくなります"
          value={state.scriptExecuteInterval}
          min="10"
          max="1000"
          step="10"
          onChange={(value) => {
            engine.scriptExecuteInterval = value;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <SliderField
          label="ワールドサイズ"
          help="ワールド中心からの範囲を設定します。物体の位置が境界を越えるとワールドから削除されます"
          value={state.worldSize}
          min="1000"
          max="10000"
          step="100"
          onChange={(value) => {
            engine.worldSize = value;
          }}
        />
      </div>
      <div className="flex-1 gap-2">
        <SliderField
          label="PPS"
          help="1秒あたりの物理計算ステップ数です。大きくすると計算が細かくなりますが、処理負荷も増えます"
          value={state.pps}
          min="30"
          max="300"
          step="10"
          onChange={(value) => {
            engine.pps = value;
          }}
        />
      </div>
    </div>
  );
}