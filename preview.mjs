import http from "node:http";
import { readFile } from "node:fs/promises";
const root = new URL("./dist/", import.meta.url);
const mime = {
  html: "text/html",
  js: "application/javascript",
  css: "text/css",
  webp: "image/webp",
  png: "image/png",
  woff2: "font/woff2",
};
const server = http.createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const parts = decodeURIComponent(pathname).split("/").filter(Boolean);
    if (parts.some((p) => p.includes("\\") || p === "..")) throw Error();
    const target = new URL(
      parts.map(encodeURIComponent).join("/") || "index.html",
      root,
    );
    const data = await readFile(target);
    res.writeHead(200, {
      "Content-Type":
        mime[target.pathname.split(".").pop()] || "application/octet-stream",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("File not found");
  }
});
server.listen(0, "127.0.0.1", () =>
  console.log(
    "Open http://127.0.0.1:" +
      server.address().port +
      " in your browser. Keep this terminal open.",
  ),
);
