import express from "express";
import cors from "cors";
import * as cheerio from "cheerio";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());

// Phục vụ file tĩnh (index.html) ngay tại http://localhost:3000
app.use(express.static(__dirname));

const VI_NAMES = {
  "Golden Barrel Cactus": "Xương Rồng Thùng Vàng",
  "Cholla Cactus": "Xương Rồng Cholla",
  "Watermelon": "Dưa Hấu",
  "Saguaro Cactus": "Xương Rồng Saguaro",
  "Paddle Cactus": "Xương Rồng Lê Gai",
  "Marigold": "Cúc Vạn Thọ",
  "Cherry": "Anh Đào",
  "Coconut": "Dừa",
  "Mango": "Xoài",
  "Normal Sprinkler": "Vòi Phun Thường",
  "Advanced Sprinkler": "Vòi Phun Cao Cấp",
  "Premium Sprinkler": "Vòi Phun Đặc Biệt"
};

function parseSection($, tokens, startIdx, endIdx, imgMap) {
  const section = tokens.slice(startIdx, endIdx);
  const items = [];

  for (let i = 0; i < section.length; i++) {
    const item = section[i];
    if (/^(IN|GAME|NOW|IN GAME|IN GAME NOW|NOT IN|NOT IN GAME|🛠|🌱)$/i.test(item)) continue;
    if (/^\d+\s*(min|hr|sec|phút|giờ)/i.test(item)) continue;
    if (/^(Next cycle|Waiting for|stock|\d{2}:\d{2}|5 min|30 min|5 phút|30 phút)/i.test(item)) continue;

    const nextSlice = section.slice(i + 1, i + 5).join(" ");
    if (nextSlice.includes("IN GAME NOW") || nextSlice.includes("NOT IN GAME")) {
      const inStock = nextSlice.includes("IN GAME NOW");
      const agoToken = section.slice(i + 1, i + 5).find(t => /\d+\s*(min|hr|sec|phút|giờ)\s*(ago|trước)?/i.test(t)) || "";

      let imageUrl = imgMap[item.toLowerCase()] || "";
      if (!imageUrl) {
        const matchedKey = Object.keys(imgMap).find(k => k.includes(item.toLowerCase()) || item.toLowerCase().includes(k));
        if (matchedKey) imageUrl = imgMap[matchedKey];
      }

      if (!imageUrl) {
        const textEl = $("span, p, div, h3").filter((_, el) => $(el).text().trim() === item).first();
        const nearImg = textEl.closest("div").parent().find("img").first();
        let src = nearImg.attr("src") || nearImg.attr("data-src") || "";
        if (src && src.startsWith("/")) src = "https://ggtradegame.com" + src;
        if (src && !src.startsWith("data:")) imageUrl = src;
      }

      items.push({
        name: VI_NAMES[item] ? `${VI_NAMES[item]}` : item,
        rawName: item,
        ago: agoToken,
        image: imageUrl,
        inStock,
        status: inStock ? "IN GAME NOW" : "NOT IN GAME"
      });
    }
  }
  return items;
}

app.get("/api/seeds", async (req, res) => {
  try {
    const response = await fetch("https://ggtradegame.com/game/play-together/stock", {
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    const html = await response.text();
    const $ = cheerio.load(html);

    const serverDateHeader = response.headers.get("date");
    const serverTime = serverDateHeader ? new Date(serverDateHeader).getTime() : Date.now();

    const imgMap = {};
    $("img").each((_, el) => {
      const alt = ($(el).attr("alt") || "").trim();
      let src = $(el).attr("src") || $(el).attr("data-src") || "";
      if (src && src.startsWith("/")) src = "https://ggtradegame.com" + src;
      if (alt && src && !src.startsWith("data:")) {
        imgMap[alt.toLowerCase()] = src;
      }
    });

    const tokens = [];
    $("span, p, div, h2, h3").each((_, el) => {
      if ($(el).children().length === 0) {
        const txt = $(el).text().trim();
        if (txt) tokens.push(txt);
      }
    });

    const latestNote = tokens.find(t => t.includes("Latest in-game announcement")) || "";
    const seedStart = tokens.findIndex(t => t === "Seed");
    const toolStart = tokens.findIndex((t, i) => i > seedStart && t === "Tool");
    const weatherStart = tokens.findIndex((t, i) => i > toolStart && t === "Weather");

    const seeds = seedStart !== -1
      ? parseSection($, tokens, seedStart + 1, toolStart !== -1 ? toolStart : seedStart + 45, imgMap)
      : [];

    const tools = toolStart !== -1
      ? parseSection($, tokens, toolStart + 1, weatherStart !== -1 ? weatherStart : toolStart + 35, imgMap)
      : [];

    res.json({
      ok: true,
      serverTime,
      latestNote,
      seeds,
      tools
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.listen(3000, () => console.log("Web & API đang chạy tại: http://localhost:3000"));