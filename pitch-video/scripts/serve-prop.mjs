import { readFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const propDir = path.resolve(__dirname, "../prop-messenger");
const port = Number(process.env.PORT) || 4173;

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === "IPv4" && !entry.internal) {
        ips.push(entry.address);
      }
    }
  }
  return ips;
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", `http://localhost:${port}`);

  if (reqUrl.pathname === "/manifest.json") {
    try {
      const manifest = await readFile(path.join(propDir, "manifest.json"), "utf8");
      res.writeHead(200, {
        "Content-Type": "application/manifest+json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(manifest);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
    return;
  }

  if (reqUrl.pathname === "/" || reqUrl.pathname === "/index.html") {
    try {
      const html = await readFile(path.join(propDir, "index.html"), "utf8");
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(html);
    } catch {
      res.writeHead(500);
      res.end("Failed to load prop");
    }
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(port, "0.0.0.0", () => {
  const lanIps = getLanAddresses();
  const primaryLan = lanIps[0] || "<your-mac-ip>";

  console.log("\nFides Beat 1 Messenger Filming Prop is live:");
  console.log(`  Local:        http://localhost:${port}`);
  lanIps.forEach((ip) => {
    console.log(`  Phone Wi-Fi:  http://${ip}:${port}`);
  });
  if (lanIps.length === 0) {
    console.log(`  Phone Wi-Fi:  http://${primaryLan}:${port}`);
  }
  console.log("\nQuick Take URLs:");
  console.log(`  Take 1 (Type & Wait):    http://${primaryLan}:${port}/?take=1`);
  console.log(`  Take 2 (Ghosted):        http://${primaryLan}:${port}/?take=2`);
  console.log(`  Take 3 (Double-Booked):  http://${primaryLan}:${port}/?take=3`);
  console.log("\nOn-Set Controls:");
  console.log("  • Tap any keys: Magic Typing types the scripted message without typos.");
  console.log("  • Tap top-right 'i': Silently triggers next beat (Missed Call -> Reply 1 -> Reply 2).");
  console.log("  • Double-tap avatar (or hold title): Opens hidden Director Controls.");
  console.log("  • Safari/Chrome 'Add to Home Screen' hides the URL bar for clean camera shots.\n");
});
