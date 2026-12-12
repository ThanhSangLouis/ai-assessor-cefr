import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../../../../../../", import.meta.url));
const entry = "/docs/design/student/billing/receipt/gate3/index.html";
const roots = [
  "docs/design/student/billing/receipt",
  "docs/design/shared",
  "src/aicefr/api/static",
].map((directory) => resolve(repo, directory));
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};

const fixturePages = new Map([
  ["/practice", "Luyện nói"],
  ["/credits", "Lượt của tôi"],
  ["/payment-terms", "Điều khoản thanh toán"],
  ["/login", "Đăng nhập"],
]);

function sendFixture(response, title, backTo, method) {
  response.writeHead(200, { "Content-Type": contentTypes[".html"], "Cache-Control": "no-store" });
  response.end(method === "HEAD" ? undefined : `<!doctype html>
<html lang="vi">
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Xem thử</title>
<style>body{max-width:38rem;margin:3rem auto;padding:1rem;font:1rem/1.5 system-ui}a{color:#ad3800}</style>
<main><h1>${title}</h1><p>Đích điều hướng mô phỏng của bản xem thử biên nhận.</p>
<a href="${backTo}">Về biên nhận</a></main>
</html>`);
}

createServer(async (request, response) => {
  try {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const url = new URL(request.url, "http://127.0.0.1");
    let pathname = decodeURIComponent(url.pathname);

    if (fixturePages.has(pathname)) {
      const referrer = new URL(request.headers.referer || entry, url);
      const scene = referrer.searchParams.get("scene");
      const theme = referrer.searchParams.get("theme");
      const back = new URLSearchParams();
      if (/^BR(?:0[124]|03[ab])$/.test(scene)) back.set("scene", scene);
      if (theme === "dark") back.set("theme", theme);
      const backTo = back.size ? entry + "?" + back.toString().replaceAll("&", "&amp;") : entry;
      sendFixture(response, fixturePages.get(pathname), backTo, request.method);
      return;
    }
    if (pathname === "/") {
      response.writeHead(302, { Location: entry + url.search }).end();
      return;
    }
    if (pathname === entry.replace("index.html", "")) pathname = entry;
    if (pathname.startsWith("/static/")) pathname = "/src/aicefr/api" + pathname;
    const file = resolve(repo, "." + pathname);
    const contentType = contentTypes[extname(file)];
    if (!contentType || !roots.some((root) => {
      const local = relative(root, file);
      return local.length > 0 && local !== ".." && !local.startsWith(".." + sep) && !isAbsolute(local);
    })) {
      response.writeHead(404).end();
      return;
    }
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": contentType, "Cache-Control": "no-store" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(9176, "127.0.0.1", () => {
  console.log("SCRUM-175: http://127.0.0.1:9176" + entry);
});
