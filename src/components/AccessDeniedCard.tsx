"use client";

import { ExternalLink, LogOut, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export function AccessDeniedCard() {
  const { user, signOut } = useAuth();

  return (
    <div className="mx-auto max-w-lg rounded-3xl border border-[#D95D39]/35 bg-white p-6 text-center shadow-xs">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D95D39]/12 text-[#D95D39]">
        <ShieldAlert className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="mt-3 text-lg font-bold text-[#1B263B]">
        此為私人旅遊手冊（尚未開通白名單）
      </h2>
      {user?.email ? (
        <p className="mt-1 text-xs font-semibold text-[#5B677D]">
          目前登入帳號：{user.email}
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed text-[#5B677D]">
        為避免 AI 額度遭外部濫用，本系統採嚴格白名單制：即使拿到旅程邀請碼，也須先由管理員將您的
        Gmail 加入允許清單後才能使用。
      </p>
      <p className="mt-2 text-xs leading-relaxed text-[#5B677D]">
        如果您也想建立屬於自己的 TripPilot AI 並擔任管理員，歡迎直接從 GitHub
        Clone 原始碼部署到自己的 Firebase 專案！
      </p>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
        <a
          href="https://github.com/patrickwang77/trip-pilot"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-4 py-2.5 text-xs font-bold text-[#1B263B] hover:bg-[#EFE9DC]"
        >
          前往 GitHub 自行架設
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#1B263B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#273652]"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          登出 / 切換帳號
        </button>
      </div>
    </div>
  );
}
