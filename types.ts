


export interface Coordinates {
  lat: number;
  lng: number;
}

export interface ItineraryItem {
  time: string;
  activity: string;
  location: string;
  description: string;
  coordinates: Coordinates;
}

export interface NearbyAttraction {
  name: string;
  rating: number;
  description: string;
  coordinates: Coordinates;
}

export interface TravelInfo {
    mode: 'Train' | 'Bus' | 'Flight' | 'Car';
    travelTime: string;
    details: string;
}

export interface DailyPlan {
  day: number;
  date: string;
  title: string;
  location: string; // The city for this day's plan
  travelInfo?: TravelInfo; // Optional travel info for days involving travel to a new city
  localEtiquette?: string[]; // Optional tips on local customs for the first day in a new city
  itinerary: ItineraryItem[];
  nearbyAttractions: NearbyAttraction[];
}

export interface TripPlan {
  id?: string; // Optional ID for saved trips
  formData?: TripFormData; // The original form data used to generate the trip
  destination: string; // This will now be an overall trip title
  totalDays: number;
  estimatedBudget: string;
  dailyPlans: DailyPlan[];
}

export interface TripFormData {
  startCity: string;
  destinations: string[];
  startDate: string;
  endDate: string;
  budget: string;
  travelStyle: string;
  mustInclude?: string;
  dontInclude?: string;
}

export interface ClimateAnalysis {
  isIdeal: boolean;
  analysis: string;
  suggestedStartDate?: string;
  suggestedEndDate?: string;
}

export type Page = 'welcome' | 'setup' | 'visualization' | 'dayDetails' | 'about';