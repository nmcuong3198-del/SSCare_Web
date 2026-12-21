import { useEffect, useRef, useState } from "react";
import { Flag, X } from "lucide-react";
import toast from "react-hot-toast";
import { api, message } from "./libraryApi";
import { LoginLink } from "./parts";
import "./ArticleReport.css";

const reasons = [
  ["CONTENT", "Nội dung vi phạm pháp luật"],
  ["INAPPROPRIATE_CONTENT", "Xâm hại, ảnh hưởng tiêu cực đến trẻ em"],
  ["FRAUD", "Thông tin sai sự thật, lừa đảo"],
  ["VIOLENCE_HATE", "Xúc phạm, quấy rối, kỳ thị"],
  ["PRIVACY", "Xâm phạm quyền riêng tư, quyền sở hữu trí tuệ"],
  ["OTHER", "Quảng cáo, spam"],
  ["CONTENT", "Nội dung ngoài phạm vi lĩnh vực của mạng xã hội"],
  ["OTHER", "Lý do khác"],
];

export default function ArticleReport({ article, member, full = false }) {
  const [open, setOpen] = useState(false);
  const style = full ? "lib-link" : "lib-bookmark lib-flag";
  const content = (
    <>
      <Flag size={18} aria-hidden="true" />
      <span className={full ? undefined : "lib-sr"}>
        {member ? "Báo cáo" : "Đăng nhập để báo cáo"}
      </span>
    </>
  );
  if (!member) return <LoginLink className={style}>{content}</LoginLink>;
  return (
    <>
      <button
        type="button"
        className={style}
        title="Báo cáo vi phạm"
        aria-label={"Báo cáo bài viết: " + article.title}
        onClick={() => setOpen(true)}
      >
        {content}
      </button>
      {open && <ReportDialog article={article} close={() => setOpen(false)} />}
    </>
  );
}

function ReportDialog({ article, close }) {
  const dialog = useRef(null);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [choice, setChoice] = useState(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (choice === null || sending.current) return;
    const [violationType, reason] = reasons[choice];
    const detail = event.currentTarget.elements.detail.value.trim();
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      await api.report({
        articleId: article.id,
        violationType,
        description: "Lý do: " + reason + (detail ? "\n" + detail : ""),
      });
      close();
      toast.success("Ban quản trị SSCare đã ghi nhận báo cáo của bạn.");
    } catch (err) {
      sending.current = false;
      setBusy(false);
      setError(
        err?.response?.status
          ? message(err)
          : "Không thể gửi báo cáo. Vui lòng thử lại.",
      );
    }
  }

  return (
    <dialog
      ref={dialog}
      className="lib-dialog lib-article-report"
      aria-label="Báo cáo vi phạm"
      onCancel={(e) => {
        e.preventDefault();
        if (!sending.current) close();
      }}
    >
      <form onSubmit={submit}>
        <div className="lib-report-heading">
          <h2>Báo cáo vi phạm</h2>
          <button
            type="button"
            aria-label="Đóng"
            disabled={busy}
            onClick={close}
          >
            <X size={22} />
          </button>
        </div>
        <div className="lib-report-target">
          Nội dung bị báo cáo<strong>Bài viết: “{article.title}”</strong>
        </div>
        <fieldset disabled={busy}>
          <legend>Chọn lý do báo cáo</legend>
          {reasons.map(([, label], i) => (
            <label key={label}>
              <input
                type="radio"
                name="reason"
                required
                checked={choice === i}
                onChange={() => setChoice(i)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label>
          Mô tả thêm (không bắt buộc)
          <textarea
            name="detail"
            maxLength={900}
            disabled={busy}
            rows={3}
            placeholder="Nhập mô tả, đường dẫn hoặc thông tin bổ sung..."
          />
        </label>
        <p>
          Ban quản trị SSCare sẽ xem xét báo cáo theo Thỏa thuận cung cấp và sử
          dụng dịch vụ. Thông tin người báo cáo được giữ bí mật với tác giả bài
          viết.
        </p>
        {error && <div role="alert">{error}</div>}
        <button
          className="lib-report-submit"
          disabled={busy || choice === null}
          type="submit"
        >
          {busy ? "Đang gửi…" : "Gửi báo cáo"}
        </button>
      </form>
    </dialog>
  );
}
