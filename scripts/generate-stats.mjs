import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "rebiscoooooo";
const TOKEN = process.env.GITHUB_TOKEN || "";
const OUT_DIR = path.resolve(process.cwd(), "assets");

const LANG_COLORS = {
  JavaScript: { dark: "#38BDF8", light: "#0284C7" },
  PHP: { dark: "#818CF8", light: "#4F46E5" },
  TypeScript: { dark: "#60A5FA", light: "#2563EB" },
  CSS: { dark: "#22D3EE", light: "#0891B2" },
  HTML: { dark: "#34D399", light: "#059669" },
  Blade: { dark: "#F472B6", light: "#DB2777" },
  Vue: { dark: "#4ADE80", light: "#16A34A" },
  Python: { dark: "#FBBF24", light: "#D97706" },
  Other: { dark: "#94A3B8", light: "#64748B" }
};

function headers() {
  const h = {
    "User-Agent": "rebiscoooooo-profile-stats",
    Accept: "application/vnd.github+json"
  };
  if (TOKEN) h.Authorization = `Bearer ${TOKEN}`;
  return h;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${url}`);
  }
  return res.json();
}

async function fetchYearlyContributions() {
  if (!TOKEN) return null;
  try {
    const query = `
      query($login: String!) {
        user(login: $login) {
          contributionsCollection {
            contributionCalendar {
              totalContributions
            }
          }
        }
      }
    `;
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: { login: USERNAME } })
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data?.user?.contributionsCollection?.contributionCalendar?.totalContributions ?? null;
  } catch {
    return null;
  }
}

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function formatMonthYear(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "2024";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function renderSvg(data, theme) {
  const isDark = theme === "dark";

  const stageBg = isDark
    ? `<stop offset="0%" stop-color="#070B16"/><stop offset="50%" stop-color="#0B1222"/><stop offset="100%" stop-color="#080D1A"/>`
    : `<stop offset="0%" stop-color="#F0F7FF"/><stop offset="50%" stop-color="#F5F3FF"/><stop offset="100%" stop-color="#ECFEFF"/>`;

  const stageRim = isDark
    ? `<stop offset="0%" stop-color="#38BDF8" stop-opacity="0.28"/><stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.08"/><stop offset="100%" stop-color="#818CF8" stop-opacity="0.28"/>`
    : `<stop offset="0%" stop-color="#7DD3FC" stop-opacity="0.55"/><stop offset="50%" stop-color="#CBD5E1" stop-opacity="0.50"/><stop offset="100%" stop-color="#A5B4FC" stop-opacity="0.55"/>`;

  const paneFill = isDark
    ? `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.10"/><stop offset="50%" stop-color="#E2E8F0" stop-opacity="0.04"/><stop offset="100%" stop-color="#93C5FD" stop-opacity="0.075"/>`
    : `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.86"/><stop offset="52%" stop-color="#FFFFFF" stop-opacity="0.65"/><stop offset="100%" stop-color="#F8FAFC" stop-opacity="0.78"/>`;

  const paneRim = isDark
    ? `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.46"/><stop offset="42%" stop-color="#BAE6FD" stop-opacity="0.18"/><stop offset="100%" stop-color="#818CF8" stop-opacity="0.30"/>`
    : `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.98"/><stop offset="45%" stop-color="#CBD5E1" stop-opacity="0.55"/><stop offset="100%" stop-color="#93C5FD" stop-opacity="0.52"/>`;

  const tileFill = isDark ? "#FFFFFF" : "#FFFFFF";
  const tileOp = isDark ? "0.055" : "0.72";
  const tileStroke = isDark ? "#FFFFFF" : "#CBD5E1";
  const tileStrokeOp = isDark ? "0.14" : "0.65";

  const labelMuted = isDark ? "#94A3B8" : "#64748B";
  const headingAccent = isDark ? "#7DD3FC" : "#0369A1";
  const headingAccent2 = isDark ? "#A5B4FC" : "#4338CA";
  const valueInk = isDark ? "#F8FAFC" : "#0F172A";
  const subInk = isDark ? "#CBD5E1" : "#334155";
  const trackBg = isDark ? "#1E293B" : "#E2E8F0";

  // Build segmented language progress bar (x=448, y=68, width=406, height=13)
  const barX = 448;
  const barW = 406;
  const shownPctSum = data.languages.reduce((acc, l) => acc + l.pct, 0) || 100;
  let cursor = barX;
  const barSegments = data.languages
    .map((lang, idx) => {
      const color = (LANG_COLORS[lang.name] || LANG_COLORS.Other)[theme];
      const segW =
        idx === data.languages.length - 1
          ? Math.max(2, barX + barW - cursor)
          : Math.max(4, Math.round((lang.pct / shownPctSum) * barW));
      const rect = `<rect x="${cursor}" y="68" width="${segW}" height="13" fill="${color}"/>`;
      cursor += segW;
      return rect;
    })
    .join("\n        ");

  // Build 2x2 language legend (top 4 entries)
  const legendItems = data.languages.slice(0, 4).map((lang, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const lx = 448 + col * 206;
    const ly = 112 + row * 34;
    const color = (LANG_COLORS[lang.name] || LANG_COLORS.Other)[theme];
    return `
      <g>
        <rect x="${lx}" y="${ly - 16}" width="194" height="26" rx="9" fill="${tileFill}" fill-opacity="${tileOp}" stroke="${tileStroke}" stroke-opacity="${tileStrokeOp}" stroke-width="0.9"/>
        <circle cx="${lx + 14}" cy="${ly - 3}" r="4" fill="${color}"/>
        <text x="${lx + 26}" y="${ly + 1}" class="sans" font-size="12" font-weight="600" fill="${valueInk}">${escapeXml(lang.name)}</text>
        <text x="${lx + 182}" y="${ly + 1}" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${labelMuted}">${lang.pct.toFixed(1)}%</text>
      </g>`;
  }).join("");

  const metrics = [
    { label: "PUBLIC REPOS", value: String(data.publicRepos), accent: isDark ? "#38BDF8" : "#0284C7" },
    {
      label: data.contributions !== null ? "CONTRIBUTIONS (1Y)" : "ACTIVE SINCE",
      value: data.contributions !== null ? String(data.contributions) : data.memberSince,
      accent: isDark ? "#818CF8" : "#4F46E5"
    },
    { label: "FOLLOWERS", value: String(data.followers), accent: isDark ? "#22D3EE" : "#0891B2" },
    { label: "TRACKED LANGUAGES", value: String(data.languageCount), accent: isDark ? "#34D399" : "#059669" }
  ];

  const metricTiles = metrics
    .map((m, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const tx = 44 + col * 179;
      const ty = 64 + row * 64;
      return `
      <g>
        <rect x="${tx}" y="${ty}" width="169" height="54" rx="13" fill="${tileFill}" fill-opacity="${tileOp}" stroke="${tileStroke}" stroke-opacity="${tileStrokeOp}" stroke-width="0.9"/>
        <circle cx="${tx + 15}" cy="${ty + 17}" r="2.8" fill="${m.accent}"/>
        <text x="${tx + 24}" y="${ty + 20}" class="mono" font-size="9" font-weight="600" letter-spacing="0.8" fill="${labelMuted}">${escapeXml(m.label)}</text>
        <text x="${tx + 14}" y="${ty + 43}" class="sans" font-size="20" font-weight="700" fill="${valueInk}">${escapeXml(m.value)}</text>
      </g>`;
    })
    .join("");

  const syncDate = data.syncedAt;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="226" viewBox="0 0 900 226" fill="none" role="img" aria-label="GitHub Telemetry and Language Composition for ${escapeXml(USERNAME)}">
  <title>GitHub Telemetry &amp; Language Composition — ${escapeXml(USERNAME)}</title>
  <defs>
    <clipPath id="stageClip">
      <rect x="8" y="8" width="884" height="210" rx="24"/>
    </clipPath>
    <clipPath id="barClip">
      <rect x="448" y="68" width="406" height="13" rx="6.5"/>
    </clipPath>
    <linearGradient id="stageBg" x1="0" y1="0" x2="900" y2="226" gradientUnits="userSpaceOnUse">
      ${stageBg}
    </linearGradient>
    <linearGradient id="stageRim" x1="8" y1="8" x2="892" y2="218" gradientUnits="userSpaceOnUse">
      ${stageRim}
    </linearGradient>
    <linearGradient id="paneFill" x1="0" y1="0" x2="1" y2="1">
      ${paneFill}
    </linearGradient>
    <linearGradient id="paneRim" x1="0" y1="0" x2="1" y2="1">
      ${paneRim}
    </linearGradient>
    <linearGradient id="barShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.45"/>
      <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <filter id="orbBlur" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="36"/>
    </filter>
  </defs>

  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace; }
  </style>

  <g clip-path="url(#stageClip)">
    <rect x="8" y="8" width="884" height="210" fill="url(#stageBg)"/>

    <g filter="url(#orbBlur)">
      <ellipse cx="195" cy="185" rx="165" ry="78" fill="#0EA5E9" fill-opacity="${isDark ? "0.26" : "0.24"}"/>
      <ellipse cx="690" cy="65" rx="185" ry="82" fill="#6366F1" fill-opacity="${isDark ? "0.28" : "0.22"}"/>
    </g>

    <!-- Left Pane: Profile Telemetry -->
    <rect x="26" y="24" width="386" height="178" rx="18" fill="url(#paneFill)" stroke="url(#paneRim)" stroke-width="1.1"/>
    <line x1="56" y1="25" x2="382" y2="25" stroke="#FFFFFF" stroke-opacity="${isDark ? "0.38" : "0.95"}" stroke-width="0.9"/>
    <text x="44" y="49" class="mono" font-size="10.5" font-weight="700" letter-spacing="1.25" fill="${headingAccent}">PROFILE TELEMETRY</text>
    <text x="394" y="49" text-anchor="end" class="mono" font-size="10" font-weight="500" fill="${labelMuted}">@${escapeXml(USERNAME)}</text>
    ${metricTiles}

    <!-- Right Pane: Language Composition -->
    <rect x="428" y="24" width="446" height="178" rx="18" fill="url(#paneFill)" stroke="url(#paneRim)" stroke-width="1.1"/>
    <line x1="458" y1="25" x2="844" y2="25" stroke="#FFFFFF" stroke-opacity="${isDark ? "0.38" : "0.95"}" stroke-width="0.9"/>
    <text x="448" y="49" class="mono" font-size="10.5" font-weight="700" letter-spacing="1.25" fill="${headingAccent2}">LANGUAGE COMPOSITION</text>
    <text x="854" y="49" text-anchor="end" class="mono" font-size="9.5" font-weight="600" letter-spacing="0.8" fill="${labelMuted}">AUTO-SYNCED</text>

    <!-- Liquid Glass Segmented Progress Bar -->
    <rect x="448" y="68" width="406" height="13" rx="6.5" fill="${trackBg}"/>
    <g clip-path="url(#barClip)">
      ${barSegments}
      <rect x="448" y="68" width="406" height="7" fill="url(#barShine)"/>
    </g>
    <rect x="448.5" y="68.5" width="405" height="12" rx="6" stroke="#FFFFFF" stroke-opacity="${isDark ? "0.22" : "0.75"}" stroke-width="0.8"/>

    <!-- Language Breakdown Tiles -->
    ${legendItems}

    <text x="448" y="187" class="mono" font-size="9.5" fill="${labelMuted}">Synced ${escapeXml(syncDate)} UTC · Public repository code distribution</text>
    <text x="854" y="187" text-anchor="end" class="sans" font-size="10" font-weight="500" fill="${subInk}">Laravel · React · JS</text>
  </g>

  <rect x="8.5" y="8.5" width="883" height="209" rx="23.5" stroke="url(#stageRim)" stroke-width="1"/>
