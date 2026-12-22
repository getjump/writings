import { availability, profile } from "../lib/profile";

export function GET() {
  return new Response(JSON.stringify({ ...profile, basics: { ...profile.basics, availability } }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}
