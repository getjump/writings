import { test, expect } from "@playwright/test";
import { onRequest } from "../functions/_middleware.js";

const posts = [
  "/posts/01-protondb-compatibility-ml-x-claude/",
  "/posts/02-detector-before-protocol/",
  "/posts/03-huntrole-fake-take-home/",
];
const pages = ["/", "/about/", "/hire/", "/privacy/", ...posts];
const markdownPath = (path) => (path === "/" ? "/index.md" : `${path.slice(0, -1)}.md`);

for (const path of pages) {
  test(`page links to its Markdown version: ${path}`, async ({ page, request }) => {
    await page.goto(path);
    await expect(page.locator('link[rel="alternate"][type="text/markdown"]')).toHaveAttribute("href", markdownPath(path));
    const response = await request.get(markdownPath(path));
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/markdown");
    const body = await response.text();
    expect(body).toMatch(/^# \S/);
    const prose = body.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
    expect(prose, "no MDX syntax outside code").not.toMatch(/^import .+ from |<\/?[A-Z]\w+[\s/>]|<span/m);
  });
}

test("post Markdown keeps every section and code block of the page", async ({ page, request }) => {
  for (const path of posts) {
    await page.goto(path);
    const headings = await page.locator(".article h2, .article h3").evaluateAll((nodes) =>
      nodes.filter((node) => node.id && !node.closest("figure, .cm-wrap")).map((node) => node.id),
    );
    const body = await (await request.get(markdownPath(path))).text();
    const sections = body.replace(/^```[\s\S]*?^```/gm, "").match(/^#{2,3} .+/gm) ?? [];
    expect(sections.length, path).toBe(headings.length);
    expect((body.match(/^\s*(> )?```/gm) ?? []).length % 2, path).toBe(0);
  }
});

test("post Markdown carries the data of the figures", async ({ request }) => {
  const protondb = await (await request.get(markdownPath(posts[0]))).text();
  for (const fact of ["| works_oob | tinkering | 4748 | 40% |", "+IRT (Phase 12): 0.754", "| borked | 1138 (89%) |", "mean 1.71", "mean -1.11", "Contributor strictness (theta)"]) {
    expect(protondb).toContain(fact);
  }
  const huntrole = await (await request.get(markdownPath(posts[2]))).text();
  for (const fact of ["~/.config/gh/hosts.yml", "npm-cli.js, lib/cli.js", "Uninstalling the extension removes none of this.", "126 installs on 16 Nov", "| Treasury | LI.FI bridge and swaps |", "200.6 min", "MAL-2026-14545", "Early wallet 11.1 days"]) {
    expect(huntrole).toContain(fact);
  }
  expect(huntrole.match(/^\*\*Figure: /gm)).toHaveLength(7);
});

test("missing Markdown pages answer 404 and are not labelled as Markdown", async ({ request }) => {
  const response = await request.get("/no-such-page.md");
  expect(response.status()).toBe(404);
  expect(response.headers()["content-type"]).toContain("text/html");
});

test("cv.md carries the same facts as cv.json and no private fields", async ({ request }) => {
  const cv = await (await request.get("/cv.json")).json();
  expect(cv.basics.availability).toContain("Open to remote roles");
  const body = await (await request.get("/cv.md")).text();
  for (const role of cv.work) for (const text of [role.name, role.position, role.summary, ...role.highlights]) expect(body).toContain(text);
  for (const project of cv.projects) expect(body).toContain(`[${project.name}](${project.url})`);
  for (const skill of cv.skills) for (const keyword of skill.keywords) expect(body).toContain(keyword);
  expect(body).toContain(cv.basics.email);
  expect(body).not.toMatch(/\+\d[\d ()-]{8,}/);
});

test("every own link in llms.txt opens", async ({ request }) => {
  const response = await request.get("/llms.txt");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/plain");
  const links = [...(await response.text()).matchAll(/\]\(https:\/\/getjump\.me(\/[^)]*)\)/g)].map((match) => match[1]);
  for (const post of posts) expect(links).toContain(markdownPath(post));
  for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
});

test("security.txt is valid for at least 30 more days", async ({ request }) => {
  const response = await request.get("/.well-known/security.txt");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/plain");
  const body = await response.text();
  expect(body).toMatch(/^Contact: mailto:\S+@\S+$/m);
  expect(body).toContain("Canonical: https://getjump.me/.well-known/security.txt");
  const days = (new Date(body.match(/^Expires: (.+)$/m)[1]) - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(30);
  expect(days).toBeLessThan(366);
});

test("email is readable without JavaScript and markup does not leak into the text", async ({ page, request }) => {
  for (const path of pages) {
    const html = await (await request.get(path, { headers: { Accept: "text/html" } })).text();
    expect(html, path).toContain("mailto:contact@getjump.me");
    expect(html, path).not.toContain("email-protection");
    await page.goto(path);
    expect(await page.locator("body").innerText(), path).not.toMatch(/<!--|&lt;/);
  }
});

test("descriptions fit a search result", async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    expect(description.length, path).toBeGreaterThan(50);
    expect(description.length, path).toBeLessThanOrEqual(160);
  }
});

test("middleware picks the format from the Accept header", async () => {
  const call = async (accept, { path = "/hire/", found = true } = {}) => {
    const asked = [];
    const response = await onRequest({
      request: new Request(`https://getjump.me${path}`, { headers: accept ? { Accept: accept } : {} }),
      env: { ASSETS: { fetch: async (request) => {
        asked.push(new URL(request.url).pathname);
        return new Response("# md", { status: found ? 200 : 404, headers: { "X-Robots-Tag": "noindex" } });
      } } },
      next: async () => new Response("<html>", { headers: { "Content-Type": "text/html" } }),
    });
    return { response, asked, body: await response.text() };
  };
  const markdown = await call("text/markdown, text/html, */*");
  expect(markdown.body).toBe("# md");
  expect(markdown.asked).toEqual(["/hire.md"]);
  expect(markdown.response.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
  expect(markdown.response.headers.get("vary")).toContain("Accept");
  expect(markdown.response.headers.get("x-robots-tag")).toBeNull();
  expect((await call("text/markdown", { path: "/" })).asked).toEqual(["/index.md"]);
  for (const accept of [undefined, "*/*", "text/html,application/xhtml+xml,*/*;q=0.8", "text/html, text/markdown;q=0.5", "text/markdown;q=0"]) {
    const html = await call(accept);
    expect(html.body, String(accept)).toBe("<html>");
    expect(html.response.headers.get("vary")).toContain("Accept");
  }
  expect((await call("text/markdown", { found: false })).body).toBe("<html>");
});

test("the deployed host negotiates Markdown and keeps copies out of the index", async ({ request }) => {
  test.skip(!process.env.BASE_URL, "needs Cloudflare Pages or wrangler pages dev");
  for (const path of pages) {
    const markdown = await request.get(path, { headers: { Accept: "text/markdown" } });
    expect(markdown.headers()["content-type"], path).toBe("text/markdown; charset=utf-8");
    expect(markdown.headers()["x-robots-tag"], path).toBeUndefined();
    const html = await request.get(path, { headers: { Accept: "text/html" } });
    expect(html.headers()["content-type"], path).toContain("text/html");
    expect(html.headers()["vary"], path).toContain("Accept");
    const copy = await request.get(markdownPath(path));
    expect(copy.headers()["content-type"], path).toBe("text/markdown; charset=utf-8");
    expect(copy.headers()["x-robots-tag"], path).toBe("noindex");
  }
});
