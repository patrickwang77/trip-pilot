"use client";

import { useState } from "react";
import {
  Check,
  CloudRain,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { WeatherIcon } from "@/components/trip/WeatherBadge";
import {
  buildGoogleMapsUrl,
  createId,
  formatShortDate,
} from "@/lib/trip-utils";
import type {
  ItineraryCategory,
  ItineraryItem,
  Trip,
  WeatherResponse,
} from "@/types/trip";

interface ItineraryTabProps {
  trip: Trip;
  actorName: string;
  activeDayNumber: number;
  onSelectDay: (dayNumber: number) => void;
  weather: WeatherResponse | null;
  onUpdateTrip: (nextTrip: Trip) => Promise<void>;
  onAskLeader: (prompt: string) => void;
}

const CATEGORY_LABELS: Record<ItineraryCategory, string> = {
  transport: "交通",
  sightseeing: "景點",
  food: "美食",
  shopping: "購物",
  hotel: "住宿",
  activity: "體驗",
};

export function ItineraryTab({
  trip,
  actorName,
  activeDayNumber,
  onSelectDay,
  weather,
  onUpdateTrip,
  onAskLeader,
}: ItineraryTabProps) {
  const activeDay =
    trip.days.find((d) => d.dayNumber === activeDayNumber) ?? trip.days[0];
  const dayWeather = weather?.days.find((w) => w.date === activeDay?.date);

  const [addOpen, setAddOpen] = useState(false);
  const [newTime, setNewTime] = useState("15:00");
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] =
    useState<ItineraryCategory>("sightseeing");
  const [newLocation, setNewLocation] = useState("");
  const [newNotes, setNewNotes] = useState("");

  if (!activeDay) {
    return (
      <div className="rounded-3xl border border-[#E8E2D6] bg-white p-6 text-center text-sm text-[#5B677D]">
        尚未建立每日行程資料。
      </div>
    );
  }

  const toggleItem = async (itemId: string) => {
    const nextDays = trip.days.map((d) => {
      if (d.dayNumber !== activeDay.dayNumber) return d;
      return {
        ...d,
        items: d.items.map((item) => {
          if (item.id !== itemId) return item;
          const nextDone = !item.completed;
          return {
            ...item,
            completed: nextDone,
            completedBy: nextDone ? actorName : undefined,
            completedAt: nextDone ? new Date().toISOString() : undefined,
          };
        }),
      };
    });
    await onUpdateTrip({ ...trip, days: nextDays });
  };

  const deleteItem = async (itemId: string) => {
    const nextDays = trip.days.map((d) => {
      if (d.dayNumber !== activeDay.dayNumber) return d;
      return {
        ...d,
        items: d.items.filter((i) => i.id !== itemId),
      };
    });
    await onUpdateTrip({ ...trip, days: nextDays });
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: ItineraryItem = {
      id: createId("item"),
      time: newTime || "12:00",
      title: newTitle.trim(),
      category: newCategory,
      locationName: newLocation.trim() || newTitle.trim(),
      mapQuery: newLocation.trim() || newTitle.trim(),
      notes: newNotes.trim() || undefined,
      completed: false,
    };

    const nextDays = trip.days.map((d) => {
      if (d.dayNumber !== activeDay.dayNumber) return d;
      return {
        ...d,
        items: [...d.items, item].sort((a, b) => a.time.localeCompare(b.time)),
      };
    });

    await onUpdateTrip({ ...trip, days: nextDays });
    setNewTitle("");
    setNewLocation("");
    setNewNotes("");
    setAddOpen(false);
  };

  const doneCount = activeDay.items.filter((i) => i.completed).length;

  return (
    <div className="space-y-4">
      {/* Horizontal Day Pills */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {trip.days.map((day) => {
          const active = day.dayNumber === activeDay.dayNumber;
          const dayDone = day.items.filter((i) => i.completed).length;
          return (
            <button
              key={day.dayNumber}
              type="button"
              onClick={() => onSelectDay(day.dayNumber)}
              className={`shrink-0 rounded-2xl border px-3.5 py-2 text-left transition ${
                active
                  ? "border-[#1B263B] bg-[#1B263B] text-white shadow-xs"
                  : "border-[#E8E2D6] bg-white text-[#1B263B] hover:bg-[#F2EDE3]"
              }`}
            >
              <div className="text-xs font-bold">
                Day {day.dayNumber} · {formatShortDate(day.date)}
              </div>
              <div
                className={`mt-0.5 text-[11px] ${
                  active ? "text-slate-300" : "text-[#5B677D]"
                }`}
              >
                {dayDone}/{day.items.length} 完成
              </div>
            </button>
          );
        })}
      </div>

      {/* Day Header Card */}
      <section className="rounded-3xl border border-[#E8E2D6] bg-white p-4 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-[#D95D39]">
              Day {activeDay.dayNumber} · {activeDay.areaSummary}
            </div>
            <h2 className="mt-1 text-lg font-bold text-[#1B263B]">
              {activeDay.title}
            </h2>
          </div>

          {dayWeather ? (
            <div className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-[#E8E2D6] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#1B263B]">
              <WeatherIcon iconKey={dayWeather.iconKey} className="h-4 w-4" />
              <span>
                {dayWeather.tempMinC}°~{dayWeather.tempMaxC}°
              </span>
            </div>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F2EDE3] pt-3">
          <span className="text-xs font-medium text-[#5B677D]">
            今日進度 {doneCount}/{activeDay.items.length} 項（點一下左側圓框即可消去）
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                onAskLeader(
                  `請問 Day ${activeDay.dayNumber}（${activeDay.title}）如果臨時下雨或太累，有什麼室內替代方案或推薦咖啡廳？`
                )
              }
              className="inline-flex items-center gap-1 rounded-xl bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#1B263B] ring-1 ring-[#E8E2D6] hover:bg-[#F2EDE3]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" aria-hidden="true" />
              問領隊備案
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#D95D39] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#C24F2D]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              加行程
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Timeline Items */}
      <div className="space-y-2.5">
        {activeDay.items.map((item) => (
          <div
            key={item.id}
            className={`rounded-3xl border p-4 transition ${
              item.completed
                ? "border-[#2A7B62]/25 bg-[#2A7B62]/6"
                : "border-[#E8E2D6] bg-white shadow-xs"
            }`}
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                aria-label={
                  item.completed
                    ? `取消完成 ${item.title}`
                    : `標記完成 ${item.title}`
                }
                aria-pressed={item.completed}
                className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 transition ${
                  item.completed
                    ? "border-[#2A7B62] bg-[#2A7B62] text-white"
                    : "border-[#D8D0C0] bg-[#FAF8F4] text-transparent hover:border-[#2A7B62]"
                }`}
              >
                <Check className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#F2EDE3] px-2 py-0.5 text-xs font-bold text-[#1B263B]">
                    {item.time}
                  </span>
                  <span className="rounded-lg bg-[#FAF8F4] px-2 py-0.5 text-[11px] font-semibold text-[#5B677D] ring-1 ring-[#E8E2D6]">
                    {CATEGORY_LABELS[item.category] || item.category}
                  </span>
                  {item.completed && item.completedBy ? (
                    <span className="text-[11px] font-semibold text-[#2A7B62]">
                      ✓ {item.completedBy} 已消去
                    </span>
                  ) : null}
                </div>

                <h3
                  className={`mt-1.5 text-base font-bold leading-snug ${
                    item.completed
                      ? "text-[#5B677D] line-through decoration-2"
                      : "text-[#1B263B]"
                  }`}
                >
                  {item.title}
                </h3>

                {item.notes ? (
                  <p className="mt-1 text-xs leading-relaxed text-[#5B677D]">
                    {item.notes}
                  </p>
                ) : null}

                {item.rainAlternative ? (
                  <p className="mt-1.5 flex items-start gap-1.5 rounded-xl bg-sky-50/80 px-2.5 py-1.5 text-xs text-sky-900">
                    <CloudRain
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600"
                      aria-hidden="true"
                    />
                    <span>雨備：{item.rainAlternative}</span>
                  </p>
                ) : null}

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <a
                    href={buildGoogleMapsUrl(item.mapQuery, trip.destination)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#1B263B] ring-1 ring-[#E8E2D6] hover:bg-[#EFE9DC]"
                  >
                    <MapPin
                      className="h-3.5 w-3.5 text-[#D95D39]"
                      aria-hidden="true"
                    />
                    地圖導航
                  </a>
                  <button
                    type="button"
                    onClick={() => deleteItem(item.id)}
                    aria-label={`刪除 ${item.title}`}
                    className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#8A94A6] hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    移除
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ModalDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={`新增 Day ${activeDay.dayNumber} 行程項目`}
        subtitle={activeDay.title}
      >
        <form onSubmit={handleAddItem} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-item-time"
                className="block text-xs font-bold text-[#5B677D]"
              >
                預計時間
              </label>
              <input
                id="new-item-time"
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-[#E8E2D6] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="new-item-cat"
                className="block text-xs font-bold text-[#5B677D]"
              >
                分類
              </label>
              <select
                id="new-item-cat"
                value={newCategory}
                onChange={(e) =>
                  setNewCategory(e.target.value as ItineraryCategory)
                }
                className="mt-1 w-full rounded-xl border border-[#E8E2D6] bg-white px-3 py-2 text-sm"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-item-title"
              className="block text-xs font-bold text-[#5B677D]"
            >
              行程標題（必填）
            </label>
            <input
              id="new-item-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="例如：天神 LOFT 逛文具"
              required
              className="mt-1 w-full rounded-xl border border-[#E8E2D6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="new-item-loc"
              className="block text-xs font-bold text-[#5B677D]"
            >
              地點 / Google Maps 關鍵字
            </label>
            <input
              id="new-item-loc"
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="例如：天神ロフト"
              className="mt-1 w-full rounded-xl border border-[#E8E2D6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="new-item-notes"
              className="block text-xs font-bold text-[#5B677D]"
            >
              備註（選填）
            </label>
            <textarea
              id="new-item-notes"
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="票券、預約時間或想買的東西..."
              className="mt-1 w-full rounded-xl border border-[#E8E2D6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-[#D95D39] py-3 text-sm font-bold text-white hover:bg-[#C24F2D]"
          >
            加入這一天行程
          </button>
        </form>
      </ModalDialog>
    </div>
  );
}
