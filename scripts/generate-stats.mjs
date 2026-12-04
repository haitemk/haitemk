import fs from "node:fs";
import path from "node:path";

const USERNAME = "haitemk";
const TOKEN = process.env.GH_STATS_TOKEN;

if (!TOKEN) {
  console.error("Missing GH_STATS_TOKEN environment variable.");
  process.exit(1);
}

const query = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              contributionCount
              date
            }
          }
        }
      }
    }
  }
`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${TOKEN}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ query, variables: { login: USERNAME } }),
});

const json = await res.json();
if (json.errors) {
  console.error("GraphQL Error:", json.errors);
  process.exit(1);
}

const calendar = json.data.user.contributionsCollection.contributionCalendar;
const total = calendar.totalContributions;
const weeks = calendar.weeks.slice(-52);

const allDays = weeks.flatMap((w) => w.contributionDays);
const activeDays = allDays.filter((d) => d.contributionCount > 0).length;
const peakDay = Math.max(...allDays.map((d) => d.contributionCount), 0);

function getColor(count) {
  if (count === 0) return "#161B22";
  if (count <= 3) return "#0E4429";
  if (count <= 8) return "#006D32";
  if (count <= 15) return "#26A641";
  return "#39D353";
}

const cellSize = 11;
const gap = 3.5;
const startX = 36;
const startY = 82;

let cellsSvg = "";
weeks.forEach((week, wIdx) => {
  week.contributionDays.forEach((day, dIdx) => {
    const x = (startX + wIdx * (cellSize + gap)).toFixed(1);
    const y = (startY + dIdx * (cellSize + gap)).toFixed(1);
    cellsSvg += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.5" fill="${getColor(day.contributionCount)}" />\n`;
  });
});

const updatedAt = new Date().toISOString().split("T")[0];

const svg = `<svg width="840" height="218" viewBox="0 0 840 218" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="0.5" y="0.5" width="839" height="217" rx="12" fill="#0D1117" stroke="#21262D" />
  <text x="36" y="40" fill="#F0F6FC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="16" font-weight="600">
    ${total.toLocaleString()} contributions
  </text>
  <text x="36" y="60" fill="#8B949E" font-family="ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace" font-size="11.5">
    Past 12 months · Public &amp; private repositories
  </text>
  <text x="804" y="40" text-anchor="end" fill="#C9D1D9" font-family="ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace" font-size="12">
    ${activeDays} active days  ·  ${peakDay} peak/day
  </text>
  <text x="804" y="60" text-anchor="end" fill="#6E7681" font-family="ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace" font-size="11">
    Updated ${updatedAt}
  </text>
  ${cellsSvg}
</svg>`;

const outDir = path.resolve("assets");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "activity.svg"), svg, "utf8");
console.log(`Generated assets/activity.svg (${total} contributions).`);
