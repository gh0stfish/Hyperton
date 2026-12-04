import { floats } from "./floats";

/** The shared Floats ID Supabase client (owned by the Floats SDK, so there is only one per page). */
export function getFloatsClient(): Promise<any> {
  const sdk = floats();
  return sdk ? sdk.client() : Promise.reject(new Error("Floats ID is unavailable. You can keep playing as a guest."));
}
