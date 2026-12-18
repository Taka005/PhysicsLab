"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function WelcomePopup() {
  const [showWelcome, setShowWelcome] = useState(false);
  const [isSmallScreen, setIsSmallScreen] = useState(false);

  useEffect(() => {
    try{
      const isFirstVisit = window.localStorage.getItem("agreed") !== "true";

      if(isFirstVisit){
        window.localStorage.setItem("agreed", "true");
      }

      setShowWelcome(isFirstVisit);
    }catch(error){
      setShowWelcome(true);
    }

    const mediaQuery = window.matchMedia("(max-width: 767px)");

    const updateScreenSize = () => {
      setIsSmallScreen(mediaQuery.matches);
    };

    updateScreenSize();

    mediaQuery.addEventListener("change", updateScreenSize);

    return () => {
      mediaQuery.removeEventListener("change", updateScreenSize);
    };
  }, []);

  if (!showWelcome) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-900/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
        <div className="border-b border-gray-100 px-6 pb-4 pt-6">
          <h2 className="text-xl font-semibold text-gray-900 text-center">
            {isSmallScreen ? "画面サイズについて" : "PhysicsLabへようこそ"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            {isSmallScreen
              ? "PhysicsLabは大きな画面での操作を想定しています。スマートフォンなどの小さな画面では、コントロールパネルや編集ウィンドウが使いづらい場合があります。"
              : "物理シミュレーションの基本操作や各機能をドキュメントで確認できます。"}
          </p>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            <Link href="/terms" className="text-blue-500">利用規約</Link>や<Link href="/privacy" className="text-blue-500">プライバシーポリシー</Link>もお読みください。
          </p>
        </div>
        <div className="flex flex-col gap-3 p-6">
          {isSmallScreen && (
            <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">
              <span
                aria-hidden="true"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-700"
              >
                !
              </span>
              <p>可能であれば、PCやタブレットなど大きな画面でのご利用をおすすめします</p>
            </div>
          )}
          {showWelcome && (
            <Link
              href="/docs"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none"
            >
              ドキュメントを見る
              <span aria-hidden="true">→</span>
            </Link>
          )}
          <button
            type="button"
            onClick={()=>setShowWelcome(false)}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none"
          >
            {isSmallScreen ? "了解して続ける" : "シミュレーターを始める"}
          </button>
        </div>
      </div>
    </div>
  );
}