</svg>
`;
}

async function main() {
  const user = await fetchJson(`https://api.github.com/users/${USERNAME}`);
  const repos = await fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner`);

  const totals = {};
  for (const repo of repos) {
    if (repo.fork) continue;
    try {
      const langs = await fetchJson(repo.languages_url);
      for (const [lang, bytes] of Object.entries(langs)) {
        totals[lang] = (totals[lang] || 0) + bytes;
      }
    } catch {
      // Ignore individual repo language errors
    }
  }

  const grandTotal = Object.values(totals).reduce((acc, v) => acc + v, 0) || 1;
  const sorted = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({ name, bytes, pct: (bytes / grandTotal) * 100 }));

  const topLanguages = sorted.slice(0, 4);

  const contributions = await fetchYearlyContributions();
  const now = new Date();
  const syncedAt = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(
    now.getUTCDate()
  ).padStart(2, "0")}`;

  const data = {
    publicRepos: user.public_repos ?? repos.length,
    followers: user.followers ?? 0,
    memberSince: formatMonthYear(user.created_at),
    contributions,
    languageCount: sorted.length,
    languages: topLanguages.length
      ? topLanguages
      : [{ name: "JavaScript", pct: 70 }, { name: "PHP", pct: 30 }],
    syncedAt
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "stats-dark.svg"), renderSvg(data, "dark"), "utf8");
  fs.writeFileSync(path.join(OUT_DIR, "stats-light.svg"), renderSvg(data, "light"), "utf8");
  console.log("Updated assets/stats-dark.svg and assets/stats-light.svg", {
    publicRepos: data.publicRepos,
    followers: data.followers,
    languages: data.languages.map((l) => `${l.name} ${l.pct.toFixed(1)}%`)
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
