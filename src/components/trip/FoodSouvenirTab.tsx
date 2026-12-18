"use client";

import { useState } from "react";
import {
  Check,
  Gift,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { buildGoogleMapsUrl, createId } from "@/lib/trip-utils";
import type { PlaceRecommendation, SouvenirItem, Trip } from "@/types/trip";

interface FoodSouvenirTabProps {
  trip: Trip;
  actorName: string;
  onUpdateTrip: (nextTrip: Trip) => Promise<void>;
  onAskLeader: (prompt: string) => void;
}

export function FoodSouvenirTab({
  trip,
  actorName,
  onUpdateTrip,
  onAskLeader,
}: FoodSouvenirTabProps) {
  const [subTab, setSubTab] = useState<"food" | "souvenir">("food");
  const [filter, setFilter] = useState<"all" | "unchecked">("all");
  const [addOpen, setAddOpen] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [areaOrShop, setAreaOrShop] = useState("");
  const [detail, setDetail] = useState("");
  const [recipientOrHours, setRecipientOrHours] = useState("");

  const toggleFood = async (id: string) => {
    const nextFood = trip.foodList.map((f) =>
      f.id === id
        ? {
            ...f,
            checked: !f.checked,
            checkedBy: !f.checked ? actorName : undefined,
          }
        : f
    );
    await onUpdateTrip({ ...trip, foodList: nextFood });
  };

  const toggleSouvenir = async (id: string) => {
    const nextSouv = trip.souvenirList.map((s) =>
      s.id === id
        ? {
            ...s,
            checked: !s.checked,
            checkedBy: !s.checked ? actorName : undefined,
          }
        : s
    );
    await onUpdateTrip({ ...trip, souvenirList: nextSouv });
  };

  const removeFood = async (id: string) => {
    await onUpdateTrip({
      ...trip,
      foodList: trip.foodList.filter((f) => f.id !== id),
    });
  };

  const removeSouvenir = async (id: string) => {
    await onUpdateTrip({
      ...trip,
      souvenirList: trip.souvenirList.filter((s) => s.id !== id),
    });
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (subTab === "food") {
      const food: PlaceRecommendation = {
        id: createId("food"),
        name: name.trim(),
        area: areaOrShop.trim() || trip.destination,
        category: "美食筆記",
        specialty: detail.trim() || "必吃推薦",
        openHoursNote: recipientOrHours.trim() || undefined,
        mapQuery: `${name.trim()} ${areaOrShop.trim() || ""}`.trim(),
        checked: false,
      };
      await onUpdateTrip({ ...trip, foodList: [food, ...trip.foodList] });
    } else {
      const souv: SouvenirItem = {
        id: createId("souv"),
        name: name.trim(),
        brandOrShop: areaOrShop.trim() || "當地伴手禮",
        whereToBuy: detail.trim() || "車站／機場免稅店",
        recipientNote: recipientOrHours.trim() || undefined,
        checked: false,
      };
      await onUpdateTrip({
        ...trip,
        souvenirList: [souv, ...trip.souvenirList],
      });
    }

    setName("");
    setAreaOrShop("");
    setDetail("");
    setRecipientOrHours("");
    setAddOpen(false);
  };

  const visibleFoods =
    filter === "unchecked"
      ? trip.foodList.filter((f) => !f.checked)
      : trip.foodList;
  const visibleSouvenirs =
    filter === "unchecked"
      ? trip.souvenirList.filter((s) => !s.checked)
      : trip.souvenirList;

  return (
    <div className="space-y-4">
      {/* Sub-tab toggle */}
      <div
        role="tablist"
        aria-label="吃買分類"
        className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E8E2D6] bg-[#F2EDE3] p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "food"}
          onClick={() => setSubTab("food")}
          className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold transition ${
            subTab === "food"
              ? "bg-white text-[#1B263B] shadow-xs"
              : "text-[#5B677D]"
          }`}
        >
          <Utensils className="h-4 w-4 text-[#D95D39]" aria-hidden="true" />
          當地美食 ({trip.foodList.filter((f) => f.checked).length}/
          {trip.foodList.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "souvenir"}
          onClick={() => setSubTab("souvenir")}
          className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold transition ${
            subTab === "souvenir"
              ? "bg-white text-[#1B263B] shadow-xs"
              : "text-[#5B677D]"
          }`}
        >
          <Gift className="h-4 w-4 text-[#2A7B62]" aria-hidden="true" />
          伴手禮 ({trip.souvenirList.filter((s) => s.checked).length}/
          {trip.souvenirList.length})
        </button>
      </div>

      {/* Filter & Actions Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
              filter === "all"
                ? "bg-[#1B263B] text-white"
                : "border border-[#E8E2D6] bg-white text-[#5B677D]"
            }`}
          >
            全部
          </button>
          <button
            type="button"
            onClick={() => setFilter("unchecked")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
              filter === "unchecked"
                ? "bg-[#1B263B] text-white"
                : "border border-[#E8E2D6] bg-white text-[#5B677D]"
            }`}
          >
            尚未打卡
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              onAskLeader(
                subTab === "food"
                  ? `請聯網查證並再推薦 2 家「${trip.destination}」目前營業中、評價高且跟現有美食名單不重複的在地美食，附上可一鍵加入清單的提案！`
                  : `請推薦 2 項「${trip.destination}」在地人或旅客最愛買的必買伴手禮（標註購買處與能否帶上飛機），並提供可一鍵加入清單的提案！`
              )
            }
            className="inline-flex items-center gap-1 rounded-xl border border-[#E8E2D6] bg-white px-3 py-1.5 text-xs font-bold text-[#1B263B] hover:bg-[#F2EDE3]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" aria-hidden="true" />
            AI 補推薦
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl bg-[#D95D39] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#C24F2D]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            新增
          </button>
        </div>
      </div>

      {/* List Content */}
      {subTab === "food" ? (
        <div className="space-y-3">
          {visibleFoods.map((food) => (
            <div
              key={food.id}
              className={`rounded-3xl border p-4 transition ${
                food.checked
                  ? "border-[#2A7B62]/25 bg-[#2A7B62]/6"
                  : "border-[#E8E2D6] bg-white shadow-xs"
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleFood(food.id)}
                  aria-label={food.checked ? `取消已吃 ${food.name}` : `標記已吃 ${food.name}`}
                  aria-pressed={food.checked}
                  className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 transition ${
                    food.checked
                      ? "border-[#2A7B62] bg-[#2A7B62] text-white"
                      : "border-[#D8D0C0] bg-[#FAF8F4] text-transparent hover:border-[#2A7B62]"
                  }`}
                >
                  <Check className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#F2EDE3] px-2 py-0.5 text-[11px] font-bold text-[#1B263B]">
                      {food.area}
                    </span>
                    <span className="rounded-md bg-[#FAF8F4] px-2 py-0.5 text-[11px] font-semibold text-[#5B677D] ring-1 ring-[#E8E2D6]">
                      {food.category}
                    </span>
                    {food.priceRange ? (
                      <span className="text-[11px] font-medium text-[#5B677D]">
                        {food.priceRange}
                      </span>
                    ) : null}
                  </div>

                  <h3
                    className={`mt-1.5 text-base font-bold ${
                      food.checked
                        ? "text-[#5B677D] line-through"
                        : "text-[#1B263B]"
                    }`}
                  >
                    {food.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#5B677D]">
                    招牌：{food.specialty}
                  </p>
                  {food.openHoursNote ? (
                    <p className="mt-0.5 text-xs text-[#5B677D]">
                      🕒 {food.openHoursNote}
                    </p>
                  ) : null}

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <a
                      href={buildGoogleMapsUrl(food.mapQuery, trip.destination)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#1B263B] ring-1 ring-[#E8E2D6]"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#D95D39]" aria-hidden="true" />
                      Google Maps
                    </a>
                    <button
                      type="button"
                      onClick={() => removeFood(food.id)}
                      aria-label={`移除 ${food.name}`}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs text-[#8A94A6] hover:bg-red-50 hover:text-red-600"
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
      ) : (
        <div className="space-y-3">
          {visibleSouvenirs.map((souv) => (
            <div
              key={souv.id}
              className={`rounded-3xl border p-4 transition ${
                souv.checked
                  ? "border-[#2A7B62]/25 bg-[#2A7B62]/6"
                  : "border-[#E8E2D6] bg-white shadow-xs"
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleSouvenir(souv.id)}
                  aria-label={
                    souv.checked ? `取消已買 ${souv.name}` : `標記已買 ${souv.name}`
                  }
                  aria-pressed={souv.checked}
                  className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 transition ${
                    souv.checked
                      ? "border-[#2A7B62] bg-[#2A7B62] text-white"
                      : "border-[#D8D0C0] bg-[#FAF8F4] text-transparent hover:border-[#2A7B62]"
                  }`}
                >
                  <Check className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#F2EDE3] px-2 py-0.5 text-[11px] font-bold text-[#1B263B]">
                      {souv.brandOrShop}
                    </span>
                    {souv.priceNote ? (
                      <span className="text-[11px] font-medium text-[#5B677D]">
                        {souv.priceNote}
                      </span>
                    ) : null}
                    {souv.recipientNote ? (
                      <span className="rounded-md bg-[#D95D39]/12 px-2 py-0.5 text-[11px] font-bold text-[#B34222]">
                        🎁 {souv.recipientNote}
                      </span>
                    ) : null}
                  </div>

                  <h3
                    className={`mt-1.5 text-base font-bold ${
                      souv.checked
                        ? "text-[#5B677D] line-through"
                        : "text-[#1B263B]"
                    }`}
                  >
                    {souv.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#5B677D]">
                    購買處：{souv.whereToBuy}
                  </p>
                  {souv.carryRuleNote ? (
                    <p className="mt-1 rounded-xl bg-amber-50/80 px-2.5 py-1 text-xs text-amber-950">
                      {souv.carryRuleNote}
                    </p>
                  ) : null}

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <a
                      href={buildGoogleMapsUrl(
                        `${souv.brandOrShop} ${souv.whereToBuy}`,
                        trip.destination
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#1B263B] ring-1 ring-[#E8E2D6]"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#D95D39]" aria-hidden="true" />
                      找購買門市
                    </a>
                    <button
                      type="button"
                      onClick={() => removeSouvenir(souv.id)}
                      aria-label={`移除 ${souv.name}`}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs text-[#8A94A6] hover:bg-red-50 hover:text-red-600"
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
      )}

      <ModalDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={subTab === "food" ? "新增當地美食" : "新增必買伴手禮"}
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label
              htmlFor="fs-name"
              className="block text-xs font-bold text-[#5B677D]"
            >
              {subTab === "food" ? "餐廳 / 食物名稱" : "伴手禮名稱"}
            </label>
            <input
              id="fs-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder={
                subTab === "food" ? "例如：暖暮拉麵" : "例如：茅乃舍高湯包"
              }
              className="mt-1 w-full rounded-xl border border-[#E8E2D6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="fs-area"
              className="block text-xs font-bold text-[#5B677D]"
            >
              {subTab === "food" ? "區域 / 分店" : "品牌 / 店名"}
            </label>
            <input
              id="fs-area"
              type="text"
              value={areaOrShop}
              onChange={(e) => setAreaOrShop(e.target.value)}
              placeholder={
                subTab === "food" ? "例如：天神・中洲" : "例如：茅乃舍"
              }
              className="mt-1 w-full rounded-xl border border-[#E8E2D6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="fs-detail"
              className="block text-xs font-bold text-[#5B677D]"
            >
              {subTab === "food" ? "必點招牌" : "購買地點"}
            </label>
            <input
              id="fs-detail"
              type="text"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder={
                subTab === "food"
                  ? "例如：烈火拉麵、煎餃"
                  : "例如：博多車站 DEITOS 1F"
              }
              className="mt-1 w-full rounded-xl border border-[#E8E2D6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="fs-note"
              className="block text-xs font-bold text-[#5B677D]"
            >
              {subTab === "food" ? "營業時間備註（選填）" : "送禮對象備註（選填）"}
            </label>
            <input
              id="fs-note"
              type="text"
              value={recipientOrHours}
              onChange={(e) => setRecipientOrHours(e.target.value)}
              placeholder={
                subTab === "food"
                  ? "例如：11:00 - 23:00"
                  : "例如：媽媽、愛下廚的朋友"
              }
              className="mt-1 w-full rounded-xl border border-[#E8E2D6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-[#D95D39] py-3 text-sm font-bold text-white"
          >
            加入清單
          </button>
        </form>
      </ModalDialog>
    </div>
  );
}
