import { describe, expect, it } from "vitest";
import { describeWeatherCode, generateOutfitGuide } from "@/lib/weather";

describe("weather engine", () => {
  it("describes WMO weather codes accurately", () => {
    expect(describeWeatherCode(0)).toEqual({
      label: "晴朗無雲",
      iconKey: "sun",
      isRainy: false,
    });
    expect(describeWeatherCode(63)).toEqual({
      label: "陣雨或降雨",
      iconKey: "rain",
      isRainy: true,
    });
    expect(describeWeatherCode(95).iconKey).toBe("storm");
  });

  it("generates layered cold + rain + wind advice when conditions warrant", () => {
    const outfit = generateOutfitGuide({
      date: "2026-12-17",
      weatherCode: 61,
      conditionLabel: "陣雨或降雨",
      iconKey: "rain",
      isRainy: true,
      tempMinC: 6,
      tempMaxC: 15,
      apparentMinC: 3,
      apparentMaxC: 13,
      precipitationProbabilityMax: 75,
      windSpeedMaxKmh: 28,
      uvIndexMax: 2,
    });

    expect(outfit.headline).toContain("多層次");
    expect(outfit.clothingLayers).toContain("日夜溫差達 9°C");
    expect(outfit.footwearTip).toContain("防潑水");
    expect(outfit.gearReminders.some((r) => r.includes("降雨機率 75%"))).toBe(true);
    expect(outfit.gearReminders.some((r) => r.includes("陣風"))).toBe(true);
  });

  it("generates hot UV sunscreen advice on sunny hot days", () => {
    const outfit = generateOutfitGuide({
      date: "2026-08-01",
      weatherCode: 0,
      conditionLabel: "晴朗無雲",
      iconKey: "sun",
      isRainy: false,
      tempMinC: 26,
      tempMaxC: 34,
      apparentMinC: 29,
      apparentMaxC: 37,
      precipitationProbabilityMax: 10,
      windSpeedMaxKmh: 8,
      uvIndexMax: 9,
    });

    expect(outfit.headline).toContain("高溫");
    expect(outfit.gearReminders.some((r) => r.includes("紫外線"))).toBe(true);
  });
});
