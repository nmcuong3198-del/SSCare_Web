import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Bookmark,
  BookOpen,
  Clock,
  Search,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import auth from "@/features/auth/services/authService";
import ArticleReport from "./ArticleReport";
import { api, categories, matches, uuid } from "./libraryApi";
import { useResource, useSaved, wasRead } from "./useLibrary";
import Reader from "./Reader";
import { Cover, Save, Status } from "./parts";
import "./Library.css";

export default function Library() {
  const { articleId } = useParams();
  const [account, setAccount] = useState(() =>
    auth.isAuthenticated() ? auth.getCurrentUser() : null,
  );
  useEffect(() => {
    function refresh() {
      setAccount(auth.isAuthenticated() ? auth.getCurrentUser() : null);
    }
    window.addEventListener("auth:user-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("auth:user-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const key = [
    account?.id || "guest",
    account?.roles?.join(","),
    articleId || "index",
  ].join(":");
  const props = { member: Boolean(account), reader: account?.id || "guest" };
  if (articleId && !uuid.test(articleId))
    return (
      <div className="lib-view">
        <Status text="Đường dẫn bài viết không hợp lệ." />
        <Link to="/library">Về thư viện</Link>
      </div>
    );
  return (
    <div className="lib-view">
      {articleId ? (
        <Reader key={key} {...props} id={articleId} />
      ) : (
        <Catalog key={key} {...props} />
      )}
    </div>
  );
}

function Catalog({ member, reader }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const [limit, setLimit] = useState(12);
  const tabs = {
    ...categories,
    ...(member ? { saved: "Bài viết đã lưu" } : {}),
    ...(member && auth.canWriteArticles() ? { mine: "Bài viết của tôi" } : {}),
  };
  const embedded = location.pathname === "/experts";
  const field = embedded ? "category" : "tab";
  const tab = Object.hasOwn(tabs, params.get(field))
    ? params.get(field)
    : "mental";
  const search = params.get("q") || "";
  const navigation = useRef(null);
  useEffect(() => {
    const bar = navigation.current;
    const item = bar?.querySelector("[aria-pressed=true]");
    if (item && bar.scrollWidth > bar.clientWidth)
      bar.scrollLeft =
        item.offsetLeft - (bar.clientWidth - item.offsetWidth) / 2;
  }, [tab]);
  const personal = tab === "saved" || tab === "mine";
  const feed = useResource(personal ? "" : "catalog");
  const saved = useSaved(member);
  const mine = useResource(tab === "mine" ? "mine" : "", api.mine);
  const source = tab === "saved" ? saved : tab === "mine" ? mine : feed;
  const summaryLoader = useCallback(
    (signal) => api.summary(tab, member, signal),
    [tab, member],
  );
  const summary = useResource(
    personal || search.trim() ? "" : tab,
    summaryLoader,
  );
  const rows = (source.data || []).filter((a) =>
    search.trim() ? matches(a, search) : personal || a.category === tab,
  );
  const searching = Boolean(search.trim());
  function change(next, value = "", replace = false) {
    if (next === "saved" && tab !== next && !saved.loading) saved.retry();
    setParams(
      {
        ...(embedded ? { tab: "articles", category: next } : { tab: next }),
        ...(value ? { q: value } : {}),
      },
      { replace },
    );
    setLimit(12);
  }
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return (
    <div className="lib-shell">
      <div className="lib-intro">
        <div>
          <span className="lib-eyebrow">
            <BookOpen size={18} /> SSCare
          </span>
          <h1>Thư viện</h1>
          <p>Kiến thức đồng hành cùng con trong từng giai đoạn phát triển.</p>
        </div>
        <label className="lib-search">
          <Search size={20} />
          <input
            aria-label="Tìm bài viết"
            type="search"
            placeholder={
              personal
                ? "Tìm trong " + tabs[tab].toLowerCase()
                : "Tìm bài viết, chủ đề, tác giả…"
            }
            value={search}
            maxLength={150}
            onChange={(e) => change(tab, e.target.value, true)}
          />
        </label>
      </div>
      {!personal && !searching && (
        <div className="lib-suggest">
          <span>Gợi ý</span>
          {["Dậy thì", "Kinh nguyệt", "Cảm xúc", "Dinh dưỡng", "Chiều cao"].map(
            (term) => (
              <button key={term} onClick={() => change(tab, term)}>
                {term}
              </button>
            ),
          )}
        </div>
      )}
      <nav
        ref={navigation}
        aria-label="Chuyên mục thư viện"
        className="lib-tabs"
      >
        {Object.entries(tabs).map(([k, name]) => (
          <button
            key={k}
            type="button"
            aria-pressed={tab === k}
            onClick={() => change(k)}
          >
            {k === "saved" && <Bookmark size={16} />}
            {name}
          </button>
        ))}
      </nav>
      <div className="lib-heading">
        <div>
          <h2>{searching ? "Kết quả tìm kiếm" : tabs[tab]}</h2>
          <p aria-live="polite">
            {searching
              ? rows.length +
                " bài viết" +
                (personal
                  ? " trong " + tabs[tab].toLowerCase()
                  : " trong cả thư viện")
              : summary.data
                ? summary.data.readCount +
                  "/" +
                  summary.data.totalCount +
                  " bài viết đã đọc"
                : source.data
                  ? rows.length + " bài viết"
                  : ""}
          </p>
        </div>
        <button
          className="lib-link"
          disabled={source.loading || source.more}
          onClick={() => {
            source.retry();
            summary.retry();
            if (member && tab !== "saved") saved.retry();
          }}
        >
          <RefreshCw size={16} /> Làm mới
        </button>
      </div>
      {summary.error && (
        <div className="lib-hint">
          Chưa tải được tiến độ đọc.{" "}
          <button onClick={summary.retry}>Thử lại</button>
        </div>
      )}
      {member && saved.error && tab !== "saved" && (
        <div className="lib-hint">
          Chưa tải được trạng thái lưu.{" "}
          <button onClick={saved.retry}>Thử lại</button>
        </div>
      )}
      {source.loading ? (
        <Status text="Đang tải bài viết…" />
      ) : source.error ? (
        <Status text={source.error} retry={source.retry} />
      ) : (
        <>
          {(source.cached || source.partial) && (
            <Status
              text={
                source.cached
                  ? "Đang xem danh sách đã tải trước đó. Có thể thiếu bài viết mới."
                  : "Chưa tải đủ danh sách bài viết."
              }
              retry={source.retry}
            />
          )}
          <div className="lib-grid">
            {rows.slice(0, limit).map((a) => (
              <article className="lib-card" key={a.id}>
                <Link
                  className="lib-open"
                  to={"/library/" + a.id + location.search}
                >
                  <div className="lib-art">
                    <Cover article={a} />
                    {a.isFeatured && (
                      <span className="lib-featured">Nổi bật</span>
                    )}
                  </div>
                  <div className="lib-text">
                    <div className="lib-meta">
                      <b>{categories[a.category] || a.category}</b>
                      <span>
                        {wasRead(reader, a) && (
                          <CheckCircle2 size={15} aria-label="Đã đọc" />
                        )}
                        <Clock size={14} /> {a.readMinutes} phút
                      </span>
                    </div>
                    <h3>{a.title}</h3>
                    <p>{a.excerpt}</p>
                    <div className="lib-meta lib-author">
                      <span>{a.author?.displayName || "SSCare"}</span>
                      <ArrowRight size={19} />
                    </div>
                  </div>
                </Link>
                <Save article={a} saved={saved} member={member} />
                <ArticleReport article={a} member={member} />
              </article>
            ))}
          </div>
          {source.more && <Status text="Đang tải thêm bài viết…" />}
          {!rows.length && !source.more && !source.partial && (
            <Status
              text={
                searching
                  ? "Không tìm thấy bài viết phù hợp."
                  : tab === "saved"
                    ? "Bạn chưa lưu bài viết nào."
                    : tab === "mine"
                      ? "Bạn chưa có bài viết được xuất bản."
                      : "Chưa có bài viết trong chuyên mục này."
              }
            />
          )}
          {rows.length > limit && (
            <button
              className="lib-btn lib-more"
              onClick={() => setLimit((n) => n + 12)}
            >
              Xem thêm bài viết
            </button>
          )}
        </>
      )}
    </div>
  );
}
