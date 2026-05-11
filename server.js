const http = require("http");
const fs = require("fs");
const path = require("path");

// ── Gemini AI ─────────────────────────────────────────────────
const { GoogleGenerativeAI } = require("@google/generative-ai");
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
// ─────────────────────────────────────────────────────────────

const PORT = 3000;
const SCORES_PATH = path.join(__dirname, "top5_candidates", "scores.json");
const NOTES_PATH = path.join(__dirname, "top5_candidates", "notes.json");

function getMime(ext) {
  const map = {
    ".html": "text/html",
    ".js": "application/javascript",
    ".json": "application/json",
    ".pdf": "application/pdf",
    ".css": "text/css"
  };
  return map[ext] || "application/octet-stream";
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  // ── Gemini AI Chat ────────────────────────────────────────────
  if (req.method === "POST" && url.pathname === "/api/chat") {
    let body = "";
    req.on("data", d => body += d);
    req.on("end", async () => {
      try {
        const { message } = JSON.parse(body);
        const result = await model.generateContent(message);
        const reply = result.response.text();
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ reply }));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }
  // ─────────────────────────────────────────────────────────────

  // GET top5
  if (req.method === "GET" && url.pathname === "/api/top5") {
    fs.readFile(SCORES_PATH, "utf8", (err, data) => {
      if (err) { res.writeHead(500); res.end(JSON.stringify({ error: err.message })); return; }
      const top5 = JSON.parse(data).sort((a, b) => b.score - a.score).slice(0, 5);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(top5));
    });
    return;
  }

  // GET notes
  if (req.method === "GET" && url.pathname === "/api/notes") {
    fs.readFile(NOTES_PATH, "utf8", (err, data) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(err ? "{}" : data);
    });
    return;
  }

  // POST notes
  if (req.method === "POST" && url.pathname === "/api/notes") {
    let body = "";
    req.on("data", d => body += d);
    req.on("end", () => {
      fs.writeFile(NOTES_PATH, body, (err) => {
        res.writeHead(err ? 500 : 200, { "Content-Type": "application/json" });
        res.end(err ? JSON.stringify({ error: err.message }) : JSON.stringify({ ok: true }));
      });
    });
    return;
  }

  // Serve CV files
  if (req.method === "GET" && url.pathname.startsWith("/cv/")) {
    const fileName = decodeURIComponent(url.pathname.replace("/cv/", ""));
    const filePath = path.join(__dirname, "top5_candidates", fileName);
    fs.readFile(filePath, (err, content) => {
      if (err) { res.writeHead(404); res.end("CV tapilmadi"); return; }
      const ext = path.extname(fileName).toLowerCase();
      res.writeHead(200, { "Content-Type": getMime(ext), "Content-Disposition": "inline" });
      res.end(content);
    });
    return;
  }

  // Static files
  const filePath = path.join(__dirname, url.pathname === "/" ? "index.html" : url.pathname);
  fs.readFile(filePath, (err, content) => {
    if (err) { res.writeHead(404); res.end("404"); return; }
    res.writeHead(200, { "Content-Type": getMime(path.extname(filePath)) });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`Sunucu → http://localhost:${PORT}`);

  process.on("uncaughtException", (err) => {
    console.error("❌ Xəta:", err.message);
  });
});