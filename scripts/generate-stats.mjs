#!/usr/bin/env node
/**
 * Zero-dependency GitHub Profile Stats SVG Generator for GXSZone.
 * Fetches real GraphQL metrics using GITHUB_TOKEN and renders
 * dark/light × en/zh-CN SVGs matching the profile hero aesthetic.
 */

import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "GXSZone";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const OUT_DIR = process.env.OUT_DIR || path.resolve(process.cwd(), "dist");

if (!TOKEN) {
  console.error("Missing GITHUB_TOKEN or GH_TOKEN environment variable.");
  process.exit(1);
}

const FEATURED_REPOS = [
  "Rux",
  "ClipboardX",
  "AGY-Proxy",
  "AcctHub",
];

const EXCLUDED_REPOS = new Set([
  USERNAME.toLowerCase(),
  "amz-ad-pilot",
]);

const QUERY = `
query($login: String!) {
  user(login: $login) {
    createdAt
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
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
    repositories(first: 100, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false, orderBy: {field: PUSHED_AT, direction: DESC}) {
      totalCount
      nodes {
        name
        stargazerCount
        forkCount
        primaryLanguage { name color }
        defaultBranchRef {
          target {
            ... on Commit {
              history { totalCount }
            }
          }
        }
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
  }
}
`;

async function fetchStats() {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": `${USERNAME}-profile-stats`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login: USERNAME } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${await res.text()}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GraphQL error: ${JSON.stringify(json.errors)}`);
  }

  return json.data.user;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

function formatNumber(n) {
  return new Intl.NumberFormat("en-US").format(n);
}

function aggregate(user) {
  const originalRepos = (user.repositories?.nodes || []).filter(
    (r) => !EXCLUDED_REPOS.has(r.name.toLowerCase())
  );

  let totalStars = 0;
  let totalForks = 0;
  let totalRepoCommits = 0;
  let totalBytes = 0;
  const langMap = new Map();

  const repoSizes = [];

  for (const repo of originalRepos) {
    totalStars += repo.stargazerCount || 0;
    totalForks += repo.forkCount || 0;
    totalRepoCommits += repo.defaultBranchRef?.target?.history?.totalCount || 0;

    let repoBytes = 0;
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name || "Other";
      const color = edge.node?.color || "#8B949E";
      const size = edge.size || 0;
      repoBytes += size;
      totalBytes += size;
      const prev = langMap.get(name) || { name, color, size: 0 };
      prev.size += size;
      langMap.set(name, prev);
    }

    repoSizes.push({
      name: repo.name,
      bytes: repoBytes,
      lang: repo.primaryLanguage?.name || "",
      color: repo.primaryLanguage?.color || "#3B82F6",
    });
  }

  const sortedLangs = [...langMap.values()].sort((a, b) => b.size - a.size);
  const topLangs = sortedLangs.slice(0, 5);
  const otherBytes = sortedLangs.slice(5).reduce((s, x) => s + x.size, 0);
  if (otherBytes > 0) {
    topLangs.push({ name: "Other", color: "#6E7681", size: otherBytes });
  }

  const langs = topLangs.map((l) => ({
    ...l,
    pct: totalBytes > 0 ? (l.size / totalBytes) * 100 : 0,
  }));

  const calendar = user.contributionsCollection?.contributionCalendar;
  const totalContributions = calendar?.totalContributions || 0;
  const recentWeeks = (calendar?.weeks || []).slice(-16).map((w) =>
    (w.contributionDays || []).reduce((s, d) => s + (d.contributionCount || 0), 0)
  );

  const createdYear = new Date(user.createdAt).getUTCFullYear();
  const currentYear = new Date().getUTCFullYear();
  const activeYears = Math.max(1, currentYear - createdYear);

  const featuredSizes = FEATURED_REPOS.map((name) => {
    const found = repoSizes.find((r) => r.name.toLowerCase() === name.toLowerCase());
    return found || { name, bytes: 0, lang: "", color: "#3B82F6" };
  }).filter((r) => r.bytes > 0);

  return {
    originalRepoCount: originalRepos.length,
    totalStars,
    totalForks,
    totalRepoCommits,
    totalBytes,
    totalContributions,
    recentWeeks,
    langs,
    featuredSizes,
    activeYears,
    createdYear,
    updatedDate: new Date().toISOString().slice(0, 10),
  };
}

