import { describe, expect, it } from "vitest";
import {
  FlightStatusSchema,
  LeaderResponseSchema,
  TripIngestSchema,
} from "@/lib/schemas";

describe("AI response schemas", () => {
  it("validates a complete structured TripIngest response", () => {
    const sample = {
      title: "釜山 4 天 3 夜海景美食旅",
      destination: "韓國釜山",
      coordinates: { lat: 35.1796, lng: 129.0756, timezone: "Asia/Seoul" },
      startDate: "2026-12-20",
      endDate: "2026-12-23",
      flights: [
        {
          direction: "outbound",
          airline: "大韓航空",
          flightNumber: "KE188",
          departureAirport: "TPE",
          arrivalAirport: "PUS",
        },
      ],
      days: [
        {
          dayNumber: 1,
          date: "2026-12-20",
          title: "西面・廣安里",
          areaSummary: "西面・廣安里海灘",
          items: [
            {
              time: "14:00",
              title: "廣安里海水浴場散步",
              category: "sightseeing",
              locationName: "Gwangalli Beach",
              mapQuery: "Gwangalli Beach Busan",
            },
          ],
        },
      ],
      foodList: [],
      souvenirList: [],
      sharedPreTripChecklist: [],
      sharedReturnChecklist: [],
      personalPreTripChecklist: [],
      personalReturnChecklist: [],
      returnNotices: {
        taxFreeTips: ["機場退稅櫃台辦理"],
        luggageRules: ["行動電源隨身攜帶"],
        airportTransferTip: "金海輕軌轉地鐵",
        checkoutChecklistNote: "確認房卡與護照",
      },
    };

    const parsed = TripIngestSchema.parse(sample);
    expect(parsed.title).toBe("釜山 4 天 3 夜海景美食旅");
    expect(parsed.days[0].items[0].category).toBe("sightseeing");
  });

  it("rejects invalid date formats in TripIngestSchema", () => {
    expect(() =>
      TripIngestSchema.parse({
        title: "Bad Dates",
        destination: "Tokyo",
        startDate: "2026/12/20",
        endDate: "2026-12-23",
        days: [],
        returnNotices: {},
      })
    ).toThrow();
  });

  it("validates LeaderResponseSchema and FlightStatusSchema", () => {
    const leader = LeaderResponseSchema.parse({
      reply: "今天早晚偏涼，建議洋蔥式穿搭。",
      proposedActions: [
        {
          type: "add_shared_checklist",
          label: "新增防風外套提醒",
          phase: "preTrip",
          item: { text: "攜帶防風外套", category: "穿搭" },
        },
      ],
    });
    expect(leader.proposedActions).toHaveLength(1);

    const flight = FlightStatusSchema.parse({
      statusBadge: "準點預估",
      summary: "目前航班起降正常",
      checkInReminder: "起飛前 2.5 小時抵達",
    });
    expect(flight.statusBadge).toBe("準點預估");
  });
});
