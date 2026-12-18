import type {
  ChecklistItem,
  PersonalChecklist,
  Trip,
  TripPatchAction,
} from "@/types/trip";

export interface TripPhaseInfo {
  phase: "pre_trip" | "in_trip" | "return_day" | "completed";
  daysUntilStart?: number;
  currentDayNumber?: number;
  totalDays: number;
  label: string;
  summary: string;
}

export interface TripProgressInfo {
  itineraryDone: number;
  itineraryTotal: number;
  checklistDone: number;
  checklistTotal: number;
  foodDone: number;
  foodTotal: number;
  souvenirDone: number;
  souvenirTotal: number;
  overallPercent: number;
}

export function createId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDateString(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function diffDays(fromDateStr: string, toDateStr: string): number {
  const [fy, fm, fd] = fromDateStr.split("-").map(Number);
  const [ty, tm, td] = toDateStr.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function computeTripPhase(
  startDate: string,
  endDate: string,
  todayStr = getLocalDateString()
): TripPhaseInfo {
  const totalDays = Math.max(1, diffDays(startDate, endDate) + 1);

  if (todayStr < startDate) {
    const daysUntilStart = diffDays(todayStr, startDate);
    return {
      phase: "pre_trip",
      daysUntilStart,
      totalDays,
      label: daysUntilStart === 1 ? "明天出發" : `行前倒數 ${daysUntilStart} 天`,
      summary:
        daysUntilStart <= 3
          ? "最後檢查護照、網卡/eSIM、當地天氣與隨身行李規範。"
          : "確認交通票券、餐廳預約與行前準備清單。",
    };
  }

  if (todayStr > endDate) {
    return {
      phase: "completed",
      totalDays,
      label: "旅程已圓滿結束",
      summary: "可檢視旅途紀錄、花費或保留範本供下次出遊參考。",
    };
  }

  const currentDayNumber = diffDays(startDate, todayStr) + 1;
  if (todayStr === endDate) {
    return {
      phase: "return_day",
      currentDayNumber,
      totalDays,
      label: `Day ${currentDayNumber} · 回程日`,
      summary: "出發前請核對退房檢查、液體/行動電源隨身規範與機場提早報到時間。",
    };
  }

  return {
    phase: "in_trip",
    currentDayNumber,
    totalDays,
    label: `旅途中 Day ${currentDayNumber} / ${totalDays}`,
    summary: "隨時查看今日天氣穿搭、消去已完成景點，臨時變動就交給隨身領隊。",
  };
}

export function computeTripProgress(
  trip: Trip,
  personalChecklist?: PersonalChecklist | null
): TripProgressInfo {
  const allItems = trip.days.flatMap((d) => d.items);
  const itineraryDone = allItems.filter((i) => i.completed).length;
  const itineraryTotal = allItems.length;

  const sharedItems: ChecklistItem[] = [
    ...trip.sharedChecklists.preTrip,
    ...trip.sharedChecklists.returnTrip,
  ];
  const personalItems: ChecklistItem[] = personalChecklist
    ? [...personalChecklist.preTrip, ...personalChecklist.returnTrip]
    : [];
  const allChecklists = [...sharedItems, ...personalItems];
  const checklistDone = allChecklists.filter((c) => c.checked).length;
  const checklistTotal = allChecklists.length;

  const foodDone = trip.foodList.filter((f) => f.checked).length;
  const foodTotal = trip.foodList.length;

  const souvenirDone = trip.souvenirList.filter((s) => s.checked).length;
  const souvenirTotal = trip.souvenirList.length;

  const totalUnits = itineraryTotal + checklistTotal;
  const doneUnits = itineraryDone + checklistDone;
  const overallPercent =
    totalUnits > 0 ? Math.round((doneUnits / totalUnits) * 100) : 0;

  return {
    itineraryDone,
    itineraryTotal,
    checklistDone,
    checklistTotal,
    foodDone,
    foodTotal,
    souvenirDone,
    souvenirTotal,
    overallPercent,
  };
}

export function applyTripPatchActions(
  trip: Trip,
  personalChecklist: PersonalChecklist,
  actions: TripPatchAction[]
): {
  updatedTrip: Trip;
  updatedPersonalChecklist: PersonalChecklist;
  appliedSummaries: string[];
} {
  let nextTrip: Trip = {
    ...trip,
    days: trip.days.map((d) => ({ ...d, items: [...d.items] })),
    foodList: [...trip.foodList],
    souvenirList: [...trip.souvenirList],
    sharedChecklists: {
      preTrip: [...trip.sharedChecklists.preTrip],
      returnTrip: [...trip.sharedChecklists.returnTrip],
    },
  };

  let nextPersonal: PersonalChecklist = {
    preTrip: [...personalChecklist.preTrip],
    returnTrip: [...personalChecklist.returnTrip],
    updatedAt: new Date().toISOString(),
  };

  const appliedSummaries: string[] = [];

  for (const action of actions) {
    switch (action.type) {
      case "add_itinerary_item": {
        const dayIndex = nextTrip.days.findIndex(
          (d) => d.dayNumber === action.dayNumber
        );
        if (dayIndex !== -1) {
          const newItem = {
            ...action.item,
            id: createId("item"),
            completed: false,
          };
          const updatedItems = [...nextTrip.days[dayIndex].items, newItem].sort(
            (a, b) => a.time.localeCompare(b.time)
          );
          nextTrip.days[dayIndex] = {
            ...nextTrip.days[dayIndex],
            items: updatedItems,
          };
          appliedSummaries.push(
            `已加入 Day ${action.dayNumber}：${action.item.title}`
          );
        }
        break;
      }

      case "replace_itinerary_item": {
        const dayIndex = nextTrip.days.findIndex(
          (d) => d.dayNumber === action.dayNumber
        );
        if (dayIndex !== -1) {
          const items = [...nextTrip.days[dayIndex].items];
          let targetIdx = -1;
          if (action.targetItemId) {
            targetIdx = items.findIndex((i) => i.id === action.targetItemId);
          }
          if (targetIdx === -1) {
            const needle = action.targetTitle.trim().toLowerCase();
            targetIdx = items.findIndex(
              (i) =>
                i.title.toLowerCase().includes(needle) ||
                needle.includes(i.title.toLowerCase())
            );
          }
          const replacement = {
            ...action.newItem,
            id: targetIdx !== -1 ? items[targetIdx].id : createId("item"),
            completed: false,
          };
          if (targetIdx !== -1) {
            items[targetIdx] = replacement;
            appliedSummaries.push(
              `已替換 Day ${action.dayNumber}：${action.newItem.title}`
            );
          } else {
            items.push(replacement);
            items.sort((a, b) => a.time.localeCompare(b.time));
            appliedSummaries.push(
              `已新增至 Day ${action.dayNumber}：${action.newItem.title}`
            );
          }
          nextTrip.days[dayIndex] = {
            ...nextTrip.days[dayIndex],
            items,
          };
        }
        break;
      }

      case "add_food": {
        const exists = nextTrip.foodList.some(
          (f) => f.name.toLowerCase() === action.food.name.toLowerCase()
        );
        if (!exists) {
          nextTrip.foodList.push({
            ...action.food,
            id: createId("food"),
            checked: false,
          });
          appliedSummaries.push(`已加入美食名單：${action.food.name}`);
        }
        break;
      }

      case "add_souvenir": {
        const exists = nextTrip.souvenirList.some(
          (s) => s.name.toLowerCase() === action.souvenir.name.toLowerCase()
        );
        if (!exists) {
          nextTrip.souvenirList.push({
            ...action.souvenir,
            id: createId("souv"),
            checked: false,
          });
          appliedSummaries.push(`已加入伴手禮清單：${action.souvenir.name}`);
        }
        break;
      }

      case "add_shared_checklist": {
        const targetList =
          action.phase === "preTrip"
            ? nextTrip.sharedChecklists.preTrip
            : nextTrip.sharedChecklists.returnTrip;
        targetList.push({
          ...action.item,
          id: createId("chk"),
          checked: false,
        });
        appliedSummaries.push(`已加入團體清單：${action.item.text}`);
        break;
      }

      case "add_personal_checklist": {
        const targetList =
          action.phase === "preTrip"
            ? nextPersonal.preTrip
            : nextPersonal.returnTrip;
        targetList.push({
          ...action.item,
          id: createId("pchk"),
          checked: false,
        });
        appliedSummaries.push(`已加入個人清單：${action.item.text}`);
        break;
      }
    }
  }

  nextTrip = {
    ...nextTrip,
    updatedAt: new Date().toISOString(),
  };

  return {
    updatedTrip: nextTrip,
    updatedPersonalChecklist: nextPersonal,
    appliedSummaries,
  };
}

export function buildGoogleMapsUrl(query: string, destination?: string): string {
  const fullQuery = destination && !query.includes(destination)
    ? `${query} ${destination}`
    : query;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    fullQuery.trim()
  )}`;
}

export function buildFlightTrackerUrl(flightNumber: string): string {
  const clean = flightNumber.replace(/\s+/g, "").toUpperCase();
  return `https://www.google.com/search?q=${encodeURIComponent(`${clean} 航班動態`)}`;
}

export function buildFlightAwareUrl(flightNumber: string): string {
  const clean = flightNumber.replace(/\s+/g, "").toUpperCase();
  return `https://www.flightaware.com/live/flight/${encodeURIComponent(clean)}`;
}

export function generateInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export function formatShortDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const [, m, d] = parts;
  const dt = new Date(
    Number(parts[0]),
    Number(m) - 1,
    Number(d)
  );
  const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
  return `${Number(m)}/${Number(d)} (${weekdays[dt.getDay()]})`;
}
