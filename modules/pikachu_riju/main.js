const SOURCES = [
  { key: "uku_jp", name: "U酷日剧", api: "https://api.ukuapi88.com/api.php/provide/vod/", tid: "15", origin: "https://api.ukuapi88.com" },
  { key: "zy360_jp", name: "360日本剧", api: "https://360zyzz.com/api.php/provide/vod/", tid: "31", origin: "https://360zyzz.com" },
  { key: "jy_jp", name: "金鹰日剧", api: "https://jyzyapi.com/api.php/provide/vod/", tid: "6", origin: "https://jyzyapi.com" },
  { key: "zy360_var", name: "日韩综艺", api: "https://360zyzz.com/api.php/provide/vod/", tid: "36", origin: "https://360zyzz.com" },
  { key: "jy_anime", name: "日本动漫", api: "https://jyzyapi.com/api.php/provide/vod/", tid: "25", origin: "https://jyzyapi.com" }
];

const CATEGORIES = [
  { id: "all", name: "最新日剧" },
  { id: "uku_jp", name: "U酷日剧" },
  { id: "zy360_jp", name: "360日本剧" },
  { id: "jy_jp", name: "金鹰日剧" },
  { id: "zy360_var", name: "日韩综艺" },
  { id: "jy_anime", name: "日本动漫" }
];

function getJson(src, params) {
  const qs = Object.keys(params)
    .filter(function (k) { return params[k] !== undefined && params[k] !== ""; })
    .map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])); })
    .join("&");
  const res = host.fetchText({
    url: src.api + "?" + qs,
    referer: src.origin + "/"
  });
  const text = typeof res === "string" ? res : String((res && res.body) || "");
  return JSON.parse(host.preserveIntegers(text));
}

function mapDrama(src, item) {
  const rawId = String(item.vod_id || "");
  const sid = src.key + ":" + rawId;
  const remark = String(item.vod_remarks || "").trim();
  const epMatch = remark.match(/(\d+)/);
  return {
    id: host.dramaId(sid),
    sourceId: sid,
    title: String(item.vod_name || "").trim(),
    cover: String(item.vod_pic || "").trim(),
    category: src.name,
    badge: remark,
    desc: String(item.vod_blurb || item.vod_content || remark).replace(/<[^>]+>/g, "").trim(),
    episodes: epMatch ? Number(epMatch[1]) : 0
  };
}

function parseChapters(src, sid, vod) {
  const raw = String(vod.vod_play_url || "");
  const groups = raw.split("$$$");
  let best = [];
  for (let g = 0; g < groups.length; g++) {
    const parts = groups[g].split("#").filter(Boolean);
    const list = [];
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i].split("$");
      const title = seg.length > 1 ? seg[0] : ("第 " + (i + 1) + " 集");
      const url = seg.length > 1 ? seg[1] : seg[0];
      if (!url) continue;
      list.push({
        id: host.chapterId(sid, g + ":" + i),
        currentEpisode: i + 1,
        title: title,
        videoUrl: url,
        pageUrl: url,
        referer: src.origin + "/"
      });
    }
    if (list.some(function (e) { return /\.m3u8|\.mp4/i.test(e.videoUrl); }) && list.length >= best.length) {
      best = list;
    } else if (best.length === 0 && list.length > 0) {
      best = list;
    }
  }
  return best;
}

function findSource(key) {
  return SOURCES.find(function (s) { return s.key === key; }) || SOURCES[0];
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
    if (category && category !== "all") {
      const src = findSource(category);
      const data = getJson(src, { ac: "videolist", pg: pg, t: src.tid });
      const list = Array.isArray(data.list) ? data.list : [];
      const pageCount = Number(data.pagecount || 1);
      return {
        items: list.map(function (it) { return mapDrama(src, it); }),
        hasMore: pg < pageCount
      };
    }
    const items = [];
    const seen = {};
    let hasMore = false;
    const dramaSources = SOURCES.slice(0, 3);
    for (let i = 0; i < dramaSources.length; i++) {
      const src = dramaSources[i];
      try {
        const data = getJson(src, { ac: "videolist", pg: pg, t: src.tid });
        const list = Array.isArray(data.list) ? data.list : [];
        const pageCount = Number(data.pagecount || 1);
        if (pg < pageCount) hasMore = true;
        for (let j = 0; j < list.length; j++) {
          const mapped = mapDrama(src, list[j]);
          if (mapped.title && !seen[mapped.title]) {
            seen[mapped.title] = true;
            items.push(mapped);
          }
        }
      } catch (_) {}
    }
    return { items: items, hasMore: hasMore };
  },
  search: function (page, query) {
    const pg = Math.max(1, Number(page) || 1);
    const items = [];
    let hasMore = false;
    const dramaSources = SOURCES.slice(0, 3);
    for (let i = 0; i < dramaSources.length; i++) {
      const src = dramaSources[i];
      try {
        const data = getJson(src, { ac: "videolist", pg: pg, wd: String(query || "") });
        const list = Array.isArray(data.list) ? data.list : [];
        const pageCount = Number(data.pagecount || 1);
        if (pg < pageCount) hasMore = true;
        for (let j = 0; j < list.length; j++) {
          items.push(mapDrama(src, list[j]));
        }
      } catch (_) {}
    }
    return { items: items, hasMore: hasMore };
  },
  detail: function (sourceId) {
    const sid = String(sourceId || "");
    const idx = sid.indexOf(":");
    const src = idx > 0 ? findSource(sid.slice(0, idx)) : SOURCES[0];
    const vodId = idx > 0 ? sid.slice(idx + 1) : sid;
    const data = getJson(src, { ac: "detail", ids: vodId });
    const vod = Array.isArray(data.list) && data.list.length > 0 ? data.list[0] : {};
    const chapters = parseChapters(src, sid, vod);
    return {
      drama: {
        id: host.dramaId(sid),
        sourceId: sid,
        title: String(vod.vod_name || "").trim(),
        cover: String(vod.vod_pic || "").trim(),
        category: src.name,
        badge: String(vod.vod_remarks || "").trim(),
        desc: String(vod.vod_content || vod.vod_blurb || "").replace(/<[^>]+>/g, "").trim(),
        episodes: chapters.length
      },
      chapters: chapters
    };
  },
  resolveMedia: function (task) {
    const ch = (task && task.chapter) || {};
    const url = String(ch.videoUrl || ch.pageUrl || "");
    if (!url) throw new Error("未找到可播放地址");
    return host.finishMedia({ url: url, referer: ch.referer || "https://api.ukuapi88.com/" });
  }
};