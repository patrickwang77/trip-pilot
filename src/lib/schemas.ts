import { z } from "zod";

export const ItineraryCategoryEnum = z.enum([
  "transport",
  "sightseeing",
  "food",
  "shopping",
  "hotel",
  "activity",
]);

export const RawItineraryItemSchema = z.object({
  time: z.string().min(1).default("09:00"),
  title: z.string().min(1),
  category: ItineraryCategoryEnum.default("sightseeing"),
  locationName: z.string().min(1),
  mapQuery: z.string().min(1),
  notes: z.string().optional(),
  rainAlternative: z.string().optional(),
});

export const RawTripDaySchema = z.object({
  dayNumber: z.number().int().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  title: z.string().min(1),
  areaSummary: z.string().min(1),
  items: z.array(RawItineraryItemSchema).min(1),
});

export const RawFlightSchema = z.object({
  direction: z.enum(["outbound", "return"]),
  airline: z.string().min(1),
  flightNumber: z.string().min(1),
  date: z.string().optional(),
  departureAirport: z.string().min(1),
  departureTerminal: z.string().optional(),
  departureTime: z.string().default("--:--"),
  arrivalAirport: z.string().min(1),
  arrivalTerminal: z.string().optional(),
  arrivalTime: z.string().default("--:--"),
  baggageNote: z.string().optional(),
  bookingRef: z.string().optional(),
});

export const RawFoodSchema = z.object({
  name: z.string().min(1),
  area: z.string().min(1),
  category: z.string().min(1),
  specialty: z.string().min(1),
  priceRange: z.string().optional(),
  openHoursNote: z.string().optional(),
  mapQuery: z.string().min(1),
  notes: z.string().optional(),
});

export const RawSouvenirSchema = z.object({
  name: z.string().min(1),
  brandOrShop: z.string().min(1),
  whereToBuy: z.string().min(1),
  recipientNote: z.string().optional(),
  priceNote: z.string().optional(),
  carryRuleNote: z.string().optional(),
});

export const RawChecklistItemSchema = z.object({
  text: z.string().min(1),
  category: z.string().min(1),
  important: z.boolean().optional(),
});

export const TripIngestSchema = z.object({
  title: z.string().min(1),
  destination: z.string().min(1),
  coordinates: z
    .object({
      lat: z.number(),
      lng: z.number(),
      timezone: z.string().default("auto"),
    })
    .optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  flights: z.array(RawFlightSchema).default([]),
  days: z.array(RawTripDaySchema).min(1),
  foodList: z.array(RawFoodSchema).default([]),
  souvenirList: z.array(RawSouvenirSchema).default([]),
  sharedPreTripChecklist: z.array(RawChecklistItemSchema).default([]),
  sharedReturnChecklist: z.array(RawChecklistItemSchema).default([]),
  personalPreTripChecklist: z.array(RawChecklistItemSchema).default([]),
  personalReturnChecklist: z.array(RawChecklistItemSchema).default([]),
  returnNotices: z.object({
    taxFreeTips: z.array(z.string()).default([]),
    luggageRules: z.array(z.string()).default([]),
    airportTransferTip: z.string().default(""),
    checkoutChecklistNote: z.string().default(""),
  }),
});

export type TripIngestOutput = z.infer<typeof TripIngestSchema>;

export const TripPatchActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("add_itinerary_item"),
    label: z.string().min(1),
    dayNumber: z.number().int().min(1),
    item: RawItineraryItemSchema,
  }),
  z.object({
    type: z.literal("replace_itinerary_item"),
    label: z.string().min(1),
    dayNumber: z.number().int().min(1),
    targetItemId: z.string().optional(),
    targetTitle: z.string().min(1),
    newItem: RawItineraryItemSchema,
  }),
  z.object({
    type: z.literal("add_food"),
    label: z.string().min(1),
    food: RawFoodSchema,
  }),
  z.object({
    type: z.literal("add_souvenir"),
    label: z.string().min(1),
    souvenir: RawSouvenirSchema,
  }),
  z.object({
    type: z.literal("add_shared_checklist"),
    label: z.string().min(1),
    phase: z.enum(["preTrip", "returnTrip"]),
    item: RawChecklistItemSchema,
  }),
  z.object({
    type: z.literal("add_personal_checklist"),
    label: z.string().min(1),
    phase: z.enum(["preTrip", "returnTrip"]),
    item: RawChecklistItemSchema,
  }),
]);

export const LeaderResponseSchema = z.object({
  reply: z.string().min(1),
  proposedActions: z.array(TripPatchActionSchema).default([]),
});

export type LeaderResponseOutput = z.infer<typeof LeaderResponseSchema>;

export const FlightStatusSchema = z.object({
  statusBadge: z.string().min(1),
  summary: z.string().min(1),
  terminalInfo: z.string().optional(),
  checkInReminder: z.string().min(1),
});

export type FlightStatusOutput = z.infer<typeof FlightStatusSchema>;

const ITINERARY_ITEM_JSON_SCHEMA = {
  type: "object",
  properties: {
    time: { type: "string", description: "HH:mm 24-hour time" },
    title: { type: "string" },
    category: {
      type: "string",
      enum: ["transport", "sightseeing", "food", "shopping", "hotel", "activity"],
    },
    locationName: { type: "string" },
    mapQuery: { type: "string", description: "Accurate Google Maps search query" },
    notes: { type: "string" },
    rainAlternative: { type: "string", description: "Indoor backup if raining" },
  },
  required: ["time", "title", "category", "locationName", "mapQuery"],
};

