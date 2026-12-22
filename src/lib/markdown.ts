import { figureMarkdown } from "./figures";
import { availability, formatDate as formatMonth, intro, profile } from "./profile";
import { formatDate, postPath, type Post } from "./posts";

const site = new URL("/", profile.basics.url).href;
const absolute = (path: string) => new URL(path, site).href;

export function markdownPath(pathname: string) {
  return pathname === "/" ? "/index.md" : `${pathname.replace(/\/$/, "")}.md`;
}

export async function mdxToMarkdown(source: string) {
  const output: string[] = [];
  let fence = "";
  let quoted = false;
  const push = (line: string) => output.push(quoted ? `> ${line}`.trimEnd() : line);

  for (const line of source.split("\n")) {
    const marker = line.trim().match(/^(`{3,}|~{3,})/)?.[1];
    if (fence) {
      if (marker?.startsWith(fence)) fence = "";
      push(line);
      continue;
    }
    if (marker) {
      fence = marker;
      push(line);
      continue;
    }
    if (/^import .+ from /.test(line) || /^<span aria-hidden="true".*\/>$/.test(line)) continue;

    const tag = line.trim().match(/^<(\/?)([A-Z]\w*)([^>]*?)(\/?)>$/);
    if (!tag) {
      push(line);
      continue;
    }
    const [, closing, name, attributes] = tag;
    const title = attributes.match(/title="([^"]*)"/)?.[1];
    if (name === "TableEnhancements") continue;
    if (name === "Callout") {
      quoted = !closing;
      if (title) output.push(`> **${title}**`, ">");
    } else if (name === "Collapsible") {
      if (title) push(`**${title}**`);
    } else {
      push(await figureMarkdown(name, attributes));
    }
  }
  return output.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
const joinBlocks = (blocks: string[]) => `${blocks.join("\n\n")}\n`;

const contacts = () => [
  `Email: [${profile.basics.email}](mailto:${profile.basics.email})`,
  ...profile.basics.profiles.map((entry) => `${entry.network}: ${entry.url}`),
];
const projects = () => list(profile.projects.map((project) => `[${project.name}](${project.url}): ${project.description}`));

export const postLink = (post: Post) =>
  `[${post.data.title}](${absolute(markdownPath(postPath(post)))}): ${post.data.description}`;
const postList = (posts: Post[]) =>
  list(posts.map((post) => `${postLink(post)} (${formatDate(post.data.date)})`));

export function cvMarkdown() {
  return joinBlocks([
    `# ${profile.basics.name}`,
    `**${profile.basics.label}**`,
    profile.basics.summary,
    availability,
    list([
      ...contacts(),
      `Web page: ${profile.basics.url}`,
      `Other formats: [PDF](${absolute("/cv.pdf")}), [JSON](${absolute("/cv.json")})`,
    ]),
    "## Production experience",
    ...profile.work.flatMap((role) => [
      `### ${role.name}`,
      `${role.position}, ${formatMonth(role.startDate)} - ${formatMonth(role.endDate)}`,
      role.summary,
      ...(role.highlights.length > 0 ? [list(role.highlights)] : []),
    ]),
    "## Skills",
    list(profile.skills.map((skill) => `**${skill.name}:** ${skill.keywords.join(", ")}`)),
    "## Public projects",
    "Personal projects and open-source work, separate from production experience.",
    projects(),
    "## Education and languages",
    list([
      ...profile.education.map((entry) => `${entry.studyType}, ${entry.area}, ${entry.institution}, ${entry.startDate}-${entry.endDate}`),
      ...profile.languages.map((entry) => `${entry.language}: ${entry.fluency}`),
    ]),
    `Profile updated ${profile.meta.lastModified}.`,
  ]);
}

export function hireMarkdown(posts: Post[]) {
  return joinBlocks([cvMarkdown().trimEnd(), "## Engineering writing", postList(posts)]);
}

export function homeMarkdown(posts: Post[]) {
  return joinBlocks([
    "# Notes on distributed systems, testing and building with AI agents",
    `I'm [${profile.basics.name}](${absolute("/hire.md")}), ${intro}`,
    "## Writing",
    postList(posts),
    "## More",
    list([
      `[Experience, skills and contacts](${absolute("/hire.md")})`,
      `[About](${absolute("/about.md")})`,
      `[RSS](${absolute("/rss.xml")})`,
    ]),
  ]);
}

export function aboutMarkdown(posts: Post[]) {
  return joinBlocks([
    `# About ${profile.basics.name}`,
    `I'm ${profile.basics.name}, a senior backend engineer. ${profile.basics.summary}`,
    availability,
    `[Experience, skills and contact details](${absolute("/hire.md")}). CV: [Markdown](${absolute("/cv.md")}), [PDF](${absolute("/cv.pdf")}), [JSON](${absolute("/cv.json")}).`,
    "## Selected public work",
    projects(),
    "## Writing",
    postList(posts),
    "## Contact",
    list(contacts()),
  ]);
}

export async function postMarkdown(post: Post) {
  const url = absolute(postPath(post));
  return joinBlocks([
    `# ${post.data.title}`,
    post.data.description,
    list([
      `Author: [${profile.basics.name}](${absolute("/hire.md")})`,
      `Published: ${post.data.date.toISOString().slice(0, 10)}`,
      ...(post.data.updated ? [`Updated: ${post.data.updated.toISOString().slice(0, 10)}`] : []),
      `Web page: ${url}`,
    ]),
    await mdxToMarkdown(post.body ?? ""),
  ]);
}

export function llmsText(posts: Post[]) {
  return joinBlocks([
    `# ${profile.basics.name}`,
    `> ${profile.basics.label}. ${profile.basics.summary} ${availability}`,
    "This is a personal site: a CV and an engineering blog. Contact: " + profile.basics.email,
    "## CV",
    list([
      `[CV in Markdown](${absolute("/cv.md")}): experience, skills, projects, education, languages`,
      `[CV in JSON](${absolute("/cv.json")}): the same data with typed fields`,
      `[CV in PDF](${absolute("/cv.pdf")})`,
    ]),
    "## Writing",
    list(posts.map(postLink)),
    "## Other",
    list([
      `[Home](${absolute("/index.md")})`,
      `[About](${absolute("/about.md")})`,
      `[Privacy](${absolute("/privacy.md")}): what the site records about visits`,
      `[RSS](${absolute("/rss.xml")})`,
      `[Sitemap](${absolute("/sitemap-index.xml")})`,
      `[LLM Benches](https://bench.getjump.me/llms.txt): a separate site with model benchmarks. It has an MCP server at https://bench.getjump.me/mcp`,
    ]),
    "## Notes",
    list([
      "Every page except the search page has a Markdown version: replace the last slash of its address with `.md`. The home page is `/index.md`.",
      "The same address returns Markdown when the request has the header `Accept: text/markdown`.",
      "Figures in the posts are given as text and tables in the Markdown version, without the interactive details.",
    ]),
  ]);
}
