import { getCollection } from "astro:content";
import { llmsText } from "../lib/markdown";
import { sortByDate } from "../lib/posts";

export async function GET() {
  return new Response(llmsText(sortByDate(await getCollection("posts"))), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
