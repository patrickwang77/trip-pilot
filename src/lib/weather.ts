import type { DailyWeather, OutfitGuide, WeatherResponse } from "@/types/trip";

interface WeatherCodeInfo {
  label: string;
  iconKey: DailyWeather["iconKey"];
  isRainy: boolean;
}

export function describeWeatherCode(code: number): WeatherCodeInfo {
  if (code === 0) return { label: "晴朗無雲", iconKey: "sun", isRainy: false };
  if (code === 1 || code === 2)
    return { label: "晴時多雲", iconKey: "partly-cloudy", isRainy: false };
  if (code === 3) return { label: "陰天多雲", iconKey: "cloudy", isRainy: false };
  if (code === 45 || code === 48)
    return { label: "有霧或薄霧", iconKey: "fog", isRainy: false };
  if ([51, 53, 55, 56, 57].includes(code))
    return { label: "毛毛細雨", iconKey: "rain", isRainy: true };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code))
    return { label: "陣雨或降雨", iconKey: "rain", isRainy: true };
  if ([71, 73, 75, 77, 85, 86].includes(code))
    return { label: "降雪", iconKey: "snow", isRainy: false };
  if ([95, 96, 99].includes(code))
    return { label: "雷陣雨", iconKey: "storm", isRainy: true };
  return { label: "多雲", iconKey: "cloudy", isRainy: false };
}

export function generateOutfitGuide(
  day: Omit<DailyWeather, "outfit">
): OutfitGuide {
  const {
    tempMinC,
    tempMaxC,
    apparentMaxC,
    precipitationProbabilityMax,
    windSpeedMaxKmh,
    uvIndexMax,
    isRainy,
  } = day;

  const swing = Math.round(tempMaxC - tempMinC);
  const effectiveMax = Math.max(tempMaxC, apparentMaxC);
  const tags: string[] = [];
  const gearReminders: string[] = [];

  let headline = "";
  let clothingLayers = "";
  let footwearTip = "建議穿著好走、支撐力佳的運動鞋或健走鞋。";

  if (tempMaxC <= 10) {
    headline = "寒冷冬裝洋蔥穿搭";
    clothingLayers =
      "發熱衣打底＋針織毛衣或刷毛上衣＋防風羽絨衣／羊毛大衣，早晚搭配圍巾與手套。";
    tags.push("保暖外套", "圍巾");
  } else if (tempMaxC <= 16) {
    headline = "涼爽多層次穿搭";
    clothingLayers =
      "長袖棉質上衣或薄針織衫＋防風夾克或風衣外套，早晚微涼進出室內好穿脫。";
    tags.push("洋蔥式穿搭", "防風外套");
  } else if (tempMaxC <= 22) {
    headline = "舒適春秋薄外套穿搭";
    clothingLayers =
      "透氣長袖或短袖搭配薄開襟衫／針織外套，白天走動舒適、傍晚加件薄外套剛好。";
    tags.push("薄外套", "舒適微涼");
  } else if (effectiveMax <= 28) {
    headline = "溫暖輕便短袖穿搭";
    clothingLayers =
      "透氣短袖或棉麻襯衫＋下身輕便長褲或裙裝，室內冷氣強時可備超薄防曬襯衫。";
    tags.push("透氣輕便", "薄防曬");
  } else {
    headline = "高溫酷暑清涼穿搭";
    clothingLayers =
      "排汗快乾短袖、無袖或涼感亞麻衣物，搭配寬鬆透氣下著並注意隨時補水。";
    tags.push("涼感防曬", "多補水");
  }

  if (swing >= 8) {
    clothingLayers += `（日夜溫差達 ${swing}°C，務必攜帶方便穿脫的外層！）`;
    tags.push(`溫差 ${swing}°C`);
  }

  if (isRainy || precipitationProbabilityMax >= 45) {
    gearReminders.push(
      `降雨機率 ${precipitationProbabilityMax}%，請攜帶摺疊傘或輕便雨衣，並優先安排室內備案。`
    );
    footwearTip = "建議穿著防潑水鞋款或深色耐髒運動鞋，避免布鞋濕透。";
    tags.push("帶雨具");
  }

  if (windSpeedMaxKmh >= 22) {
    gearReminders.push(
      `陣風可達 ${Math.round(windSpeedMaxKmh)} km/h，海邊或空曠景點體感更冷，建議外層防風。`
    );
    tags.push("防風");
  }

  if (uvIndexMax >= 6 && !isRainy) {
    gearReminders.push(
      `紫外線指數偏高（UV ${Math.round(uvIndexMax)}），建議備妥太陽眼鏡、帽子與防曬乳。`
    );
    tags.push("防曬墨鏡");
  }

  if (gearReminders.length === 0) {
    gearReminders.push("天候穩定好走，帶好輕便隨身包與行動電源即可輕鬆出發。");
  }

  return {
    headline,
    clothingLayers,
    footwearTip,
    gearReminders,
    tags: tags.slice(0, 4),
  };
}

