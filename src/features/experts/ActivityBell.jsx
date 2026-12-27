import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  ChevronRight,
  RefreshCw,
  X,
  Mail,
  ClipboardCheck,
  BookOpen,
  MessagesSquare,
} from "lucide-react";
import api from "@/shared/services/http/axiosClient";
import auth from "@/features/auth/services/authService";
import { hasExpertAccess } from "@/features/auth/services/expertAccess";
import "./activity.css";

const titles = {
  people: "Hồ sơ và xác minh",
  profile: "Xác minh chuyên gia",
  community: "Tình huống cộng đồng",
  admin: "Quản trị",
  questions: "Hỏi đáp",
  assign: "Phân bổ câu hỏi",
  work: "Đồng hành",
  invites: "Lời mời",
  materials: "Tài liệu thực hành",
};
const urls = {
  ADMIN: "/admin/experts/activity",
  EXPERT: "/v1/experts/activity",
};
export default function ActivityBell() {
  const user = auth.getCurrentUser();
  const admin = user?.roles?.some((r) => ["ADMIN", "SUPER_ADMIN"].includes(r));
  const expert = hasExpertAccess(user);
  if (!admin && !expert) return null;
  return (
    <Inbox
      key={user.id + ":" + admin + ":" + expert}
      channels={Object.keys(urls).filter((c) =>
        c === "ADMIN" ? admin : expert,
      )}
    />
  );
}
function Inbox({ channels }) {
  const key = channels.join(",");
  const [rows, setRows] = useState([]),
    [error, fail] = useState(false),
    [open, show] = useState(false),
    [busy, wait] = useState(false),
    [unreadOnly, filter] = useState(false),
    [version, reload] = useState(0);
  const box = useRef(null),
    trigger = useRef(null),
    seq = useRef(0);
  const navigate = useNavigate();
  useEffect(() => {
    let live = true;
    async function load() {
      const id = ++seq.current;
      const sources = key.split(",");
      const result = await Promise.allSettled(
        sources.map((c) => api.get(urls[c])),
      );
      if (!live || id !== seq.current) return;
      fail(result.some((x) => x.status === "rejected"));
      setRows(
        result
          .flatMap((x, i) =>
            Array.isArray(x.value)
              ? x.value.map((r) => ({ ...r, channel: sources[i] }))
              : [],
          )
          .sort((a, b) => Date.parse(b.created) - Date.parse(a.created)),
      );
    }
    function refresh() {
      if (!document.hidden) load();
    }
    load();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    window.addEventListener("expert-activity", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("expert-activity", refresh);
    };
  }, [key, version, open]);
  useEffect(() => {
    if (!open) return;
    function outside(e) {
      if (!box.current?.contains(e.target)) show(false);
    }
    function escape(e) {
      if (e.key === "Escape") {
        show(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const unread = rows.filter((r) => !r.read_at);
  async function mark(items) {
    if (!items.length) return;
    wait(true);
    try {
      await Promise.all(
        channels.map((c) => {
          const ids = items.filter((r) => r.channel === c).map((r) => r.id);
          return ids.length ? api.post(urls[c] + "/read", ids) : null;
        }),
      );
      seq.current++;
      const ids = new Set(items.map((r) => r.id));
      setRows((all) =>
        all.map((r) =>
          ids.has(r.id) ? { ...r, read_at: new Date().toISOString() } : r,
        ),
      );
      return true;
    } catch {
      fail(true);
      return false;
    } finally {
      wait(false);
    }
  }
  async function visit(r) {
    if (!r.read_at && !(await mark([r]))) return;
    show(false);
    navigate(
      (r.channel === "ADMIN" ? "/expert-admin" : "/experts") +
        "?" +
        new URLSearchParams({ tab: r.section, target: r.target, event: r.id }),
    );
  }
  return (
    <div ref={box} className="activityBell">
      <button
        ref={trigger}
        className="ab-trigger"
        aria-label={"Thông báo, " + unread.length + " chưa đọc"}
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <Bell size={22} />
        {unread.length > 0 && (
          <b>{unread.length > 99 ? "99+" : unread.length}</b>
        )}
      </button>
      {open && (
        <section className="ab-list" aria-label="Thông báo chuyên gia">
          <header>
            <strong>Thông báo</strong>
            <button
              aria-label="Làm mới thông báo"
              onClick={() => reload((x) => x + 1)}
            >
              <RefreshCw size={16} />
            </button>
            <button aria-label="Đóng thông báo" onClick={() => show(false)}>
              <X size={18} />
            </button>
          </header>
          <div className="ab-filters">
            <button aria-pressed={!unreadOnly} onClick={() => filter(false)}>
              Tất cả
            </button>
            <button aria-pressed={unreadOnly} onClick={() => filter(true)}>
              Chưa đọc ({unread.length})
            </button>
            <button
              disabled={!unread.length || busy}
              onClick={() => mark(unread)}
            >
              <CheckCheck size={17} /> Đọc tất cả
            </button>
          </div>
          {error && (
            <p role="alert">Không thể cập nhật đầy đủ. Vui lòng thử làm mới.</p>
          )}
          {!(unreadOnly ? unread : rows).length && !error && (
            <p>
              {unreadOnly ? "Bạn đã đọc hết thông báo." : "Chưa có thông báo."}
            </p>
          )}
          {(unreadOnly ? unread : rows).map((r) => {
            const Icon =
              {
                materials: BookOpen,
                assign: MessagesSquare,
                questions: MessagesSquare,
                invites: Mail,
              }[r.section] || ClipboardCheck;
            return (
              <button
                className="ab-event"
                data-new={!r.read_at}
                key={r.id}
                disabled={busy}
                onClick={() => visit(r)}
              >
                <Icon size={20} />
                <span>
                  <small>
                    {r.channel === "ADMIN" ? "Quản trị" : "Chuyên gia"} ·{" "}
                    {titles[r.section]}
                  </small>
                  <strong>{r.message}</strong>
                  {r.subject && <span>{r.subject}</span>}
                  {r.detail && <span>{r.detail}</span>}
                  <time>
                    {new Date(r.created).toLocaleString("vi-VN", {
                      timeZone: "Asia/Ho_Chi_Minh",
                    })}{" "}
                    · {r.read_at ? "Đã đọc" : "Chưa đọc"}
                  </time>
                </span>
                <ChevronRight size={16} />
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
