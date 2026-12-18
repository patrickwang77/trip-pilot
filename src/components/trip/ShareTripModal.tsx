"use client";

import { useState } from "react";
import { Check, Copy, Lock, Users } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import type { Trip } from "@/types/trip";

interface ShareTripModalProps {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  isFirebaseMode: boolean;
}

export function ShareTripModal({
  open,
  onClose,
  trip,
  isFirebaseMode,
}: ShareTripModalProps) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/join?code=${trip.inviteCode}`
      : `/join?code=${trip.inviteCode}`;

  const copyText = async (value: string, kind: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const memberList = Object.entries(trip.members || {});

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="旅伴共編與權限管理"
      subtitle="分享邀請碼給家人或朋友，即時同步每日打勾進度"
    >
      <div className="space-y-4">
        {!isFirebaseMode ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
            目前為本機 Demo 模式，資料暫存於此瀏覽器。設定 Firebase Web SDK
            後，旅伴即可透過下方連結跨裝置即時同步。
          </div>
        ) : null}

        <div className="rounded-3xl border border-[#E8E2D6] bg-white p-4 text-center">
          <div className="text-xs font-bold text-[#5B677D]">專屬邀請碼</div>
          <div className="mt-1 text-2xl font-extrabold tracking-widest text-[#1B263B]">
            {trip.inviteCode}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => copyText(trip.inviteCode, "code")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E2D6] bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#1B263B]"
            >
              {copied === "code" ? (
                <Check className="h-3.5 w-3.5 text-[#2A7B62]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copied === "code" ? "已複製邀請碼" : "複製邀請碼"}
            </button>
            <button
              type="button"
              onClick={() => copyText(shareUrl, "link")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D95D39] px-3.5 py-2 text-xs font-bold text-white"
            >
              {copied === "link" ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copied === "link" ? "已複製邀請連結" : "複製邀請連結"}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D6] bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B263B]">
            <Users className="h-4 w-4 text-[#2A7B62]" aria-hidden="true" />
            目前旅伴成員（{memberList.length}）
          </div>
          <ul className="mt-2.5 space-y-2">
            {memberList.map(([uid, member]) => (
              <li
                key={uid}
                className="flex items-center justify-between text-xs text-[#1B263B]"
              >
                <span className="font-semibold">{member.displayName}</span>
                <span className="rounded-full bg-[#F2EDE3] px-2.5 py-0.5 text-[11px] text-[#5B677D]">
                  {member.role === "owner" ? "建立者" : "旅伴"}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-start gap-2 rounded-2xl bg-[#F2EDE3] p-3.5 text-xs leading-relaxed text-[#5B677D]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1B263B]" aria-hidden="true" />
          <span>
            隱私設計：行程時間軸、美食伴手禮與「團體清單」會與旅伴共享；「個人私密清單」（護照、藥物、現金卡）僅你自己看得到。
          </span>
        </div>
      </div>
    </ModalDialog>
  );
}
