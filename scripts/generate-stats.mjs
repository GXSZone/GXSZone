#!/usr/bin/env node
/**
 * Zero-dependency GitHub Bento Profile SVG Generator for GXSZone.
 * Fetches real GraphQL metrics via GITHUB_TOKEN and renders:
 *  - 4x live telemetry cards (stats-{dark,light,zh-dark,zh-light}.svg)
 *  - 16x clickable 2x2 Bento project cards (card-{slug}-{dark,light,zh-dark,zh-light}.svg)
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

const EXCLUDED_REPOS = new Set([
  USERNAME.toLowerCase(),
  "amz-ad-pilot",
]);

const PROJECT_SPECS = [
  {
    repo: "Rux",
    slug: "rux",
    accentDark: "#F59E0B",
    accentLight: "#D97706",
    iconPath:
      '<path d="M9 11L6 15L9 19M21 11L24 15L21 19M16.5 9.5L13.5 20.5" stroke="ACCENT" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    en: {
      category: "COMPILER",
      line1: "Zero-dependency native Rust compiler built on MIT",
      line2: "Axiomatic Design — PE32+, ELF64, Mach-O & W^X JIT.",
      tags: ["Zero-Dep", "Zero-CRT", "W^X JIT"],
    },
    zh: {
      category: "系统编译器",
      line1: "基于 MIT 公理化设计从零实现的零依赖 Rust 编译器，",
      line2: "无需 LLVM 直出多平台零 CRT 可执行文件与内存 JIT。",
      tags: ["零依赖", "PE/ELF/Mach-O", "W^X JIT"],
    },
  },
  {
    repo: "ClipboardX",
    slug: "clipboardx",
    accentDark: "#A78BFA",
    accentLight: "#7C3AED",
    iconPath:
      '<rect x="9" y="8" width="12" height="14" rx="2.5" stroke="ACCENT" stroke-width="1.8"/><path d="M12.5 8V6.8C12.5 6.36 12.86 6 13.3 6H16.7C17.14 6 17.5 6.36 17.5 6.8V8M12 13.5H18M12 17H16" stroke="ACCENT" stroke-width="1.7" stroke-linecap="round"/>',
    en: {
      category: "DESKTOP",
      line1: "100% offline encrypted clipboard manager & account vault",
      line2: "in Rust + GPUI with floating capsule & native OCR.",
      tags: ["Rust + GPUI", "SQLCipher", "Offline OCR"],
    },
    zh: {
      category: "原生桌面",
      line1: "Rust + GPUI 打造的 100% 离线加密剪贴板与凭据库，",
      line2: "支持悬浮胶囊、悬停预览、原生离线 OCR 与零遥测。",
      tags: ["Rust + GPUI", "SQLCipher", "离线 OCR"],
    },
  },
  {
    repo: "AGY-Proxy",
    slug: "agy-proxy",
    accentDark: "#38BDF8",
    accentLight: "#0284C7",
    iconPath:
      '<circle cx="9.5" cy="15" r="2.2" stroke="ACCENT" stroke-width="1.8"/><circle cx="20.5" cy="10" r="2.2" stroke="ACCENT" stroke-width="1.8"/><circle cx="20.5" cy="20" r="2.2" stroke="ACCENT" stroke-width="1.8"/><path d="M11.7 14.1L18.3 11M11.7 15.9L18.3 19" stroke="ACCENT" stroke-width="1.8" stroke-linecap="round"/>',
    en: {
      category: "NETWORK",
      line1: "Pure Go (CGO_ENABLED=0) non-TUN process-scoped proxy,",
      line2: "multi-account sandbox & native GPU desktop control UI.",
      tags: ["Pure Go", "Non-TUN", "GPU Native UI"],
    },
    zh: {
      category: "网络与隔离",
      line1: "纯 Go 零 CGO 免 TUN 进程级定向代理与多开沙盒，",
      line2: "内嵌跨平台原生 GPU 自绘桌面界面与免改盘汉化。",
      tags: ["纯 Go 零 CGO", "免 TUN 代理", "GPU 自绘 UI"],
    },
  },
  {
    repo: "AcctHub",
    slug: "accthub",
    accentDark: "#FB923C",
    accentLight: "#EA580C",
    iconPath:
      '<path d="M15 7L22 11V19L15 23L8 19V11L15 7Z" stroke="ACCENT" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 11L15 15L22 11M15 15V23" stroke="ACCENT" stroke-width="1.7" stroke-linejoin="round"/>',
    en: {
      category: "EDGE FULL-STACK",
      line1: "Edge-native digital goods & multi-tier fulfillment system",
      line2: "on Cloudflare Workers + D1 with financial-grade ledger.",
      tags: ["Workers + D1", "Hono + React", "Ledger"],
    },
    zh: {
      category: "边缘全栈",
      line1: "基于 Cloudflare Workers + D1 的数字商品交易与自动发卡，",
      line2: "覆盖金融级账本对账、白牌分站分发与多渠道支付聚合。",
      tags: ["Workers + D1", "Hono + React", "资金账本"],
    },
  },
];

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
        latestRelease { tagName }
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
      "User-Agent": `${USERNAME}-bento-profile`,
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
  const repoIndex = new Map();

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

    repoIndex.set(repo.name.toLowerCase(), {
      name: repo.name,
      bytes: repoBytes,
      stars: repo.stargazerCount || 0,
      forks: repo.forkCount || 0,
      lang: repo.primaryLanguage?.name || "",
      color: repo.primaryLanguage?.color || "#3B82F6",
      release: repo.latestRelease?.tagName || "",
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
  const featuredSizes = PROJECT_SPECS.map((spec) => {
    const found = repoIndex.get(spec.repo.toLowerCase());
    return found || { name: spec.repo, bytes: 0, stars: 0, lang: "", color: "#3B82F6", release: "" };
  });

  return {
    originalRepoCount: originalRepos.length,
    totalStars,
    totalForks,
    totalRepoCommits,
    totalBytes,
    totalContributions,
    recentWeeks,
    langs,
    repoIndex,
    featuredSizes,
    createdYear,
    updatedDate: new Date().toISOString().slice(0, 10),
  };
}

const THEMES = {
  dark: {
    cardBg: "#0D1117",
    cardGradStart: "#0E131D",
    cardGradEnd: "#0B0F17",
    cardSurface: "#161B22",
    iconBg: "#131926",
    pillBg: "#151C28",
    pillBorder: "#263042",
    border: "#262E3D",
    divider: "#1E2634",
    title: "#F8FAFC",
    text: "#C9D1D9",
    muted: "#8B949E",
    subtle: "#6E7681",
    track: "#1C2331",
    barEmpty: "#1C2331",
    barActive: "#38BDF8",
    barPeak: "#22C55E",
    glowOpacity: "0.16",
  },
  light: {
    cardBg: "#FFFFFF",
    cardGradStart: "#FFFFFF",
    cardGradEnd: "#F8FAFC",
    cardSurface: "#F6F8FA",
    iconBg: "#F1F5F9",
    pillBg: "#F4F7FA",
    pillBorder: "#DCE3EC",
    border: "#D0D7DE",
    divider: "#E7EDF3",
    title: "#0F172A",
    text: "#334155",
    muted: "#57606A",
    subtle: "#64748B",
    track: "#E8EEF5",
    barEmpty: "#E8EEF5",
    barActive: "#0284C7",
    barPeak: "#16A34A",
    glowOpacity: "0.09",
  },
};

const LABELS = {
  en: {
    leftTitle: "ENGINEERING TELEMETRY",
    rightTitle: "ORIGINAL CODEBASE LANGUAGES",
    rightSub: "Forks excluded",
    originalRepos: "Original Repos",
    codebase: "Original Code",
    commits: "Repo Commits",
    contributions: "Yearly Activity",
    sincePrefix: "Since",
    weeklyPulse: "16-Week Contribution Pulse",
    featuredScale: "Flagship Codebase Footprint",
    updated: "Updated",
    other: "Other",
  },
  zh: {
    leftTitle: "实时工程遥测",
    rightTitle: "原创代码库语言分布",
    rightSub: "仅统计本人原创",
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

function renderProjectCard(spec, repoMeta, themeName, langCode) {
  const t = THEMES[themeName];
  const copy = spec[langCode];
  const accent = themeName === "dark" ? spec.accentDark : spec.accentLight;
  const fontSans =
    langCode === "zh"
      ? "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"
      : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
  const fontMono =
    "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace";

  const langText = repoMeta.lang || "";
  const rightMeta = repoMeta.release
    ? `${langText} · ${repoMeta.release}`
    : repoMeta.bytes > 0
    ? `${langText} · ${formatBytes(repoMeta.bytes)}`
    : langText;

  // Layout bottom pills dynamically based on approximate text width
  let curX = 24;
  const tagNodes = copy.tags
    .map((label) => {
      const charUnits = [...label].reduce(
        (sum, ch) => sum + (ch.charCodeAt(0) > 127 ? 1.8 : 1),
        0
      );
      const w = Math.max(54, Math.round(charUnits * 6.8 + 18));
      const x = curX;
      curX += w + 8;
      return `
      <rect x="${x}" y="136" width="${w}" height="24" rx="6" fill="${t.pillBg}" stroke="${t.pillBorder}"/>
      <text x="${x + w / 2}" y="152" text-anchor="middle" fill="${t.muted}" font-family="${fontMono}" font-size="10.5" font-weight="600">${escapeXml(label)}</text>`;
    })
    .join("");

  const starText = repoMeta.stars > 0 ? `★ ${repoMeta.stars}  ↗` : "↗";
  const iconSvg = spec.iconPath.replaceAll("ACCENT", accent);
  const gradId = `g_${spec.slug}_${themeName}`;
  const glowId = `gl_${spec.slug}_${themeName}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="444" height="182" viewBox="0 0 444 182" fill="none" role="img" aria-label="${escapeXml(spec.repo)}">
  <defs>
    <linearGradient id="${gradId}" x1="0" y1="0" x2="444" y2="182" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.cardGradStart}"/>
      <stop offset="100%" stop-color="${t.cardGradEnd}"/>
    </linearGradient>
    <radialGradient id="${glowId}" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(388 18) rotate(142) scale(210 130)">
      <stop offset="0%" stop-color="${accent}" stop-opacity="${t.glowOpacity}"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect x="0.5" y="0.5" width="443" height="181" rx="16" fill="url(#${gradId})"/>
  <rect x="0.5" y="0.5" width="443" height="181" rx="16" fill="url(#${glowId})"/>
  <rect x="0.5" y="0.5" width="443" height="181" rx="16" stroke="${t.border}"/>
  <path d="M24 0.5 H140" stroke="${accent}" stroke-opacity="0.65" stroke-width="1.5"/>

  <g font-family="${fontSans}">
    <!-- Top Row: Icon + Repo Title + Live Meta -->
    <g transform="translate(24, 22)">
      <rect x="0" y="0" width="30" height="30" rx="8" fill="${t.iconBg}" stroke="${t.pillBorder}"/>
      ${iconSvg}
    </g>

    <text x="64" y="38" fill="${t.title}" font-size="16.5" font-weight="700" letter-spacing="-0.2">${escapeXml(spec.repo)}</text>
    <text x="64" y="53" fill="${accent}" font-family="${fontMono}" font-size="9.5" font-weight="700" letter-spacing="0.8">${escapeXml(copy.category)}</text>

    <circle cx="${420 - rightMeta.length * 6.4 - 10}" cy="34" r="3.5" fill="${escapeXml(repoMeta.color)}"/>
    <text x="420" y="38" text-anchor="end" fill="${t.muted}" font-family="${fontMono}" font-size="10.8" font-weight="600">${escapeXml(rightMeta)}</text>

    <!-- Middle Row: Crisp 2-line Description -->
    <text x="24" y="88" fill="${t.text}" font-size="13" font-weight="400">${escapeXml(copy.line1)}</text>
    <text x="24" y="109" fill="${t.text}" font-size="13" font-weight="400">${escapeXml(copy.line2)}</text>

    <!-- Bottom Row: Architecture Pills + Arrow -->
    ${tagNodes}
    <text x="420" y="152" text-anchor="end" fill="${t.subtle}" font-family="${fontMono}" font-size="11.5" font-weight="600">${escapeXml(starText)}</text>
  </g>
</svg>
`;
}

function renderStatsSvg(data, themeName, langCode) {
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

  let leftLowerSvg = "";
  if (hasContrib) {
    const maxWeek = Math.max(1, ...data.recentWeeks);
    const barW = 18;
    const gap = 6.5;
    const startX = 24;
    const baseY = 194;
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
    const topFeatured = data.featuredSizes.filter((r) => r.bytes > 0).slice(0, 4);
    const maxBytes = Math.max(1, ...topFeatured.map((r) => r.bytes));
    const rows = topFeatured
      .map((repo, idx) => {
        const y = 138 + idx * 19;
        const trackX = 120;
        const trackW = 234;
        const fillW = Math.max(8, Math.round((repo.bytes / maxBytes) * trackW));
        return `
      <text x="24" y="${y}" fill="${t.text}" font-family="${fontMono}" font-size="11" font-weight="600">${escapeXml(repo.name)}</text>
      <rect x="${trackX}" y="${y - 8}" width="${trackW}" height="8" rx="4" fill="${t.track}"/>
      <rect x="${trackX}" y="${y - 8}" width="${fillW}" height="8" rx="4" fill="${escapeXml(repo.color)}"/>
      <text x="420" y="${y}" text-anchor="end" fill="${t.muted}" font-family="${fontMono}" font-size="10.5">${escapeXml(formatBytes(repo.bytes))}</text>`;
      })
      .join("");

    leftLowerSvg = `
      <text x="24" y="118" fill="${t.muted}" font-size="11" font-weight="600">${escapeXml(l.featuredScale)}</text>
      ${rows}
    `;
  }

  const barX = 24;
  const barY = 58;
  const barW = 396;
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
      const y = 96 + row * 28;
      const displayName = item.name === "Other" ? l.other : item.name;
      return `
      <circle cx="${x + 5}" cy="${y - 4}" r="4.5" fill="${escapeXml(item.color)}"/>
      <text x="${x + 17}" y="${y}" fill="${t.text}" font-size="12" font-weight="600">${escapeXml(displayName)}</text>
      <text x="${x + 190}" y="${y}" text-anchor="end" fill="${t.muted}" font-family="${fontMono}" font-size="11.5">${item.pct.toFixed(1)}%</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="216" viewBox="0 0 900 216" fill="none" role="img" aria-label="${USERNAME} Engineering Telemetry">
  <defs>
    <clipPath id="langBarClip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="5"/>
    </clipPath>
  </defs>

  <g font-family="${fontSans}">
    <!-- Left Card -->
    <g transform="translate(0, 0)">
      <rect x="0.5" y="0.5" width="443" height="215" rx="16" fill="${t.cardBg}" stroke="${t.border}"/>
      <text x="24" y="31" fill="${t.muted}" font-size="11" font-weight="700" letter-spacing="0.9">${escapeXml(l.leftTitle)}</text>
      <text x="420" y="31" text-anchor="end" fill="${t.subtle}" font-family="${fontMono}" font-size="10.5">${escapeXml(l.sincePrefix)} ${data.createdYear}</text>
      <line x1="24" y1="42" x2="420" y2="42" stroke="${t.divider}"/>

      <rect x="24" y="52" width="124" height="46" rx="10" fill="${t.cardSurface}" stroke="${t.divider}"/>
      <text x="34" y="71" fill="${t.title}" font-family="${fontMono}" font-size="15.5" font-weight="700">${data.originalRepoCount}</text>
      <text x="34" y="88" fill="${t.muted}" font-size="10.5">${escapeXml(l.originalRepos)}</text>

      <rect x="160" y="52" width="124" height="46" rx="10" fill="${t.cardSurface}" stroke="${t.divider}"/>
      <text x="170" y="71" fill="${t.title}" font-family="${fontMono}" font-size="15.5" font-weight="700">${escapeXml(formatBytes(data.totalBytes))}</text>
      <text x="170" y="88" fill="${t.muted}" font-size="10.5">${escapeXml(l.codebase)}</text>

      <rect x="296" y="52" width="124" height="46" rx="10" fill="${t.cardSurface}" stroke="${t.divider}"/>
      <text x="306" y="71" fill="${t.title}" font-family="${fontMono}" font-size="15.5" font-weight="700">${escapeXml(thirdMetricVal)}</text>
      <text x="306" y="88" fill="${t.muted}" font-size="10.5">${escapeXml(thirdMetricLabel)}</text>

      ${leftLowerSvg}
    </g>

    <!-- Right Card -->
    <g transform="translate(456, 0)">
      <rect x="0.5" y="0.5" width="443" height="215" rx="16" fill="${t.cardBg}" stroke="${t.border}"/>
      <text x="24" y="31" fill="${t.muted}" font-size="11" font-weight="700" letter-spacing="0.9">${escapeXml(l.rightTitle)}</text>
      <text x="420" y="31" text-anchor="end" fill="${t.subtle}" font-family="${fontMono}" font-size="10.5">${escapeXml(l.rightSub)}</text>
      <line x1="24" y1="42" x2="420" y2="42" stroke="${t.divider}"/>

      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="5" fill="${t.track}"/>
      <g clip-path="url(#langBarClip)">
      ${segments}
      </g>

      ${legendItems}

      <line x1="24" y1="180" x2="420" y2="180" stroke="${t.divider}"/>
      <text x="24" y="199" fill="${t.subtle}" font-family="${fontMono}" font-size="10">★ ${data.totalStars} stars · ⑂ ${data.totalForks} forks</text>
      <text x="420" y="199" text-anchor="end" fill="${t.subtle}" font-family="${fontMono}" font-size="10">${escapeXml(l.updated)} ${data.updatedDate} UTC</text>
    </g>
  </g>
</svg>
`;
}

async function main() {
  const user = await fetchStats();
  const data = aggregate(user);

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const variants = [
    ["dark", "en", "dark"],
    ["light", "en", "light"],
    ["dark", "zh", "zh-dark"],
    ["light", "zh", "zh-light"],
  ];

  // 1. Telemetry double cards
  for (const [theme, lang, suffix] of variants) {
    const filename = `stats-${suffix}.svg`;
    fs.writeFileSync(path.join(OUT_DIR, filename), renderStatsSvg(data, theme, lang), "utf8");
    console.log(`Generated ${filename}`);
  }

  // 2. 2x2 Bento Project cards
  for (const spec of PROJECT_SPECS) {
    const repoMeta = data.repoIndex.get(spec.repo.toLowerCase()) || {
      name: spec.repo,
      bytes: 0,
      stars: 0,
      lang: "",
      color: "#3B82F6",
      release: "",
    };
    for (const [theme, lang, suffix] of variants) {
      const filename = `card-${spec.slug}-${suffix}.svg`;
      fs.writeFileSync(
        path.join(OUT_DIR, filename),
        renderProjectCard(spec, repoMeta, theme, lang),
        "utf8"
      );
      console.log(`Generated ${filename}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
