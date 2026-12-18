"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Lock,
  Luggage,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { createId } from "@/lib/trip-utils";
import type { ChecklistItem, PersonalChecklist, Trip } from "@/types/trip";

interface ChecklistsTabProps {
  trip: Trip;
  personalChecklist: PersonalChecklist;
  actorName: string;
  onUpdateTrip: (nextTrip: Trip) => Promise<void>;
  onUpdatePersonal: (nextPersonal: PersonalChecklist) => Promise<void>;
}

export function ChecklistsTab({
  trip,
  personalChecklist,
  actorName,
  onUpdateTrip,
  onUpdatePersonal,
}: ChecklistsTabProps) {
  const [phase, setPhase] = useState<"preTrip" | "returnTrip">("preTrip");
  const [scope, setScope] = useState<"shared" | "personal">("shared");
  const [newItemText, setNewItemText] = useState("");
  const [newItemCategory, setNewItemCategory] = useState("一般準備");

  const activeItems: ChecklistItem[] =
    scope === "shared"
      ? trip.sharedChecklists[phase]
      : personalChecklist[phase];

  const saveList = async (nextItems: ChecklistItem[]) => {
    if (scope === "shared") {
      await onUpdateTrip({
        ...trip,
        sharedChecklists: {
          ...trip.sharedChecklists,
          [phase]: nextItems,
        },
      });
    } else {
      await onUpdatePersonal({
        ...personalChecklist,
        [phase]: nextItems,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const toggleCheck = async (id: string) => {
    const nextItems = activeItems.map((item) => {
      if (item.id !== id) return item;
      const nextChecked = !item.checked;
      return {
        ...item,
        checked: nextChecked,
        checkedBy: nextChecked ? actorName : undefined,
      };
    });
    await saveList(nextItems);
  };

  const removeCheck = async (id: string) => {
    await saveList(activeItems.filter((item) => item.id !== id));
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemText.trim()) return;
    const item: ChecklistItem = {
      id: createId(scope === "shared" ? "chk" : "pchk"),
      text: newItemText.trim(),
      category: newItemCategory.trim() || "一般",
      checked: false,
    };
    await saveList([...activeItems, item]);
    setNewItemText("");
  };

  const doneCount = activeItems.filter((i) => i.checked).length;

  return (
    <div className="space-y-4">
      {/* Phase Toggle: Pre-Trip vs Return */}
      <div
        role="tablist"
        aria-label="清單階段"
        className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E8E2D6] bg-[#F2EDE3] p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={phase === "preTrip"}
          onClick={() => setPhase("preTrip")}
          className={`rounded-xl px-3 py-2 text-sm font-bold transition ${
            phase === "preTrip"
              ? "bg-white text-[#1B263B] shadow-xs"
              : "text-[#5B677D]"
          }`}
        >
          🎒 行前準備清單
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={phase === "returnTrip"}
          onClick={() => setPhase("returnTrip")}
          className={`rounded-xl px-3 py-2 text-sm font-bold transition ${
            phase === "returnTrip"
              ? "bg-white text-[#1B263B] shadow-xs"
              : "text-[#5B677D]"
          }`}
        >
          ✈️ 回程 & 退房注意
        </button>
      </div>

      {/* Scope Toggle: Shared vs Personal */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setScope("shared")}
          className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition ${
            scope === "shared"
              ? "border-[#2A7B62] bg-[#2A7B62]/10 text-[#2A7B62]"
              : "border-[#E8E2D6] bg-white text-[#5B677D]"
          }`}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          團體共用（旅伴同步）
        </button>
        <button
          type="button"
          onClick={() => setScope("personal")}
          className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition ${
            scope === "personal"
              ? "border-[#1B263B] bg-[#1B263B] text-white"
              : "border-[#E8E2D6] bg-white text-[#5B677D]"
          }`}
        >
          <Lock className="h-4 w-4" aria-hidden="true" />
          個人私密（僅自己可見）
        </button>
      </div>

      {/* Checklist Card */}
      <section className="rounded-3xl border border-[#E8E2D6] bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#F2EDE3] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#1B263B]">
              {phase === "preTrip" ? "行前準備" : "回程確認"} ·{" "}
              {scope === "shared" ? "團體共用" : "個人私密"}
            </h2>
            <p className="text-xs text-[#5B677D]">
              {scope === "personal"
                ? "此區資料受安全規則隔離保護，護照/信用卡/藥品僅你自己看得到。"
                : "勾選進度會即時同步給這趟旅程的所有旅伴。"}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#FAF8F4] px-3 py-1 text-xs font-bold text-[#2A7B62] ring-1 ring-[#E8E2D6]">
            {doneCount}/{activeItems.length}
          </span>
        </div>

        <ul className="mt-3 divide-y divide-[#F2EDE3]">
          {activeItems.map((item) => (
            <li key={item.id} className="flex items-start gap-3 py-3">
              <button
                type="button"
                onClick={() => toggleCheck(item.id)}
                aria-label={item.text}
                aria-pressed={item.checked}
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 transition ${
                  item.checked
                    ? "border-[#2A7B62] bg-[#2A7B62] text-white"
                    : "border-[#D8D0C0] bg-[#FAF8F4] text-transparent hover:border-[#2A7B62]"
                }`}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-[#F2EDE3] px-2 py-0.5 text-[11px] font-semibold text-[#5B677D]">
                    {item.category}
                  </span>
                  {item.important ? (
                    <span className="rounded-md bg-[#D95D39]/15 px-2 py-0.5 text-[11px] font-bold text-[#B34222]">
                      重要
                    </span>
                  ) : null}
                  {item.checked && item.checkedBy && scope === "shared" ? (
                    <span className="text-[11px] text-[#2A7B62]">
                      ✓ {item.checkedBy}
                    </span>
                  ) : null}
                </div>
                <p
                  className={`mt-1 text-sm leading-snug ${
                    item.checked
                      ? "text-[#8A94A6] line-through"
                      : "font-medium text-[#1B263B]"
                  }`}
                >
                  {item.text}
                </p>
              </div>

              <button
                type="button"
                onClick={() => removeCheck(item.id)}
                aria-label={`刪除 ${item.text}`}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#8A94A6] hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>

        <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newItemCategory}
            onChange={(e) => setNewItemCategory(e.target.value)}
            aria-label="分類"
            placeholder="分類"
            className="w-full rounded-xl border border-[#E8E2D6] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold sm:w-28"
          />
          <input
            type="text"
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
            aria-label="新增檢查項目"
            placeholder="新增檢查項目（例如：備用眼鏡、離線翻譯包）"
            className="flex-1 rounded-xl border border-[#E8E2D6] bg-[#FAF8F4] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={!newItemText.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#1B263B] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            新增
          </button>
        </form>
      </section>

      {/* Return Notices Handbook Card (especially visible on Return tab) */}
      {phase === "returnTrip" ? (
        <section className="space-y-3 rounded-3xl border border-[#E8E2D6] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#D95D39]" aria-hidden="true" />
            <h3 className="text-base font-bold text-[#1B263B]">
              回程退稅・行李安檢・機場注意事項
            </h3>
          </div>

          {trip.returnNotices.taxFreeTips.length > 0 ? (
            <div className="rounded-2xl bg-[#FAF8F4] p-3.5">
              <div className="text-xs font-bold text-[#1B263B]">
                🧾 免稅與退稅規則
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#5B677D]">
                {trip.returnNotices.taxFreeTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {trip.returnNotices.luggageRules.length > 0 ? (
            <div className="rounded-2xl bg-amber-50/70 p-3.5 border border-amber-200/70">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                隨身 / 託運與海關禁止事項
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-amber-950">
                {trip.returnNotices.luggageRules.map((rule, i) => (
                  <li key={i}>{rule}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {trip.returnNotices.airportTransferTip ? (
            <div className="rounded-2xl bg-[#FAF8F4] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B263B]">
                <Luggage className="h-3.5 w-3.5 text-[#2A7B62]" aria-hidden="true" />
                前往機場交通建議
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#5B677D]">
                {trip.returnNotices.airportTransferTip}
              </p>
            </div>
          ) : null}

          {trip.returnNotices.checkoutChecklistNote ? (
            <div className="rounded-2xl bg-[#FAF8F4] p-3.5">
              <div className="text-xs font-bold text-[#1B263B]">
                🏨 飯店退房掃視提醒
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#5B677D]">
                {trip.returnNotices.checkoutChecklistNote}
              </p>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
