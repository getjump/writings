import type { APIContext } from "astro";
import { getCollection } from "astro:content";
import { aboutMarkdown, cvMarkdown, hireMarkdown, homeMarkdown, postMarkdown } from "../lib/markdown";
import { sortByDate } from "../lib/posts";
import { rawContent } from "../content-pages/privacy.md";

export async function getStaticPaths() {
  const posts = sortByDate(await getCollection("posts"));
  const pages: Record<string, string> = {
    index: homeMarkdown(posts),
    about: aboutMarkdown(posts),
    hire: hireMarkdown(posts),
    cv: cvMarkdown(),
    privacy: `# Privacy\n\n${rawContent().trim()}\n`,
  };
  for (const post of posts) pages[`posts/${post.id}`] = await postMarkdown(post);
  return Object.entries(pages).map(([page, body]) => ({ params: { page }, props: { body } }));
}

export function GET({ props }: APIContext) {
  return new Response(props.body, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
