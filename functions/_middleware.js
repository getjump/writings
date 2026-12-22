function quality(accept, type) {
  for (const entry of accept.toLowerCase().split(",")) {
    const [name, ...params] = entry.split(";").map((part) => part.trim());
    if (name !== type) continue;
    const q = params.find((param) => param.startsWith("q="));
    return q ? Number(q.slice(2)) || 0 : 1;
  }
  return 0;
}

function withVary(response) {
  const copy = new Response(response.body, response);
  copy.headers.append("Vary", "Accept");
  return copy;
}

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  const accept = request.headers.get("Accept") ?? "";
  const markdown = quality(accept, "text/markdown");
  const readable = request.method === "GET" || request.method === "HEAD";

  if (!readable || !url.pathname.endsWith("/")) return next();
  if (markdown > 0 && markdown >= quality(accept, "text/html")) {
    const path = url.pathname === "/" ? "/index.md" : `${url.pathname.slice(0, -1)}.md`;
    const asset = await env.ASSETS.fetch(new Request(new URL(path, url), { method: request.method }));
    if (asset.status === 200) {
      const response = withVary(asset);
      response.headers.delete("X-Robots-Tag");
      response.headers.set("Content-Type", "text/markdown; charset=utf-8");
      response.headers.set("Content-Location", path);
      return response;
    }
  }
  return withVary(await next());
}
