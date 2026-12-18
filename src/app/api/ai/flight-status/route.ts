import { NextResponse } from "next/server";
import { requireAllowlistedCaller } from "@/lib/firebase/admin";
import { isGeminiConfigured, runStructuredInteraction } from "@/lib/gemini";
import {
  FLIGHT_STATUS_JSON_SCHEMA,
  FlightStatusSchema,
} from "@/lib/schemas";

export async function POST(request: Request) {
  const auth = await requireAllowlistedCaller(request);
  if (auth.response) return auth.response;

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "尚未設定 GEMINI_API_KEY。你可以直接點擊下方 Google / FlightAware 連結免費查詢航班動態，或設定金鑰後啟用 AI 摘要。",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      flightNumber: string;
      airline?: string;
      date?: string;
      departureAirport?: string;
      arrivalAirport?: string;
    };

    if (!body?.flightNumber?.trim()) {
      return NextResponse.json({ error: "缺少航班編號" }, { status: 400 });
    }

    const prompt = [
      `請使用 Google 搜尋查詢航班「${body.flightNumber}」（${body.airline || ""}）的航線資訊、常態起降航廈、報到櫃檯與最近航班動態或準點概況。`,
      `預定日期：${body.date || "近期"}`,
      `出發地：${body.departureAirport || ""} -> 目的地：${body.arrivalAirport || ""}`,
      `請以繁體中文簡潔回覆目前可查到的航廈資訊、狀態摘要與報到時間提醒。若當日航班尚未開放即時追蹤，請誠實說明並提供常態航廈與建議提前抵達時間。`,
    ].join("\n");

    const { data, sources } = await runStructuredInteraction({
      systemInstruction:
        "You verify flight schedules, terminals, and live flight status using Google Search. Never fabricate live gate numbers or delays if unavailable in search results; clearly state what is verified.",
      input: prompt,
      schema: FLIGHT_STATUS_JSON_SCHEMA,
      useSearch: true,
      parse: (obj) => FlightStatusSchema.parse(obj),
    });

    return NextResponse.json({
      ...data,
      sources,
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[/api/ai/flight-status] Error:", error);
    return NextResponse.json(
      { error: "航班動態查詢失敗，請改用下方即時追蹤連結" },
      { status: 500 }
    );
  }
}
