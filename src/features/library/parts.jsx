import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bookmark, BookOpen, Heart, Activity, Sparkles } from "lucide-react";
import { imageUrl } from "./libraryApi";

export function Status({ text, retry }) {
  return (
    <div className="lib-status" role="status">
      <BookOpen size={28} />
      <p>{text}</p>
      {retry && (
        <button className="lib-btn" onClick={retry}>
          Thử lại
        </button>
      )}
    </div>
  );
}
export function Cover({ article }) {
  const [failed, setFailed] = useState(false);
  const url = imageUrl(article.coverImage?.url);
  const SymbolIcon =
    { mental: Heart, physical: Activity, skills: Sparkles }[article.category] ||
    BookOpen;
  return url && !failed ? (
    <img
      src={url}
      loading="lazy"
      alt={article.coverImage.alt || ""}
      onError={() => setFailed(true)}
    />
  ) : (
    <div className={"lib-placeholder lib-" + article.category}>
      <SymbolIcon size={50} strokeWidth={1.4} />
    </div>
  );
}
export function LoginLink({ children, className }) {
  const { pathname, search } = useLocation();
  return (
    <Link
      className={className}
      to="/login"
      state={{ libraryReturn: pathname + search }}
    >
      {children}
    </Link>
  );
}
export function Save({ article, saved, member, full = false }) {
  const active = saved.has(article.id);
  const title = active ? "Bỏ lưu" : "Lưu bài viết";
  const content = (
    <>
      <Bookmark size={18} fill={active ? "currentColor" : "none"} />
      {full ? (
        title
      ) : (
        <span className="lib-sr">{member ? title : "Đăng nhập để lưu"}</span>
      )}
    </>
  );
  const style = full ? "lib-link" : "lib-bookmark";
  return member ? (
    <button
      title={title}
      className={style}
      aria-pressed={active}
      disabled={!saved.data}
      onClick={() => saved.toggle(article)}
    >
      {content}
    </button>
  ) : (
    <LoginLink className={style}>{content}</LoginLink>
  );
}