export async function fetchTripWeather(
  lat: number,
  lng: number,
  timezone = "auto",
  startDate?: string,
  endDate?: string,
  locationName?: string
): Promise<WeatherResponse> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lng));
  url.searchParams.set("timezone", timezone || "auto");
  url.searchParams.set("forecast_days", "16");
  url.searchParams.set(
    "daily",
    [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "apparent_temperature_max",
      "apparent_temperature_min",
      "precipitation_probability_max",
      "wind_speed_10m_max",
      "uv_index_max",
    ].join(",")
  );

  const response = await fetch(url.toString(), {
    next: { revalidate: 1800 },
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo request failed with status ${response.status}`);
  }

  const data = (await response.json()) as {
    timezone?: string;
    daily?: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      apparent_temperature_max: number[];
      apparent_temperature_min: number[];
      precipitation_probability_max: (number | null)[];
      wind_speed_10m_max: number[];
      uv_index_max: (number | null)[];
    };
  };

  const daily = data.daily;
  if (!daily || !Array.isArray(daily.time)) {
    throw new Error("Open-Meteo response missing daily data");
  }

  const allDays: DailyWeather[] = daily.time.map((date, idx) => {
    const code = daily.weather_code[idx] ?? 0;
    const codeInfo = describeWeatherCode(code);
    const base: Omit<DailyWeather, "outfit"> = {
      date,
      weatherCode: code,
      conditionLabel: codeInfo.label,
      iconKey: codeInfo.iconKey,
      isRainy: codeInfo.isRainy,
      tempMinC: Math.round(daily.temperature_2m_min[idx] ?? 15),
      tempMaxC: Math.round(daily.temperature_2m_max[idx] ?? 20),
      apparentMinC: Math.round(
        daily.apparent_temperature_min[idx] ?? daily.temperature_2m_min[idx] ?? 15
      ),
      apparentMaxC: Math.round(
        daily.apparent_temperature_max[idx] ?? daily.temperature_2m_max[idx] ?? 20
      ),
      precipitationProbabilityMax: Math.round(
        daily.precipitation_probability_max[idx] ?? 0
      ),
      windSpeedMaxKmh: Math.round(daily.wind_speed_10m_max[idx] ?? 10),
      uvIndexMax: Math.round(daily.uv_index_max[idx] ?? 3),
    };
    return {
      ...base,
      outfit: generateOutfitGuide(base),
    };
  });

  let filteredDays = allDays;
  let notice: string | undefined;

  if (startDate && endDate) {
    const inRange = allDays.filter(
      (d) => d.date >= startDate && d.date <= endDate
    );
    if (inRange.length > 0) {
      filteredDays = inRange;
      if (inRange.length < allDays.length && endDate > allDays[allDays.length - 1].date) {
        notice = "部分較後期的行程日期尚未進入 16 天氣象預報範圍，待接近出發時將自動更新。";
      }
    } else {
      filteredDays = allDays.slice(0, 7);
      notice =
        "出發日期尚未進入 16 天精準預報視窗，目前顯示目的地未來 7 天最新天氣作為穿搭參考。";
    }
  }

  return {
    locationName,
    timezone: data.timezone || timezone,
    fetchedAt: new Date().toISOString(),
    days: filteredDays,
    notice,
  };
}

export async function geocodeDestination(query: string): Promise<{
  lat: number;
  lng: number;
  timezone: string;
  resolvedName: string;
} | null> {
  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", query.trim());
    url.searchParams.set("count", "1");
    url.searchParams.set("language", "zh");
    url.searchParams.set("format", "json");

    const res = await fetch(url.toString());
    if (!res.ok) return null;
    const data = (await res.json()) as {
      results?: Array<{
        latitude: number;
        longitude: number;
        timezone?: string;
        name: string;
      }>;
    };
    const top = data.results?.[0];
    if (!top) return null;
    return {
      lat: top.latitude,
      lng: top.longitude,
      timezone: top.timezone || "auto",
      resolvedName: top.name,
    };
  } catch {
    return null;
  }
}
