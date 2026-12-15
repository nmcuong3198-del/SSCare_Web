import { resolveArticleImageUrl } from "@/features/posts/utils/articleImageUrl";
import axios from "axios";
import http from "@/shared/services/http/axiosClient";

export const categories = {
  mental: "Nuôi dưỡng tinh thần",
  physical: "Phát triển thể chất",
  skills: "Bồi đắp kỹ năng",
};
export const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const normalize = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
export function matches(a, term) {
  return normalize(
    [
      a.title,
      a.excerpt,
      a.category,
      categories[a.category],
      ...(a.tags || []),
      a.author?.displayName,
    ].join(" "),
  ).includes(normalize(term));
}
export function message(e) {
  const status = e?.response?.status;
  if (status === 401)
    return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  if (status === 403) return "Bạn không có quyền thực hiện thao tác này.";
  if (status === 404)
    return "Không tìm thấy nội dung hoặc bài viết đã được gỡ.";
  if (status === 429) return "Bạn thao tác quá nhanh. Vui lòng thử lại sau.";
  const detail = e?.response?.data?.detail;
  return status >= 400 && status < 500 && typeof detail === "string"
    ? detail
    : "Không tải được dữ liệu. Vui lòng thử lại.";
}
const feed = "/v1/articles";
const preferences = "/v1/viewer/article-preferences";
const progress = "/v1/viewer/article-progress";
const safety = "/v1/account-safety";
const valid = (a) => a && uuid.test(a.id) && typeof a.title === "string";
function summaries(rows) {
  if (!Array.isArray(rows) || !rows.every(valid))
    throw Error("Invalid article list");
  return rows;
}
function nextPageCursor(page, seen) {
  const cursor = page?.nextCursor;
  if (cursor == null || cursor === "") return null;
  if (typeof cursor !== "string" || !cursor.trim() || seen.has(cursor)) {
    throw new Error("Invalid cursor");
  }
  seen.add(cursor);
  return cursor;
}

const cacheKey = "sscare.library.public.v1";
export async function catalog(signal, publish) {
  const records = new Map(),
    seen = new Set();
  let cursor;
  try {
    do {
      const page = await http.get(feed, {
        signal,
        params: { sort: "newest", limit: 100, cursor },
      });
      if (signal.aborted) return;
      for (const item of summaries(page.items)) records.set(item.id, item);
      cursor = nextPageCursor(page.page, seen);
      publish({ data: [...records.values()], more: Boolean(cursor) });
    } while (cursor);
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify([...records.values()]));
    } catch {
      /* quota */
    }
  } catch (e) {
    if (signal.aborted) return;
    if (records.size) {
      publish({ data: [...records.values()], partial: true });
      return;
    }
    if (!e.response || e.response.status >= 500) {
      let cached;
      try {
        cached = summaries(JSON.parse(sessionStorage.getItem(cacheKey)));
      } catch {
        /* No usable public cache */
      }
      if (cached?.length) {
        publish({ data: cached, cached: true });
        return;
      }
    }
    throw e;
  }
}
export const api = {
  saved: async (signal) =>
    summaries(await http.get(preferences + "/saved", { signal })),
  mine: async (signal) => summaries(await http.get(feed + "/mine", { signal })),
  save: (id, saved) => http.put(preferences + "/" + id + "/saved", { saved }),
  article: async (id, signal) => {
    const data = await http.get(feed + "/" + id, { signal });
    if (
      !valid(data) ||
      data.id.toLowerCase() !== id.toLowerCase() ||
      data.bodyFormat !== "blocks-v1" ||
      !Array.isArray(data.contentBlocks)
    )
      throw Error("Invalid article");
    return data;
  },
  share: (id, recipient) =>
    http.post(feed + "/" + id + "/share", { recipient }),
  comments: (id, signal) => http.get(feed + "/" + id + "/comments", { signal }),
  comment: (id, content, parent) =>
    http.post(
      feed + "/" + id + "/comments" + (parent ? "/" + parent + "/replies" : ""),
      { content },
    ),
  helpful: (id, comment) =>
    http.post(feed + "/" + id + "/comments/" + comment + "/helpful"),
  report: (body) => http.post(safety + "/violation-reports", body),
  block: (commentId) => http.post(safety + "/blocks", { commentId }),
  summary: (category, member, signal) =>
    viewer(member, {
      url: progress + "/summary",
      params: { category },
      signal,
    }),
  checkpoint: (member, id, data) =>
    viewer(member, { url: progress + "/" + id, method: "put", data }),
};
// Guest tokens never enter the account refresh/logout interceptors.
const guest = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 10000,
  headers: { "X-App-Platform": "WEB" },
});
const guestKey = "sscare.library.guest.v1";
let issuing, session;
async function guestToken() {
  if (!session) {
    try {
      session = JSON.parse(sessionStorage.getItem(guestKey));
    } catch {
      /* memory only */
    }
  }
  if (
    session?.accessToken &&
    Date.parse(session.expiresAt) > Date.now() + 30000
  )
    return session.accessToken;
  if (!issuing)
    issuing = guest
      .post("/v1/guest-sessions")
      .then(({ data }) => {
        session = data;
        try {
          sessionStorage.setItem(guestKey, JSON.stringify(data));
        } catch {
          /* memory only */
        }
        return data.accessToken;
      })
      .finally(() => {
        issuing = null;
      });
  return issuing;
}
async function viewer(member, config, retry = true) {
  if (member) return http(config);
  const token = await guestToken();
  try {
    return (
      await guest({ ...config, headers: { Authorization: "Bearer " + token } })
    ).data;
  } catch (e) {
    if (retry && e.response?.status === 401) {
      if (session?.accessToken === token) {
        session = null;
        try {
          sessionStorage.removeItem(guestKey);
        } catch {
          /* memory only */
        }
      }
      return viewer(false, config, false);
    }
    throw e;
  }
}

export function imageUrl(value) {
  const url = resolveArticleImageUrl(value);
  return /^https?:\/\//i.test(url || "") ? url : null;
}
