import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  BadgeCheck,
  MessagesSquare,
  LayoutDashboard,
  Users,
  ArrowRight,
  Inbox,
  ClipboardCheck,
} from "lucide-react";
import UserMenu from "@/shared/components/layout/Header/UserMenu";
import Logo from "@/shared/components/layout/Header/Logo";
import auth from "@/features/auth/services/authService";
import {
  expertOnly,
  hasExpertAccess,
} from "@/features/auth/services/expertAccess";
import api from "@/shared/services/http/axiosClient";
import ActivityBell from "./ActivityBell";
import { fold } from "./search";

const consultation = ["questions", "work", "invites"],
  library = ["materials", "articles"];
const names = {
  profile: "Hồ sơ xác minh",
  materials: "Thư viện",
  questions: "Tư vấn / Hỏi đáp",
  work: "Tổng quan công việc",
  invites: "Xử lý lời mời",
  admin: "Quản trị",
  people: "Danh sách chuyên gia",
  assign: "Phân bổ câu hỏi",
  community: "Duyệt tình huống",
  articles: "Bài viết cộng đồng",
};
const icons = {
  profile: BadgeCheck,
  materials: BookOpen,
  questions: MessagesSquare,
  admin: LayoutDashboard,
  people: Users,
  assign: Inbox,
  community: ClipboardCheck,
};
const headings = {
  admin: [
    "Tổng quan hàng chờ quản trị",
    "Theo dõi hồ sơ, tài liệu và câu hỏi cần xử lý theo nhiệm vụ được giao.",
  ],
  people: [
    "Danh sách chuyên gia",
    "Tra cứu hồ sơ, kiểm tra minh chứng và quản lý trạng thái hoạt động.",
  ],
  assign: [
    "Phân bổ câu hỏi",
    "Chọn chuyên gia phù hợp với chủ đề và kiểm tra người đang phụ trách.",
  ],
  community: [
    "Duyệt tình huống cộng đồng",
    "Kiểm tra nội dung và thông tin nhận diện trước khi công khai.",
  ],
  materials: [
    "Thư viện & Tài liệu thực hành",
    "Quản lý các bài tập thở chuẩn SSCare và tài liệu hướng dẫn dành cho gia đình.",
  ],
  questions: [
    names.questions,
    "Theo dõi câu hỏi từ phụ huynh và phản hồi theo từng lượt tư vấn.",
  ],
  invites: [
    names.invites,
    "Kiểm tra phạm vi dữ liệu và thời hạn chia sẻ trước khi nhận lời đồng hành.",
  ],
  work: [
    names.work,
    "Theo dõi các gia đình đang đồng hành và ưu tiên những việc cần xử lý.",
  ],
};
export function WorkspaceBar({ admin, allowed, tab, go, count }) {
  const user = auth.getCurrentUser();
  const group = admin
    ? tab === "community"
      ? "admin"
      : tab
    : consultation.includes(tab)
      ? "questions"
      : library.includes(tab)
        ? "materials"
        : "profile";
  const sub = admin
    ? []
    : group === "questions"
      ? consultation
      : group === "materials"
        ? library
        : [];
  const [title, description] =
    admin && tab === "materials"
      ? [
          "Duyệt tài liệu thực hành",
          "Xem trước nội dung, nguồn và lịch sử từng phiên bản tài liệu.",
        ]
      : headings[tab === "articles" ? "materials" : tab] || [];
  return (
    <>
      <div className="desk-mast">
        <div className={admin ? "desk-inner admin-inner" : "desk-inner"}>
          <Logo />
          <nav aria-label="Chức năng chuyên gia">
            {(admin
              ? ["admin", "people", "materials", "assign"]
              : ["profile", "materials", "questions"]
            )
              .filter((k) => allowed.includes(k))
              .map((k) => {
                const Icon = icons[k];
                return (
                  <button
                    key={k}
                    aria-current={group === k ? "page" : undefined}
                    onClick={() => go(k)}
                  >
                    <Icon size={18} />
                    {admin && k === "materials"
                      ? "Duyệt tài liệu thực hành"
                      : k === "questions"
                        ? "Tư vấn"
                        : names[k]}
                  </button>
                );
              })}
          </nav>
          <div className="desk-user">
            {!expertOnly(user) && (
              <Link to="/" aria-label="Trang chủ">
                Trang chủ
              </Link>
            )}
            {admin && hasExpertAccess(user) && (
              <Link to="/experts">Chuyên gia</Link>
            )}
            {!admin &&
              user.roles?.some((r) => ["ADMIN", "SUPER_ADMIN"].includes(r)) && (
                <Link to="/expert-admin">Quản trị</Link>
              )}
            <ActivityBell />
            <UserMenu />
          </div>
        </div>
      </div>
      {title && (
        <div className="desk-intro">
          <h1>{title}</h1>
          <p>{description}</p>
          {sub.length > 0 && (
            <nav aria-label="Chuyên mục">
              {sub.map((k) => (
                <button
                  key={k}
                  aria-current={tab === k ? "page" : undefined}
                  onClick={() => go(k)}
                >
                  {k === "materials" ? "Tài liệu & Bài thực hành" : names[k]}
                  {k === "questions" && count > 0 && <b>{count}</b>}
                </button>
              ))}
            </nav>
          )}
        </div>
      )}
    </>
  );
}
export function FocusRecord({ target, eventId }) {
  useEffect(() => {
    if (!target) return;
    const focus = () => {
      const el = Array.from(
        document.querySelectorAll(".desk [data-record]"),
      ).find((n) => n.dataset.record === target);
      if (!el) return false;
      el.classList.add("desk-highlight");
      const detail = el.querySelector(
        ":scope.ex-person > details, :scope.review-row > details",
      );
      if (detail) detail.open = true;
      el.scrollIntoView({ block: "start" });
      return true;
    };
    if (focus()) return;
    const obs = new MutationObserver(() => {
      if (focus()) obs.disconnect();
    });
    obs.observe(document.querySelector(".desk"), {
      childList: true,
      subtree: true,
    });
    const end = setTimeout(() => obs.disconnect(), 12000);
    return () => {
      obs.disconnect();
      clearTimeout(end);
    };
  }, [target, eventId]);
  return null;
}
export function AdminHome({ profiles, items, profile, allowed, go, refresh }) {
  const [content, set] = useState({}),
    [search, query] = useState(""),
    [filter, select] = useState("");
  const can = allowed.includes("materials");
  useEffect(() => {
    if (!can) return;
    let live = true;
    for (const k of ["materials", "community"])
      api
        .get("/admin/experts/" + k)
        .then((list) => {
          if (live) set((prev) => ({ ...prev, [k]: list }));
        })
        .catch(() => {
          if (live) set((prev) => ({ ...prev, [k]: false }));
        });
    return () => {
      live = false;
    };
  }, [can]);
  const groups = [
    [
      "people",
      "Hồ sơ chờ duyệt",
      profiles.filter((p) => p.status === "PENDING"),
      (r) => r.form.name,
      (r) => (r.resubmitted ? "Đã bổ sung" : "Chờ xác minh"),
    ],
    [
      "materials",
      "Tài liệu chờ duyệt",
      content.materials &&
        content.materials.filter((r) => r.state === "PENDING"),
      (r) => r.title,
      (r) => "Phiên bản " + r.version,
    ],
    [
      "community",
      "Tình huống chờ duyệt",
      content.community,
      (r) => r.sign,
      () => "Chờ duyệt",
    ],
    [
      "assign",
      "Câu hỏi chưa phân bổ",
      items.filter((q) => !q.expert),
      (r) => r.sign,
      (r) => r.topic,
    ],
  ].filter(([k]) => allowed.includes(k) && (k !== "people" || profile));
  if (!groups.length)
    return <p>Chưa có nhiệm vụ xử lý. Vui lòng liên hệ Super Admin.</p>;
  const list = groups
    .flatMap(([key, label, rows, title, detail]) =>
      (rows || []).map((r) => ({
        key,
        label,
        id: r.id,
        text: title(r) || label,
        detail: detail(r),
        date: r.submitted || r.created || r.updated,
      })),
    )
    .filter(
      (r) =>
        (!filter || r.key === filter) &&
        fold([r.text, r.detail].join(" ")).includes(fold(search)),
    )
    .sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0));
  return (
    <>
      <div className="desk-cards">
        {groups.map(([k, label, rows]) => {
          const Icon = icons[k];
          return (
            <button key={k} onClick={() => go(k)}>
              <Icon />
              <span>{label}</span>
              <strong>
                {rows === false ? "Lỗi tải" : (rows?.length ?? "…")}
              </strong>
              <small>
                {k === "people"
                  ? rows.filter((r) => r.resubmitted).length + " hồ sơ bổ sung"
                  : "Xem danh sách"}{" "}
                <ArrowRight size={15} />
              </small>
            </button>
          );
        })}
      </div>
      <article className="desk-table">
        <div className="desk-filters">
          <h2>Hàng chờ xử lý</h2>
          <input
            type="search"
            placeholder="Tìm trong hàng chờ"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
          <select
            aria-label="Lọc nhiệm vụ"
            value={filter}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">Tất cả nhiệm vụ</option>
            {groups.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <button onClick={refresh}>Làm mới</button>
        </div>
        {groups.some((g) => g[2] === false) && (
          <p role="alert">Một số nhóm chưa tải được. Vui lòng làm mới.</p>
        )}
        {list.map((r) => (
          <button key={r.key + r.id} onClick={() => go(r.key, r.id)}>
            <strong>{r.text}</strong>
            <span>{r.label}</span>
            <small>{r.detail}</small>
            <time>
              {r.date && new Date(r.date).toLocaleDateString("vi-VN")}
            </time>
            <ArrowRight size={18} />
          </button>
        ))}
        {!list.length && (
          <p>
            {groups.some((g) => g[2] === undefined)
              ? "Đang tải…"
              : "Chưa có mục phù hợp."}
          </p>
        )}
      </article>
    </>
  );
}
