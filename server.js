const http = require("http");
const TOKEN = process.env.PATH_TOKEN;
const TARGET = process.env.TARGET_URL;
const SECRET = process.env.FORWARD_SECRET;
const MAX = 10 * 1024;

const send = (res, code, body) => { res.writeHead(code, { "Content-Type": "text/plain" }); res.end(body); };

http.createServer((req, res) => {
  const path = (req.url || "").split("?")[0];
  if (req.method === "GET" && path === "/healthz") return send(res, 200, "ok");
  if (req.method !== "POST" || !TOKEN || path !== "/tv/" + TOKEN) return send(res, 404, "not found");
  let size = 0; const chunks = []; let aborted = false;
  req.on("data", (c) => {
    size += c.length;
    if (size > MAX) { aborted = true; send(res, 413, "too large"); req.destroy(); return; }
    chunks.push(c);
  });
  req.on("end", async () => {
    if (aborted) return;
    const raw = Buffer.concat(chunks).toString("utf8").trim();
    let alert = raw;
    try { alert = JSON.parse(raw); } catch (e) {}
    const payload = JSON.stringify({ source: "tradingview", received_at: new Date().toISOString(), alert });
    send(res, 200, "ok");
    try {
      const r = await fetch(TARGET, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + SECRET }, body: payload });
      console.log("forwarded status=" + r.status);
    } catch (e) { console.log("forward error: " + e.message); }
  });
}).listen(process.env.PORT || 10000, () => console.log("listening"));
