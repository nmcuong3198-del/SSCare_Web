import { useCallback, useRef, useState } from "react";
import { ThumbsUp } from "lucide-react";
import toast from "react-hot-toast";
import { api, message } from "./libraryApi";
import { useResource } from "./useLibrary";
import { LoginLink, Status } from "./parts";

function Report({ item, id, close, send, busy }) {
  const [type, setType] = useState("INAPPROPRIATE_CONTENT");
  const [text, setText] = useState("");
  return (
    <form
      className="lib-report"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        send(async () => {
          await api.report({
            violationType: type,
            description: text.trim(),
            targetAccountId: item.authorAccountId,
            articleId: id,
            commentId: item.id,
            subject: ("Bình luận của " + item.authorName).slice(0, 120),
          });
          close();
          toast.success("Đã gửi báo cáo");
        });
      }}
    >
      <label>
        Loại vi phạm
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="INAPPROPRIATE_CONTENT">Nội dung không phù hợp</option>
          <option value="FRAUD">Lừa đảo</option>
          <option value="VIOLENCE_HATE">Bạo lực hoặc thù ghét</option>
          <option value="PRIVACY">Quyền riêng tư</option>
          <option value="COPYRIGHT">Bản quyền</option>
          <option value="OTHER">Khác</option>
        </select>
      </label>
      <label>
        Mô tả vi phạm
        <textarea
          required
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="lib-tools">
        <button className="lib-link" type="button" onClick={close}>
          Hủy
        </button>
        <button disabled={busy || !text.trim()} className="lib-btn">
          Gửi báo cáo
        </button>
      </div>
    </form>
  );
}
// Preserve nested replies without recursively rendering an unbounded tree.
function thread(items) {
  const byParent = new Map(),
    ids = new Set(items.map((c) => c.id));
  for (const c of items) {
    const key = ids.has(c.parentId) ? c.parentId : null;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(c);
  }
  const visited = new Set(),
    output = [];

  const walk = (entry) => {
    const queue = [entry];
    while (queue.length) {
      const c = queue.pop();
      if (visited.has(c.id)) continue;
      visited.add(c.id);
      output.push(c);
      queue.push(...[...(byParent.get(c.id) || [])].reverse());
    }
  };
  for (const c of byParent.get(null) || []) walk(c);
  for (const c of items) walk(c);
  return output;
}
export default function Comments({ id, member, reader }) {
  const load = useCallback((signal) => api.comments(id, signal), [id]);
  const resource = useResource(id, load);
  const [changes, setChanges] = useState(new Map());
  const [blocked, setBlocked] = useState(new Set());
  const [reply, setReply] = useState(null);
  const [report, setReport] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const lock = useRef(false);
  const records = new Map((resource.data || []).map((c) => [c.id, c]));
  changes.forEach((item, key) => records.set(key, item));
  const items = thread(
    [...records.values()].filter((c) => !blocked.has(c.authorAccountId)),
  );
  const change = (item) => setChanges((old) => new Map(old).set(item.id, item));
  async function send(action) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await action();
    } catch (e) {
      toast.error(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    send(async () => {
      change(await api.comment(id, text.trim(), reply?.id));
      setText("");
      setReply(null);
      toast.success("Đã gửi bình luận");
    });
  }
  function block(item) {
    if (
      !window.confirm(
        "Chặn " + item.authorName + " và ẩn bình luận của tài khoản này?",
      )
    )
      return;
    send(async () => {
      await api.block(item.id);
      setBlocked((old) => new Set(old).add(item.authorAccountId));
      if (reply?.authorAccountId === item.authorAccountId) setReply(null);
      setReport(null);
      toast.success("Đã chặn người dùng");
    });
  }
  if (resource.error)
    return <Status text={resource.error} retry={resource.retry} />;
  if (resource.loading) return <Status text="Đang tải bình luận…" />;
  return (
    <div className="lib-comments">
      <h2>Bình luận ({items.length})</h2>
      {member ? (
        <form onSubmit={submit}>
          {reply && (
            <p>
              Đang trả lời {reply.authorName}{" "}
              <button
                className="lib-link"
                type="button"
                onClick={() => setReply(null)}
              >
                Hủy
              </button>
            </p>
          )}
          <textarea
            ref={input}
            aria-label="Bình luận"
            placeholder="Chia sẻ suy nghĩ của bạn…"
            required
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={busy}
          />
          <div className="lib-tools">
            <span>{text.length}/1000</span>
            <button className="lib-btn" disabled={busy || !text.trim()}>
              {reply ? "Gửi trả lời" : "Gửi bình luận"}
            </button>
          </div>
        </form>
      ) : (
        <LoginLink className="lib-link">Đăng nhập để bình luận</LoginLink>
      )}
      {items.map((item) => (
        <div
          className={"lib-comment" + (item.parentId ? " lib-reply" : "")}
          key={item.id}
        >
          <b>{item.authorName}</b>{" "}
          <time>{new Date(item.createdAt).toLocaleDateString("vi-VN")}</time>
          <p>
            {item.parentId &&
              records.has(item.parentId) &&
              !blocked.has(records.get(item.parentId).authorAccountId) && (
                <strong>@{records.get(item.parentId).authorName} </strong>
              )}
            {item.content}
          </p>
          {member ? (
            <div className="lib-actions">
              <button
                disabled={busy}
                aria-pressed={item.helpfulByMe}
                onClick={() =>
                  send(async () => change(await api.helpful(id, item.id)))
                }
              >
                <ThumbsUp size={14} /> Hữu ích ({item.helpfulCount})
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  setReply(item);
                  input.current?.focus();
                }}
              >
                Trả lời
              </button>
              {item.authorAccountId && item.authorAccountId !== reader && (
                <>
                  <button disabled={busy} onClick={() => setReport(item.id)}>
                    Báo cáo
                  </button>
                  <button disabled={busy} onClick={() => block(item)}>
                    Chặn
                  </button>
                </>
              )}
            </div>
          ) : (
            <small>Hữu ích ({item.helpfulCount})</small>
          )}
          {report === item.id && (
            <Report
              item={item}
              id={id}
              send={send}
              close={() => setReport(null)}
              busy={busy}
            />
          )}
        </div>
      ))}
    </div>
  );
}
