import type { APIContext } from "astro";
import { profile } from "../../lib/profile";

const lifetimeDays = 360;

export function GET({ site }: APIContext) {
  const expires = new Date(Date.now() + lifetimeDays * 86_400_000).toISOString().replace(/\.\d+Z$/, "Z");
  const lines = [
    `Contact: mailto:${profile.basics.email}`,
    `Expires: ${expires}`,
    "Preferred-Languages: en, ru",
    `Canonical: ${new URL("/.well-known/security.txt", site)}`,
  ];
  return new Response(`${lines.join("\n")}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
