const M3U_MIRRORS = [
  "https://gh-proxy.org/https://raw.githubusercontent.com/Guovin/iptv-api/gd/output/ipv4/result.m3u",
  "https://gh-proxy.com/https://raw.githubusercontent.com/Guovin/iptv-api/gd/output/ipv4/result.m3u",
  "https://ghfast.top/https://raw.githubusercontent.com/Guovin/iptv-api/gd/output/ipv4/result.m3u",
  "https://edgeone.gh-proxy.org/https://raw.githubusercontent.com/Guovin/iptv-api/gd/output/ipv4/result.m3u",
  "https://cdn.jsdelivr.net/gh/Guovin/iptv-api@gd/output/ipv4/result.m3u",
  "https://raw.githubusercontent.com/Guovin/iptv-api/gd/output/ipv4/result.m3u"
];

const CATEGORIES = [
  { id: "cctv", name: "央视频道" },
  { id: "weishi", name: "省级卫视" },
  { id: "pay", name: "央视付费" },
  { id: "movie", name: "电影体育" },
  { id: "local", name: "地方与港澳台" }
];

const CCTV_NAMES = {
  "CCTV-1": "CCTV-1 综合",
  "CCTV-2": "CCTV-2 财经",
  "CCTV-3": "CCTV-3 综艺",
  "CCTV-4": "CCTV-4 中文国际",
  "CCTV-5": "CCTV-5 体育",
  "CCTV-5+": "CCTV-5+ 体育赛事",
  "CCTV-6": "CCTV-6 电影",
  "CCTV-7": "CCTV-7 国防军事",
  "CCTV-8": "CCTV-8 电视剧",
  "CCTV-9": "CCTV-9 纪录",
  "CCTV-10": "CCTV-10 科教",
  "CCTV-11": "CCTV-11 戏曲",
  "CCTV-12": "CCTV-12 社会与法",
  "CCTV-13": "CCTV-13 新闻",
  "CCTV-14": "CCTV-14 少儿",
  "CCTV-15": "CCTV-15 音乐",
  "CCTV-16": "CCTV-16 奥林匹克",
  "CCTV-17": "CCTV-17 农业农村",
  "CCTV-4K": "CCTV-4K 超高清"
};

let cacheData = null;
let cacheAt = 0;
const CACHE_TTL = 10 * 60 * 1000;

function fetchM3U() {
  let lastErr = null;
  for (let i = 0; i < M3U_MIRRORS.length; i++) {
    try {
      const res = host.fetchText({ url: M3U_MIRRORS[i] });
      const text = typeof res === "string" ? res : String((res && res.body) || "");
      if (text && text.indexOf("#EXTINF") >= 0) {
        return text;
      }
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("拉取直播列表失败，请稍后重试");
}

function classifyGroup(group, name) {
  const g = String(group || "");
  const n = String(name || "").toUpperCase();
  if (g.indexOf("更新时间") >= 0) return "";
  if (g.indexOf("付费") >= 0) return "pay";
  if (g.indexOf("央视") >= 0 || /^CCTV/i.test(n) || /^CGTN/i.test(n)) return "cctv";
  if (g.indexOf("卫视") >= 0 || n.indexOf("卫视") >= 0) return "weishi";
  if (g.indexOf("电影") >= 0 || g.indexOf("体育") >= 0 || g.indexOf("剧场") >= 0 || g.indexOf("音乐") >= 0) return "movie";
  return "local";
}

function cctvOrder(name) {
  const m = String(name || "").toUpperCase().match(/^CCTV-?(\d+)(\+)?/);
  if (m) {
    return Number(m[1]) * 10 + (m[2] ? 5 : 0);
  }
  if (/^CCTV-?4K/i.test(name)) return 180;
  if (/^CGTN/i.test(name)) return 200;
  return 999;
}

function normalizeTitle(rawName) {
  const trimmed = String(rawName || "").trim();
  const upper = trimmed.toUpperCase();
  if (CCTV_NAMES[upper]) return CCTV_NAMES[upper];
  const m = upper.match(/^CCTV(\d+\+?)$/);
  if (m && CCTV_NAMES["CCTV-" + m[1]]) return CCTV_NAMES["CCTV-" + m[1]];
  return trimmed;
}

function loadChannels() {
  const now = Date.now();
  if (cacheData && now - cacheAt < CACHE_TTL) {
    return cacheData;
  }
  const text = fetchM3U();
  const lines = text.split(/\r?\n/);
  const byKey = {};
  const list = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith("#EXTINF")) continue;
    let url = "";
    for (let j = i + 1; j < lines.length; j++) {
      const next = lines[j].trim();
      if (!next) continue;
      if (next.startsWith("#")) break;
      url = next;
      i = j;
      break;
    }
    if (!/^https?:\/\//i.test(url)) continue;

    const groupMatch = line.match(/group-title="([^"]*)"/i);
    const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
    const commaIdx = line.lastIndexOf(",");
    const rawName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : "";
    if (!rawName) continue;

    const group = groupMatch ? groupMatch[1].trim() : "";
    const cat = classifyGroup(group, rawName);
    if (!cat) continue;

    const logo = logoMatch ? logoMatch[1].trim() : "";
    const title = normalizeTitle(rawName);
    const key = cat + ":" + rawName.toUpperCase();

    if (!byKey[key]) {
      const ch = {
        key: key,
        rawName: rawName,
        title: title,
        cat: cat,
        group: group.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, "").trim() || "中国电视",
        cover: logo,
        urls: []
      };
      byKey[key] = ch;
      list.push(ch);
    }
    const ch = byKey[key];
    if (!ch.cover && logo) ch.cover = logo;
    if (ch.urls.indexOf(url) < 0 && ch.urls.length < 10) {
      ch.urls.push(url);
    }
  }

  list.sort(function (a, b) {
    if (a.cat === "cctv" && b.cat === "cctv") {
      const oa = cctvOrder(a.rawName);
      const ob = cctvOrder(b.rawName);
      if (oa !== ob) return oa - ob;
    }
    return 0;
  });

  cacheData = { list: list, byKey: byKey };
  cacheAt = now;
  return cacheData;
}

