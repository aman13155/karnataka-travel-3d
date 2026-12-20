/* Tiny local web server for the static site: `npm start`, then open http://localhost:5000 */
const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib");
const ROOT = path.join(__dirname, "public"), PORT = process.env.PORT || 5000;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".ico": "image/x-icon", ".txt": "text/plain" };
http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400); return res.end("Bad request"); }
  if (p.endsWith("/")) p += "index.html"; else if (!path.extname(p)) p += ".html";
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found"); }
    const ext = path.extname(file), type = TYPES[ext] || "application/octet-stream", text = /^(text|application\/(javascript|json))|svg/.test(type);
    const h = { "Content-Type": type, "Cache-Control": ext === ".html" ? "no-cache" : /image/.test(type) ? "public, max-age=2592000" : "public, max-age=300", "X-Content-Type-Options": "nosniff" };
    if (text && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) { data = zlib.gzipSync(data); h["Content-Encoding"] = "gzip"; h["Vary"] = "Accept-Encoding"; }
    res.writeHead(200, h); res.end(data);
  });
}).listen(PORT, () => console.log("Karnataka Tourism running at http://localhost:" + PORT));
