export type ItineraryCategory =
  | "transport"
  | "sightseeing"
  | "food"
  | "shopping"
  | "hotel"
  | "activity";

export interface TripCoordinates {
  lat: number;
  lng: number;
  timezone: string;
}

export interface FlightInfo {
  id: string;
  direction: "outbound" | "return";
  airline: string;
  flightNumber: string;
  date: string; // YYYY-MM-DD
  departureAirport: string;
  departureTerminal?: string;
  departureTime: string; // HH:mm
  arrivalAirport: string;
  arrivalTerminal?: string;
  arrivalTime: string; // HH:mm
  baggageNote?: string;
  bookingRef?: string;
  statusNote?: string;
  lastCheckedAt?: string;
  lastCheckedSummary?: string;
  lastCheckedSources?: GuideSource[];
}

export interface ItineraryItem {
  id: string;
  time: string; // HH:mm
  title: string;
  category: ItineraryCategory;
  locationName: string;
  mapQuery: string;
  notes?: string;
  rainAlternative?: string;
  completed: boolean;
  completedBy?: string;
  completedAt?: string;
}

export interface TripDay {
  dayNumber: number;
  date: string; // YYYY-MM-DD
  title: string;
  areaSummary: string;
  items: ItineraryItem[];
}

export interface PlaceRecommendation {
  id: string;
  name: string;
  area: string;
  category: string;
  specialty: string;
  priceRange?: string;
  openHoursNote?: string;
  mapQuery: string;
  notes?: string;
  checked: boolean;
  checkedBy?: string;
}

export interface SouvenirItem {
  id: string;
  name: string;
  brandOrShop: string;
  whereToBuy: string;
  recipientNote?: string;
  priceNote?: string;
  carryRuleNote?: string;
  checked: boolean;
  checkedBy?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  category: string;
  important?: boolean;
  checked: boolean;
  checkedBy?: string;
}

export interface PersonalChecklist {
  preTrip: ChecklistItem[];
  returnTrip: ChecklistItem[];
  updatedAt: string;
}

export interface ReturnNotices {
  taxFreeTips: string[];
  luggageRules: string[];
  airportTransferTip: string;
  checkoutChecklistNote: string;
}

export interface TripMember {
  displayName: string;
  photoURL?: string;
  role: "owner" | "companion";
  joinedAt?: string;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  coordinates: TripCoordinates;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  ownerId: string;
  memberIds: string[];
  members: Record<string, TripMember>;
  inviteCode: string;
  flights: FlightInfo[];
  days: TripDay[];
  foodList: PlaceRecommendation[];
  souvenirList: SouvenirItem[];
  sharedChecklists: {
    preTrip: ChecklistItem[];
    returnTrip: ChecklistItem[];
  };
  returnNotices: ReturnNotices;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TripPatchAction =
  | {
      type: "add_itinerary_item";
      label: string;
      dayNumber: number;
      item: Omit<ItineraryItem, "id" | "completed" | "completedBy" | "completedAt">;
    }
  | {
      type: "replace_itinerary_item";
      label: string;
      dayNumber: number;
      targetItemId?: string;
      targetTitle: string;
      newItem: Omit<ItineraryItem, "id" | "completed" | "completedBy" | "completedAt">;
    }
  | {
      type: "add_food";
      label: string;
      food: Omit<PlaceRecommendation, "id" | "checked" | "checkedBy">;
    }
  | {
      type: "add_souvenir";
      label: string;
      souvenir: Omit<SouvenirItem, "id" | "checked" | "checkedBy">;
    }
  | {
      type: "add_shared_checklist";
      label: string;
      phase: "preTrip" | "returnTrip";
      item: Omit<ChecklistItem, "id" | "checked" | "checkedBy">;
    }
  | {
      type: "add_personal_checklist";
      label: string;
      phase: "preTrip" | "returnTrip";
      item: Omit<ChecklistItem, "id" | "checked" | "checkedBy">;
    };

export interface GuideSource {
  title: string;
  url: string;
}

export interface GuideMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  authorUid: string;
  authorName: string;
  sources?: GuideSource[];
  proposedActions?: TripPatchAction[];
  proposedActionsApplied?: boolean;
  createdAt: string;
}

export interface OutfitGuide {
  headline: string;
  clothingLayers: string;
  footwearTip: string;
  gearReminders: string[];
  tags: string[];
}

export interface DailyWeather {
  date: string; // YYYY-MM-DD
  weatherCode: number;
  conditionLabel: string;
  iconKey: "sun" | "partly-cloudy" | "cloudy" | "rain" | "storm" | "snow" | "fog";
  isRainy: boolean;
  tempMinC: number;
  tempMaxC: number;
  apparentMinC: number;
  apparentMaxC: number;
  precipitationProbabilityMax: number;
  windSpeedMaxKmh: number;
  uvIndexMax: number;
  outfit: OutfitGuide;
}

export interface WeatherResponse {
  locationName?: string;
  timezone: string;
  fetchedAt: string;
  days: DailyWeather[];
  notice?: string;
}