function toDrama(ch) {
  return {
    id: host.dramaId(ch.key),
    sourceId: ch.key,
    title: ch.title,
    cover: ch.cover || "",
    category: ch.group,
    badge: "直播 · " + ch.urls.length + "路",
    desc: ch.title + "（" + ch.group + "）实时高清直播，内置 " + ch.urls.length + " 条每日测速 IPv4 备用线路，播放卡顿时可直接切换下一条线路。",
    episodes: ch.urls.length
  };
}

module.exports = {
  validCategory: function (category) {
    return CATEGORIES.some(function (c) { return c.id === category; });
  },
  categories: function () {
    return CATEGORIES;
  },
  catalogPage: function (page, category) {
    const pg = Math.max(1, Number(page) || 1);
    const data = loadChannels();
    const filtered = data.list.filter(function (ch) { return ch.cat === category; });
    const pageSize = 40;
    const start = (pg - 1) * pageSize;
    const slice = filtered.slice(start, start + pageSize);
    return {
      items: slice.map(toDrama),
      hasMore: start + pageSize < filtered.length
    };
  },
  search: function (page, query) {
    const pg = Math.max(1, Number(page) || 1);
    const q = String(query || "").trim().toLowerCase();
    if (!q) return { items: [], hasMore: false };
    const data = loadChannels();
    const filtered = data.list.filter(function (ch) {
      return ch.title.toLowerCase().indexOf(q) >= 0 ||
        ch.rawName.toLowerCase().indexOf(q) >= 0 ||
        ch.group.toLowerCase().indexOf(q) >= 0;
    });
    const pageSize = 40;
    const start = (pg - 1) * pageSize;
    const slice = filtered.slice(start, start + pageSize);
    return {
      items: slice.map(toDrama),
      hasMore: start + pageSize < filtered.length
    };
  },
  detail: function (sourceId) {
    const sid = String(sourceId || "");
    const data = loadChannels();
    const ch = data.byKey[sid] || data.list.find(function (c) { return c.key === sid; });
    if (!ch) throw new Error("未找到该电视频道");
    const chapters = ch.urls.map(function (u, idx) {
      return {
        id: host.chapterId(sid, String(idx)),
        currentEpisode: idx + 1,
        title: "高清线路 " + (idx + 1),
        videoUrl: u,
        pageUrl: u,
        referer: ""
      };
    });
    return {
      drama: toDrama(ch),
      chapters: chapters
    };
  },
  resolveMedia: function (task) {
    const ch = (task && task.chapter) || {};
    const url = String(ch.videoUrl || ch.pageUrl || "");
    if (!url) throw new Error("未找到可播放直播地址");
    return host.finishMedia({ url: url, referer: "" });
  }
};