const THEMES = {
  dark: {
    cardBg: "#0D1117",
    cardSurface: "#161B22",
    border: "#30363D",
    divider: "#21262D",
    title: "#F0F6FC",
    text: "#E6EDF3",
    muted: "#8B949E",
    subtle: "#6E7681",
    track: "#21262D",
    accent: "#3B82F6",
    accentSoft: "#1F6FEB",
    barEmpty: "#21262D",
    barActive: "#38BDF8",
    barPeak: "#22C55E",
  },
  light: {
    cardBg: "#FFFFFF",
    cardSurface: "#F6F8FA",
    border: "#D0D7DE",
    divider: "#EAEEF2",
    title: "#0F172A",
    text: "#1F2328",
    muted: "#57606A",
    subtle: "#656D76",
    track: "#EAEEF2",
    accent: "#2563EB",
    accentSoft: "#0284C7",
    barEmpty: "#EAEEF2",
    barActive: "#0284C7",
    barPeak: "#16A34A",
  },
};

const LABELS = {
  en: {
    leftTitle: "ENGINEERING SNAPSHOT",
    rightTitle: "ORIGINAL CODEBASE LANGUAGES",
    rightSub: "Forks excluded",
    originalRepos: "Original Repos",
    codebase: "Original Code",
    commits: "Repo Commits",
    contributions: "Yearly Activity",
    sincePrefix: "Since",
    weeklyPulse: "16-Week Contribution Pulse",
    featuredScale: "Featured Repositories Footprint",
    updated: "Updated",
    other: "Other",
  },
  zh: {
    leftTitle: "工程数据概览",
    rightTitle: "原创代码库语言分布",
    rightSub: "已排除 Fork",
    originalRepos: "原创仓库",
    codebase: "原创代码量",
    commits: "仓库提交",
    contributions: "近一年贡献",
    sincePrefix: "始于",
    weeklyPulse: "近 16 周活跃趋势",
    featuredScale: "核心代表作代码规模分布",
    updated: "更新于",
    other: "其他",
  },
};

