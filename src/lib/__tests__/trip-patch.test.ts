import { describe, expect, it } from "vitest";
import {
  createFukuokaSamplePersonalChecklist,
  createFukuokaSampleTrip,
} from "@/data/fukuoka-sample";
import {
  applyTripPatchActions,
  computeTripPhase,
  computeTripProgress,
} from "@/lib/trip-utils";
import type { TripPatchAction } from "@/types/trip";

describe("trip phase and progress utilities", () => {
  it("computes pre_trip, in_trip, return_day, and completed phases", () => {
    expect(computeTripPhase("2026-12-20", "2026-12-23", "2026-12-17")).toMatchObject({
      phase: "pre_trip",
      daysUntilStart: 3,
      totalDays: 4,
    });

    expect(computeTripPhase("2026-12-17", "2026-12-20", "2026-12-18")).toMatchObject({
      phase: "in_trip",
      currentDayNumber: 2,
      totalDays: 4,
    });

    expect(computeTripPhase("2026-12-17", "2026-12-20", "2026-12-20")).toMatchObject({
      phase: "return_day",
      currentDayNumber: 4,
    });

    expect(computeTripPhase("2026-12-17", "2026-12-20", "2026-12-22")).toMatchObject({
      phase: "completed",
    });
  });

  it("applies all 6 AI leader patch action types immutably", () => {
    const trip = createFukuokaSampleTrip("u1", "測試者");
    const personal = createFukuokaSamplePersonalChecklist();
    const origDay2Len = trip.days[1].items.length;

    const actions: TripPatchAction[] = [
      {
        type: "add_itinerary_item",
        label: "新增天神咖啡",
        dayNumber: 2,
        item: {
          time: "16:30",
          title: "FUGLEN FUKUOKA 咖啡休息",
          category: "food",
          locationName: "Fuglen Fukuoka",
          mapQuery: "Fuglen Fukuoka",
        },
      },
      {
        type: "replace_itinerary_item",
        label: "中洲屋台改雨備",
        dayNumber: 1,
        targetTitle: "中洲屋台街",
        newItem: {
          time: "19:30",
          title: "博多車站牛腸鍋（室內雨備）",
          category: "food",
          locationName: "KITTE博多",
          mapQuery: "KITTE Hakata",
        },
      },
      {
        type: "add_food",
        label: "新增暖暮拉麵",
        food: {
          name: "暖暮拉麵",
          area: "太宰府",
          category: "拉麵",
          specialty: "烈火豚骨拉麵",
          mapQuery: "暖暮 太宰府",
        },
      },
      {
        type: "add_souvenir",
        label: "新增茅乃舍高湯",
        souvenir: {
          name: "茅乃舍高湯包",
          brandOrShop: "茅乃舍",
          whereToBuy: "博多車站 DEITOS",
        },
      },
      {
        type: "add_shared_checklist",
        label: "新增團體雨衣",
        phase: "preTrip",
        item: { text: "輕便雨衣備用", category: "裝備" },
      },
      {
        type: "add_personal_checklist",
        label: "新增個人退稅單",
        phase: "returnTrip",
        item: { text: "檢查個人護照免稅封條", category: "退稅" },
      },
    ];

    const { updatedTrip, updatedPersonalChecklist, appliedSummaries } =
      applyTripPatchActions(trip, personal, actions);

    // Original object stays immutable
    expect(trip.days[1].items.length).toBe(origDay2Len);

    expect(appliedSummaries).toHaveLength(6);
    expect(updatedTrip.days[1].items.length).toBe(origDay2Len + 1);
    expect(
      updatedTrip.days[0].items.some((i) => i.title.includes("室內雨備"))
    ).toBe(true);
    expect(updatedTrip.foodList.some((f) => f.name === "暖暮拉麵")).toBe(true);
    expect(
      updatedTrip.souvenirList.some((s) => s.name === "茅乃舍高湯包")
    ).toBe(true);
    expect(
      updatedTrip.sharedChecklists.preTrip.some((c) =>
        c.text.includes("輕便雨衣")
      )
    ).toBe(true);
    expect(
      updatedPersonalChecklist.returnTrip.some((c) =>
        c.text.includes("免稅封條")
      )
    ).toBe(true);

    const prog = computeTripProgress(updatedTrip, updatedPersonalChecklist);
    expect(prog.itineraryTotal).toBeGreaterThan(0);
    expect(prog.foodTotal).toBe(trip.foodList.length + 1);
  });
});
