import { useEffect } from "react";
import {
  BookOpen,
  BadgeCheck,
  MessagesSquare,
  LayoutDashboard,
  Users,
  Inbox,
  ClipboardCheck,
} from "lucide-react";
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
  const group = admin
    ? tab === "community"
      ? allowed.includes("assign")
        ? "assign"
        : "materials"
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
    headings[tab === "articles" ? "materials" : tab] || [];
  return (
    <>
      <div className="workspace-tabs">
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
      </div>
      {title && (!admin || tab === "community") && (
        <div
          className={
            "desk-intro" +
            (["work", "questions"].includes(tab) ? " xp-subnav" : "")
          }
        >
          {!["work", "questions"].includes(tab) && (
            <>
              <h1>{title}</h1>
              <p>{description}</p>
            </>
          )}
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