function renderSvg(data, themeName, langCode) {
  const t = THEMES[themeName];
  const l = LABELS[langCode];
  const fontSans =
    langCode === "zh"
      ? "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"
      : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
  const fontMono =
    "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace";

  const hasContrib = data.totalContributions > 0;
  const thirdMetricLabel = hasContrib ? l.contributions : l.commits;
  const thirdMetricVal = hasContrib
    ? formatNumber(data.totalContributions)
    : formatNumber(data.totalRepoCommits);

  // Left card lower visualization
  let leftLowerSvg = "";
  if (hasContrib) {
    const maxWeek = Math.max(1, ...data.recentWeeks);
    const barW = 18;
    const gap = 6.5;
    const startX = 24;
    const baseY = 192;
    const maxH = 52;

    const bars = data.recentWeeks
      .map((val, idx) => {
        const h = val === 0 ? 4 : Math.max(6, Math.round((val / maxWeek) * maxH));
        const x = +(startX + idx * (barW + gap)).toFixed(1);
        const y = baseY - h;
        const fill =
          val === 0
            ? t.barEmpty
            : val >= maxWeek * 0.75
            ? t.barPeak
            : t.barActive;
        return `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="3" fill="${fill}"/>`;
      })
      .join("\n      ");

    leftLowerSvg = `
      <text x="24" y="122" fill="${t.muted}" font-size="11" font-weight="600">${escapeXml(l.weeklyPulse)}</text>
      ${bars}
    `;
  } else {
    const topFeatured = data.featuredSizes.slice(0, 4);
    const maxBytes = Math.max(1, ...topFeatured.map((r) => r.bytes));
    const rows = topFeatured
      .map((repo, idx) => {
        const y = 136 + idx * 19;
        const trackX = 120;
        const trackW = 234;
        const fillW = Math.max(8, Math.round((repo.bytes / maxBytes) * trackW));
        return `
      <text x="24" y="${y}" fill="${t.text}" font-family="${fontMono}" font-size="11" font-weight="600">${escapeXml(repo.name)}</text>
      <rect x="${trackX}" y="${y - 8}" width="${trackW}" height="8" rx="4" fill="${t.track}"/>
      <rect x="${trackX}" y="${y - 8}" width="${fillW}" height="8" rx="4" fill="${escapeXml(repo.color)}"/>
      <text x="418" y="${y}" text-anchor="end" fill="${t.muted}" font-family="${fontMono}" font-size="10.5">${escapeXml(formatBytes(repo.bytes))}</text>`;
      })
      .join("");

    leftLowerSvg = `
      <text x="24" y="116" fill="${t.muted}" font-size="11" font-weight="600">${escapeXml(l.featuredScale)}</text>
      ${rows}
    `;
  }

  // Right card segmented language bar
  const barX = 24;
  const barY = 56;
  const barW = 394;
  const barH = 10;
  let offset = 0;
  const segments = data.langs
    .map((item, idx) => {
      const segW =
        idx === data.langs.length - 1
          ? Math.max(0, barW - offset)
          : Math.max(3, (item.pct / 100) * barW);
      const x = +(barX + offset).toFixed(2);
      const w = +Math.min(segW, barW - offset).toFixed(2);
      offset += w;
      return `<rect x="${x}" y="${barY}" width="${w}" height="${barH}" fill="${escapeXml(item.color)}"/>`;
    })
    .join("\n      ");

  const legendItems = data.langs
    .map((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col === 0 ? 24 : 230;
      const y = 94 + row * 28;
      const displayName = item.name === "Other" ? l.other : item.name;
      return `
      <circle cx="${x + 5}" cy="${y - 4}" r="4.5" fill="${escapeXml(item.color)}"/>
      <text x="${x + 17}" y="${y}" fill="${t.text}" font-size="12" font-weight="600">${escapeXml(displayName)}</text>
      <text x="${x + 188}" y="${y}" text-anchor="end" fill="${t.muted}" font-family="${fontMono}" font-size="11.5">${item.pct.toFixed(1)}%</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="216" viewBox="0 0 900 216" fill="none" role="img" aria-label="${USERNAME} Engineering Metrics">
  <defs>
    <clipPath id="langBarClip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="5"/>
    </clipPath>
  </defs>

  <g font-family="${fontSans}">
    <!-- Left Card -->
    <g transform="translate(0, 0)">
      <rect x="0.5" y="0.5" width="441" height="215" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
      <text x="24" y="31" fill="${t.muted}" font-size="11" font-weight="700" letter-spacing="0.9">${escapeXml(l.leftTitle)}</text>
      <text x="418" y="31" text-anchor="end" fill="${t.subtle}" font-family="${fontMono}" font-size="10.5">${escapeXml(l.sincePrefix)} ${data.createdYear}</text>
      <line x1="24" y1="42" x2="418" y2="42" stroke="${t.divider}"/>

      <!-- 3 KPI Boxes -->
      <rect x="24" y="52" width="124" height="44" rx="8" fill="${t.cardSurface}" stroke="${t.divider}"/>
      <text x="34" y="70" fill="${t.title}" font-family="${fontMono}" font-size="15.5" font-weight="700">${data.originalRepoCount}</text>
      <text x="34" y="87" fill="${t.muted}" font-size="10.5">${escapeXml(l.originalRepos)}</text>

      <rect x="159" y="52" width="124" height="44" rx="8" fill="${t.cardSurface}" stroke="${t.divider}"/>
      <text x="169" y="70" fill="${t.title}" font-family="${fontMono}" font-size="15.5" font-weight="700">${escapeXml(formatBytes(data.totalBytes))}</text>
      <text x="169" y="87" fill="${t.muted}" font-size="10.5">${escapeXml(l.codebase)}</text>

      <rect x="294" y="52" width="124" height="44" rx="8" fill="${t.cardSurface}" stroke="${t.divider}"/>
      <text x="304" y="70" fill="${t.title}" font-family="${fontMono}" font-size="15.5" font-weight="700">${escapeXml(thirdMetricVal)}</text>
      <text x="304" y="87" fill="${t.muted}" font-size="10.5">${escapeXml(thirdMetricLabel)}</text>

      ${leftLowerSvg}
    </g>

    <!-- Right Card -->
    <g transform="translate(458, 0)">
      <rect x="0.5" y="0.5" width="441" height="215" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
      <text x="24" y="31" fill="${t.muted}" font-size="11" font-weight="700" letter-spacing="0.9">${escapeXml(l.rightTitle)}</text>
      <text x="418" y="31" text-anchor="end" fill="${t.subtle}" font-family="${fontMono}" font-size="10.5">${escapeXml(l.rightSub)}</text>
      <line x1="24" y1="42" x2="418" y2="42" stroke="${t.divider}"/>

      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="5" fill="${t.track}"/>
      <g clip-path="url(#langBarClip)">
      ${segments}
      </g>

      ${legendItems}

      <line x1="24" y1="180" x2="418" y2="180" stroke="${t.divider}"/>
      <text x="24" y="199" fill="${t.subtle}" font-family="${fontMono}" font-size="10">★ ${data.totalStars} stars · ⑂ ${data.totalForks} forks</text>
      <text x="418" y="199" text-anchor="end" fill="${t.subtle}" font-family="${fontMono}" font-size="10">${escapeXml(l.updated)} ${data.updatedDate} UTC</text>
    </g>
  </g>
</svg>
`;
}

async function main() {
  const user = await fetchStats();
  const data = aggregate(user);

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const outputs = [
    ["stats-dark.svg", "dark", "en"],
    ["stats-light.svg", "light", "en"],
    ["stats-zh-dark.svg", "dark", "zh"],
    ["stats-zh-light.svg", "light", "zh"],
  ];

  for (const [filename, theme, lang] of outputs) {
    const svg = renderSvg(data, theme, lang);
    fs.writeFileSync(path.join(OUT_DIR, filename), svg, "utf8");
    console.log(`Generated ${filename}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
