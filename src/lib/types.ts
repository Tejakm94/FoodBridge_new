export type Role = "donor" | "receiver" | "admin";

export type User = {
  id: string;
  role: Role;
  org_name: string;
  org_type: string;
  contact_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  reg_number: string | null;
  people_served: number | null;
  status: "pending" | "approved" | "blocked";
  location_source: "gps" | "adjusted" | "manual" | null;
  location_accuracy: number | null;
  created_at: string;
};

export type Donation = {
  id: string;
  donor_id: string;
  title: string;
  description: string | null;
  food_type: "veg" | "nonveg";
  servings_total: number;
  servings_left: number;
  photo: string | null;
  cooked_at: string;
  best_before: string;
  pickup_address: string;
  lat: number;
  lng: number;
  status: "available" | "allocated" | "cancelled";
  created_at: string;
};

export type FoodRequest = {
  id: string;
  receiver_id: string;
  servings_needed: number;
  servings_committed: number;
  food_pref: "veg" | "nonveg" | "any";
  needed_by: string;
  notes: string | null;
  status: "open" | "fulfilled" | "cancelled";
  created_at: string;
};

export type DeliveryStatus = "accepted" | "on_the_way" | "handed_over" | "confirmed" | "cancelled";

export type Delivery = {
  id: string;
  donation_id: string;
  request_id: string;
  donor_id: string;
  receiver_id: string;
  servings: number;
  mode: "donor_drop" | "receiver_pickup";
  status: DeliveryStatus;
  otp: string;
  received_servings: number | null;
  receiver_note: string | null;
  flagged: boolean;
  created_at: string;
  updated_at: string;
};

export const DONOR_TYPES = [
  "Hotel",
  "Restaurant",
  "Convention hall",
  "Wedding / event venue",
  "Caterer",
  "Corporate canteen",
  "Individual",
] as const;

export const RECEIVER_TYPES = [
  "NGO",
  "Ashram",
  "Orphanage",
  "Old-age home",
  "Shelter home",
  "Community kitchen",
] as const;

/** Suggestions only: any city or town in India can be typed. */
export const INDIAN_CITIES = [
  "Ahmedabad", "Bengaluru", "Bhopal", "Bhubaneswar", "Chandigarh", "Chennai", "Coimbatore", "Delhi",
  "Guwahati", "Hubballi", "Hyderabad", "Indore", "Jaipur", "Kochi", "Kolkata", "Lucknow", "Madurai",
  "Mangaluru", "Mumbai", "Mysuru", "Nagpur", "Nashik", "Patna", "Pune", "Raipur", "Ranchi", "Surat",
  "Thiruvananthapuram", "Vadodara", "Varanasi", "Vijayawada", "Visakhapatnam",
] as const;

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  accepted: "Accepted",
  on_the_way: "On the way",
  handed_over: "Handed over",
  confirmed: "Received & confirmed",
  cancelled: "Cancelled",
};
