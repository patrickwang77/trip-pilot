import { NextResponse } from "next/server";
import { requireAllowlistedCaller } from "@/lib/firebase/admin";
import { isGeminiConfigured, runStructuredInteraction } from "@/lib/gemini";
import {
  LEADER_RESPONSE_JSON_SCHEMA,
  LeaderResponseSchema,
} from "@/lib/schemas";
import type { DailyWeather, Trip } from "@/types/trip";

export async function POST(request: Request) {
  const auth = await requireAllowlistedCaller(request);
  if (auth.response) return auth.response;

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "尚未設定 GEMINI_API_KEY。請在 .env.local 設定 GEMINI_API_KEY 後重新啟動，即可啟用隨身 AI 領隊與聯網查證功能。",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      trip: Trip;
      weatherDays?: DailyWeather[];
      activeDayNumber?: number;
      message: string;
      history?: Array<{ role: "user" | "assistant"; content: string }>;
    };

    if (!body?.trip || !body?.message?.trim()) {
      return NextResponse.json(
        { error: "缺少旅程內容或提問訊息" },
        { status: 400 }
      );
    }

    const { trip, weatherDays = [], activeDayNumber = 1, message, history = [] } = body;

    const compactDays = trip.days.map((d) => ({
      dayNumber: d.dayNumber,
      date: d.date,
      title: d.title,
      items: d.items.map((i) => ({
        id: i.id,
        time: i.time,
        title: i.title,
        completed: i.completed,
        rainAlternative: i.rainAlternative,
      })),
    }));

    const compactWeather = weatherDays.slice(0, 7).map((w) => ({
      date: w.date,
      condition: w.conditionLabel,
      tempC: `${w.tempMinC}~${w.tempMaxC}`,
      rainProb: `${w.precipitationProbabilityMax}%`,
      windKmh: w.windSpeedMaxKmh,
      outfit: w.outfit.headline,
    }));

    const recentHistory = history
      .slice(-6)
      .map((h) => `${h.role === "user" ? "旅客" : "領隊"}: ${h.content}`)
      .join("\n");

    const prompt = [
      `目前旅程：${trip.title}（目的地：${trip.destination}，${trip.startDate} ~ ${trip.endDate}，目前聚焦 Day ${activeDayNumber}）`,
      `航班：${JSON.stringify(trip.flights.map((f) => ({ dir: f.direction, no: f.flightNumber, date: f.date, dep: f.departureAirport, depTime: f.departureTime, arr: f.arrivalAirport, arrTime: f.arrivalTime })))}`,
      `行程進度：${JSON.stringify(compactDays)}`,
      `已有美食清單：${trip.foodList.map((f) => `${f.name}(${f.checked ? "已吃" : "未吃"})`).join("、")}`,
      `已有伴手禮：${trip.souvenirList.map((s) => `${s.name}(${s.checked ? "已買" : "未買"})`).join("、")}`,
      `近期即時天氣與穿搭基準：${JSON.stringify(compactWeather)}`,
      recentHistory ? `\n近期對話：\n${recentHistory}` : "",
      `\n旅客提問：${message.trim()}`,
      `\n指示：請以貼心、精簡且實用的隨身領隊身分回答（繁體中文），必要時使用 Google 搜尋確認營業時間、是否歇業、最新退稅規定或雨天室內備案。若回答中建議了具體的「替換雨備、加新景點、推薦新餐廳/伴手禮、或新增打包/回程注意事項」，請同時放入 proposedActions 讓旅客能一鍵套用進手冊（若純問答則回傳空陣列）。`,
    ]
      .filter(Boolean)
      .join("\n");

    const { data, sources } = await runStructuredInteraction({
      systemInstruction:
        "You are an experienced, friendly Traditional Chinese AI travel tour leader inside TripPilot AI. Ground your factual answers with Google Search when checking current opening hours, closures, flight info, or weather-aware indoor alternatives. Keep replies scannable on mobile screens.",
      input: prompt,
      schema: LEADER_RESPONSE_JSON_SCHEMA,
      useSearch: true,
      parse: (obj) => LeaderResponseSchema.parse(obj),
    });

    return NextResponse.json({
      reply: data.reply,
      proposedActions: data.proposedActions,
      sources,
    });
  } catch (error) {
    console.error("[/api/ai/leader] Error:", error);
    return NextResponse.json(
      { error: "隨身領隊目前忙碌或連線異常，請稍後再試" },
      { status: 500 }
    );
  }
}