const CHECKLIST_ITEM_JSON_SCHEMA = {
  type: "object",
  properties: {
    text: { type: "string" },
    category: { type: "string" },
    important: { type: "boolean" },
  },
  required: ["text", "category"],
};

const FOOD_JSON_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    area: { type: "string" },
    category: { type: "string" },
    specialty: { type: "string" },
    priceRange: { type: "string" },
    openHoursNote: { type: "string" },
    mapQuery: { type: "string" },
    notes: { type: "string" },
  },
  required: ["name", "area", "category", "specialty", "mapQuery"],
};

const SOUVENIR_JSON_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    brandOrShop: { type: "string" },
    whereToBuy: { type: "string" },
    recipientNote: { type: "string" },
    priceNote: { type: "string" },
    carryRuleNote: { type: "string" },
  },
  required: ["name", "brandOrShop", "whereToBuy"],
};

export const TRIP_INGEST_JSON_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    destination: { type: "string" },
    coordinates: {
      type: "object",
      properties: {
        lat: { type: "number" },
        lng: { type: "number" },
        timezone: { type: "string" },
      },
      required: ["lat", "lng", "timezone"],
    },
    startDate: { type: "string", description: "YYYY-MM-DD" },
    endDate: { type: "string", description: "YYYY-MM-DD" },
    flights: {
      type: "array",
      items: {
        type: "object",
        properties: {
          direction: { type: "string", enum: ["outbound", "return"] },
          airline: { type: "string" },
          flightNumber: { type: "string" },
          date: { type: "string" },
          departureAirport: { type: "string" },
          departureTerminal: { type: "string" },
          departureTime: { type: "string" },
          arrivalAirport: { type: "string" },
          arrivalTerminal: { type: "string" },
          arrivalTime: { type: "string" },
          baggageNote: { type: "string" },
          bookingRef: { type: "string" },
        },
        required: ["direction", "airline", "flightNumber", "departureAirport", "arrivalAirport"],
      },
    },
    days: {
      type: "array",
      items: {
        type: "object",
        properties: {
          dayNumber: { type: "integer" },
          date: { type: "string" },
          title: { type: "string" },
          areaSummary: { type: "string" },
          items: { type: "array", items: ITINERARY_ITEM_JSON_SCHEMA },
        },
        required: ["dayNumber", "title", "areaSummary", "items"],
      },
    },
    foodList: { type: "array", items: FOOD_JSON_SCHEMA },
    souvenirList: { type: "array", items: SOUVENIR_JSON_SCHEMA },
    sharedPreTripChecklist: { type: "array", items: CHECKLIST_ITEM_JSON_SCHEMA },
    sharedReturnChecklist: { type: "array", items: CHECKLIST_ITEM_JSON_SCHEMA },
    personalPreTripChecklist: { type: "array", items: CHECKLIST_ITEM_JSON_SCHEMA },
    personalReturnChecklist: { type: "array", items: CHECKLIST_ITEM_JSON_SCHEMA },
    returnNotices: {
      type: "object",
      properties: {
        taxFreeTips: { type: "array", items: { type: "string" } },
        luggageRules: { type: "array", items: { type: "string" } },
        airportTransferTip: { type: "string" },
        checkoutChecklistNote: { type: "string" },
      },
      required: ["taxFreeTips", "luggageRules", "airportTransferTip", "checkoutChecklistNote"],
    },
  },
  required: [
    "title",
    "destination",
    "startDate",
    "endDate",
    "days",
    "foodList",
    "souvenirList",
    "sharedPreTripChecklist",
    "sharedReturnChecklist",
    "personalPreTripChecklist",
    "personalReturnChecklist",
    "returnNotices",
  ],
};

export const LEADER_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description: "Practical, concise Traditional Chinese tour-leader answer",
    },
    proposedActions: {
      type: "array",
      description:
        "Optional actionable trip updates user can apply with 1 tap. Empty array if purely informational.",
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: [
              "add_itinerary_item",
              "replace_itinerary_item",
              "add_food",
              "add_souvenir",
              "add_shared_checklist",
              "add_personal_checklist",
            ],
          },
          label: { type: "string", description: "Short button caption in Traditional Chinese" },
          dayNumber: { type: "integer" },
          targetItemId: { type: "string" },
          targetTitle: { type: "string" },
          phase: { type: "string", enum: ["preTrip", "returnTrip"] },
          item: {
            type: "object",
            properties: {
              time: { type: "string" },
              title: { type: "string" },
              category: { type: "string" },
              locationName: { type: "string" },
              mapQuery: { type: "string" },
              notes: { type: "string" },
              rainAlternative: { type: "string" },
              text: { type: "string" },
              important: { type: "boolean" },
            },
          },
          newItem: ITINERARY_ITEM_JSON_SCHEMA,
          food: FOOD_JSON_SCHEMA,
          souvenir: SOUVENIR_JSON_SCHEMA,
        },
        required: ["type", "label"],
      },
    },
  },
  required: ["reply", "proposedActions"],
};

export const FLIGHT_STATUS_JSON_SCHEMA = {
  type: "object",
  properties: {
    statusBadge: {
      type: "string",
      description: "Short status badge like 準點預估, 建議即時查官網, 注意航廈變動",
    },
    summary: {
      type: "string",
      description: "Traditional Chinese concise flight schedule, terminal, and recent status summary",
    },
    terminalInfo: { type: "string" },
    checkInReminder: { type: "string" },
  },
  required: ["statusBadge", "summary", "checkInReminder"],
};
