import { NextResponse } from "next/server";
import { fetchTripWeather } from "@/lib/weather";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const timezone = searchParams.get("timezone") || "auto";
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;
  const locationName = searchParams.get("locationName") || undefined;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json(
      { error: "缺少有效的經緯度參數 (lat, lng)" },
      { status: 400 }
    );
  }

  try {
    const weather = await fetchTripWeather(
      lat,
      lng,
      timezone,
      startDate,
      endDate,
      locationName
    );
    return NextResponse.json(weather, {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
      },
    });
  } catch (error) {
    console.error("[/api/weather] Error:", error);
    return NextResponse.json(
      { error: "暫時無法取得即時氣象資料，請稍後再試" },
      { status: 502 }
    );
  }
}
