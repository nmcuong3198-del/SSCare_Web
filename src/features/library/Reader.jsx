import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Clock, Share2, Star, CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";
import { markdownToHtml } from "@/features/posts/utils/markdownEditor";
import ArticleReport from "./ArticleReport";
import { api, categories, message, imageUrl } from "./libraryApi";
import { useResource, useSaved, useReading } from "./useLibrary";
import { Cover, LoginLink, Save, Status } from "./parts";
import Comments from "./Comments";

function Markdown({ text }) {
  // Use the same escaping and formatting rules as the CMS preview. Route inline
  // image paths through the public media endpoint just like standalone blocks.
  const source = String(text || "").replace(
    /^\s*:::sscare-image\s+(.+)$/gm,
    (_, raw) => {
      try {
        const image = JSON.parse(raw);
        const url = imageUrl(image.url);
        return url
          ? ":::sscare-image " + JSON.stringify({ ...image, url })
          : "";
      } catch {
        return "";
      }
    },
  );
  return <div dangerouslySetInnerHTML={{ __html: markdownToHtml(source) }} />;
}
function Rating({ id, reader }) {
  const key = "sscare.rating." + reader + "." + id;
  const [rating, setRating] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || 0;
    } catch {
      return 0;
    }
  });
  function choose(score) {
    try {
      localStorage.setItem(key, String(score));
      setRating(score);
      toast.success("Cảm ơn bạn đã đánh giá!");
    } catch {
      toast.error("Trình duyệt không cho phép lưu đánh giá.");
    }
  }
  return (
    <div className="lib-rating">
      <div>
        <strong>Bài viết có hữu ích với bạn?</strong>
        <p>Đánh giá chỉ lưu trên trình duyệt này.</p>
      </div>
      <div>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            aria-label={n + " sao"}
            aria-pressed={rating === n}
            onClick={() => choose(n)}
          >
            <Star fill={n <= rating ? "currentColor" : "none"} size={23} />
          </button>
        ))}
      </div>
    </div>
  );
}
function Share({ id }) {
  const [busy, setBusy] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [problem, setProblem] = useState("");
  const dialog = useRef(null);
  async function submit(e) {
    e.preventDefault();
    if (busy || !recipient.trim()) return;
    setBusy(true);
    setProblem("");
    try {
      await api.share(id, recipient.trim());
      dialog.current?.close();
      setRecipient("");
      toast.success("Đã chia sẻ bài viết");
    } catch (err) {
      setProblem(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="lib-link" onClick={() => dialog.current.showModal()}>
        <Share2 size={17} />
        Chia sẻ
      </button>
      <dialog
        onClose={() => {
          setProblem("");
          setRecipient("");
        }}
        className="lib-dialog"
        ref={dialog}
        aria-label="Chia sẻ bài viết"
      >
        <form onSubmit={submit}>
          <h2>Chia sẻ bài viết</h2>
          <label>
            Email hoặc số điện thoại người nhận
            <input
              type="text"
              required
              maxLength={320}
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
            />
          </label>
          {problem && <p role="alert">{problem}</p>}
          <div className="lib-tools">
            <button
              type="button"
              className="lib-link"
              onClick={() => dialog.current.close()}
            >
              Đóng
            </button>
            <button className="lib-btn" disabled={busy || !recipient.trim()}>
              Gửi
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
export default function Reader({ id, member, reader }) {
  const load = useCallback((signal) => api.article(id, signal), [id]);
  const { data: a, error, retry } = useResource(id, load);
  const saved = useSaved(member);
  const body = useRef(null);
  const { search } = useLocation();
  useReading(a, member, reader, body);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [id]);
  return (
    <div className="lib-reader">
      <Link to={"/library" + search} className="lib-link">
        <ArrowLeft size={18} />
        Về thư viện
      </Link>
      {error ? (
        <Status text={error} retry={retry} />
      ) : !a ? (
        <Status text="Đang tải bài viết…" />
      ) : (
        <>
          <article>
            <div className="lib-meta">
              <b>{categories[a.category] || a.category}</b>
              <span>
                <Clock size={15} />
                {a.readMinutes} phút đọc
              </span>
              <time dateTime={a.publishedAt}>
                {new Date(a.publishedAt).toLocaleDateString("vi-VN")}
              </time>
            </div>
            <h1>{a.title}</h1>
            <div className="lib-tools">
              <span>
                {a.author?.displayName || "SSCare"}{" "}
                {a.author?.isVerified && <CheckCircle2 size={15} />}{" "}
                {a.author?.credentials}
              </span>
              <Save article={a} saved={saved} member={member} full />
              <ArticleReport article={a} member={member} full />
              {member ? (
                <Share id={id} />
              ) : (
                <LoginLink className="lib-link">
                  <Share2 size={17} />
                  Chia sẻ
                </LoginLink>
              )}
            </div>
            {saved.error && (
              <button className="lib-link" onClick={saved.retry}>
                Thử tải lại trạng thái lưu
              </button>
            )}
            {a.excerpt && <p className="lib-lead">{a.excerpt}</p>}
            {a.coverImage?.url && (
              <figure>
                <Cover article={a} />
                <figcaption>
                  {[a.coverImage.caption, a.coverImage.credit]
                    .filter(Boolean)
                    .join(" · ")}
                </figcaption>
              </figure>
            )}
            <div ref={body} className="lib-body">
              {a.contentBlocks.map((block, i) => {
                if (block.type === "markdown")
                  return <Markdown key={block.id || i} text={block.markdown} />;
                if (block.type !== "image") return null;
                const image = block.image;
                const url = imageUrl(image?.url);
                return url ? (
                  <figure key={block.id || i}>
                    <img
                      src={url}
                      alt={image.alt || ""}
                      loading="lazy"
                      width={image.width}
                      height={image.height}
                    />
                    <figcaption>
                      {[image.caption, image.credit]
                        .filter(Boolean)
                        .join(" · ")}
                    </figcaption>
                  </figure>
                ) : null;
              })}
            </div>
            <div className="lib-tags">
              {[...new Set(a.tags || [])].map((tag) => (
                <Link key={tag} to={"/library?q=" + encodeURIComponent(tag)}>
                  #{tag}
                </Link>
              ))}
            </div>
          </article>
          <Rating id={id} reader={reader} />
          <Comments id={id} member={member} reader={reader} />
        </>
      )}
    </div>
  );
}
