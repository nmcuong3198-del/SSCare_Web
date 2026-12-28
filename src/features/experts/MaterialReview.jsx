import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle,
  ChevronRight,
  CirclePause,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Gavel,
  History,
  Info,
  ListChecks,
  Play,
  PlayCircle,
  Shield,
  TriangleAlert,
  UserRound,
  Wind,
  X,
} from "lucide-react";
import api from "@/shared/services/http/axiosClient";
import auth from "@/features/auth/services/authService";
import { Player } from "./Breathing";
import "./materialReview.css";

import {
  materialFormats,
  materialStates,
  materialVersion,
} from "./materialMeta";

const icons = { video: PlayCircle, pdf: FileText, breath: Wind };
const videoId = /^[a-zA-Z0-9_-]{11}$/;
const decisionLabels = {
  APPROVED: "Duyệt phát hành",
  MORE: "Yêu cầu sửa",
  REJECTED: "Từ chối",
  RETIRE: "Ngừng cho chọn mới",
  REVOKED: "Thu hồi khẩn cấp",
};
function stamp(v) {
  return v
    ? new Date(v).toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
}
function Pill({ state, children }) {
  return (
    <span className="ad-badge" data-state={state}>
      {children || materialStates[state]}
    </span>
  );
}
function Video({ row }) {
  const [playing, play] = useState(false);
  const [thumbnailFailed, hideThumbnail] = useState(false);
  if (!videoId.test(row.video || ""))
    return (
      <div className="mr-preview-message">
        <PlayCircle size={38} />
        <p>Liên kết video không còn khả dụng.</p>
      </div>
    );
  return (
    <div className="mr-video">
      {playing ? (
        <iframe
          title={row.title}
          src={
            "https://www.youtube-nocookie.com/embed/" +
            row.video +
            "?autoplay=1"
          }
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <button
          className="mr-play"
          type="button"
          aria-label="Phát video YouTube"
          onClick={() => play(true)}
        >
          {!thumbnailFailed && (
            <img
              src={"https://i.ytimg.com/vi/" + row.video + "/hqdefault.jpg"}
              alt=""
              onError={() => hideThumbnail(true)}
            />
          )}
          <span>
            <Play size={24} fill="currentColor" />
          </span>
          <small>Phát video YouTube</small>
        </button>
      )}
    </div>
  );
}
function Pdf({ row }) {
  const [source, setSource] = useState(null);
  const [retry, refresh] = useState(0);
  useEffect(() => {
    let live = true,
      url;
    async function load() {
      const file = await api.get(
        "/admin/experts/materials/" + row.id + "/pdf",
        { responseType: "blob" },
      );
      const signature = await file.slice(0, 5).text();
      if (signature !== "%PDF-") throw Error("Invalid PDF");
      if (!live) return;
      url = URL.createObjectURL(file.slice(0, file.size, "application/pdf"));
      setSource(url);
    }
    load().catch(() => {
      if (live) setSource(false);
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [row.id, retry]);
  if (!source)
    return (
      <div className="mr-preview-message">
        <FileText size={38} />
        <p>
          {source === null
            ? "Đang tải tài liệu PDF…"
            : "Không mở được PDF. Vui lòng thử lại."}
        </p>
        {source === false && (
          <button
            type="button"
            onClick={() => {
              setSource(null);
              refresh((x) => x + 1);
            }}
          >
            Tải lại PDF
          </button>
        )}
      </div>
    );
  return (
    <div className="mr-pdf">
      <div className="mr-pdf-tools">
        <span>
          <FileText size={16} />
          Tài liệu PDF
        </span>
        <div>
          <a href={source} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} /> Mở PDF
          </a>
          <a href={source} download="practice.pdf">
            <Download size={14} /> Tải PDF
          </a>
        </div>
      </div>
      {navigator.pdfViewerEnabled === false ? (
        <div className="mr-preview-message">
          <FileText size={38} />
          <p>Trình duyệt không hỗ trợ xem PDF ngay tại đây.</p>
          <a
            className="mr-open-pdf"
            href={source}
            target="_blank"
            rel="noopener noreferrer"
          >
            Mở PDF <ExternalLink size={15} />
          </a>
        </div>
      ) : (
        <iframe title={row.title} src={source} />
      )}
    </div>
  );
}
function DecisionDialog({
  row,
  action,
  initialReason,
  busy,
  save,
  close,
  changeReason,
}) {
  const ref = useRef(null);
  const [reason, update] = useState(initialReason);
  const [error, setError] = useState(false);
  const postRelease = action === "RETIRE" || action === "REVOKED";
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  async function submit(e) {
    e.preventDefault();
    const note =
      reason.trim() || (action === "APPROVED" ? "Đạt yêu cầu kiểm duyệt." : "");
    if (busy || !note) return;
    setError(false);
    const ok = await save("/" + row.id, {
      version: row.version,
      action,
      reason: note,
    });
    if (ok) {
      changeReason("");
      close();
    } else setError(true);
  }
  return (
    <dialog
      ref={ref}
      className="mr-dialog"
      aria-labelledby="mr-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <div className="mr-dialog-head">
          <h2 id="mr-dialog-title">{decisionLabels[action]}</h2>
          <button
            type="button"
            disabled={busy}
            aria-label="Đóng"
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>
        <p>
          <strong>{row.title}</strong> · {materialVersion(row)}
        </p>
        {postRelease && (
          <p
            className={action === "REVOKED" ? "mr-alert mr-danger" : "mr-alert"}
          >
            {action === "REVOKED"
              ? "Gia đình sẽ không mở được tài liệu đã giao. Kết quả đã ghi được giữ lại."
              : "Không thể chọn tài liệu này cho kế hoạch mới. Các lượt đã giao vẫn được mở tài liệu."}
          </p>
        )}
        <label>
          Lý do / Ghi chú cho tác giả
          {action !== "APPROVED" ? " (bắt buộc)" : ""}
          <textarea
            value={reason}
            onChange={(e) => update(e.target.value)}
            maxLength={1000}
            required={action !== "APPROVED"}
            disabled={busy}
            placeholder={
              action === "APPROVED"
                ? "Đạt yêu cầu kiểm duyệt."
                : "Nhập lý do xử lý tài liệu…"
            }
          />
        </label>
        {error && (
          <p role="alert">
            Chưa lưu được quyết định. Kiểm tra thông tin hoặc tải lại tài liệu.
          </p>
        )}
        <div className="mr-confirm-actions">
          <button type="button" disabled={busy} onClick={close}>
            Hủy
          </button>
          <button
            className={
              action === "REVOKED" || action === "REJECTED"
                ? "mr-red"
                : "ad-primary"
            }
            disabled={busy || (action !== "APPROVED" && !reason.trim())}
          >
            {busy ? "Đang xử lý…" : "Xác nhận"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
function HistoryPanel({ row, rows }) {
  const versions = row.series
    ? rows.filter((r) => r.series === row.series && r.version <= row.version)
    : [row];
  const events = versions
    .flatMap((r) =>
      [
        r.submitted && {
          key: r.id + "-submitted",
          time: r.submitted,
          state: "SUBMITTED",
          title:
            (r.author_name ? "Chuyên gia " + r.author_name : "Chuyên gia") +
            " gửi duyệt " +
            materialVersion(r),
        },
        r.reviewed && {
          key: r.id + "-reviewed",
          time: r.reviewed,
          state: r.state,
          title:
            (materialStates[r.state] || "Đã xử lý") +
            " · " +
            materialVersion(r),
          reason: r.reason,
          actor: r.reviewer_name,
        },
        r.retired_at && {
          key: r.id + "-retired",
          time: r.retired_at,
          state: "RETIRE",
          title: "Ngừng chọn mới · " + materialVersion(r),
          reason: r.retirement_reason,
          actor: r.retired_by_name,
        },
      ].filter(Boolean),
    )
    .sort((a, b) => new Date(b.time) - new Date(a.time));
  return (
    <section className="mr-panel">
      <h2>
        Lịch sử xử lý <History size={19} />
      </h2>
      {row.kind === "breath" ? (
        <p className="mr-muted">
          Bài thở tích hợp sẵn không có lịch sử kiểm duyệt tài liệu.
        </p>
      ) : (
        <>
          {row.state === "PENDING" && (
            <div className="mr-current">
              <Clock size={15} />
              Đang chờ kiểm duyệt
            </div>
          )}
          {events.length ? (
            <ol className="mr-timeline">
              {events.map((e) => (
                <li key={e.key} data-state={e.state}>
                  <strong>{e.title}</strong>
                  <small>
                    {stamp(e.time)}
                    {e.actor ? " · " + e.actor : ""}
                  </small>
                  {e.reason && <p>{e.reason}</p>}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mr-muted">Chưa có lịch sử xử lý.</p>
          )}
        </>
      )}
    </section>
  );
}
function Controls({ row, busy, save }) {
  const [reason, write] = useState("");
  const [action, choose] = useState("");
  const integrated = row.kind === "breath";
  const user = auth.getCurrentUser();
  const own = row.mine || Boolean(user?.id && row.author === user.id);
  const pending = row.state === "PENDING" && !integrated;
  const approved = row.state === "APPROVED" && !integrated;
  const controlsAvailable = approved && !own;
  return (
    <>
      <section className="mr-panel mr-decision">
        <h2>
          Quyết định kiểm duyệt <Gavel size={19} />
        </h2>
        {pending && !own ? (
          <>
            <label htmlFor="mr-reason">
              Lý do / Ghi chú cho tác giả{" "}
              <small>(bắt buộc khi yêu cầu sửa hoặc từ chối)</small>
            </label>
            <textarea
              id="mr-reason"
              maxLength={1000}
              rows={4}
              placeholder="Nhập nhận xét chi tiết về nội dung chuyên môn, chất lượng video hoặc hướng dẫn thực hành..."
              value={reason}
              onChange={(e) => write(e.target.value)}
              disabled={busy}
            />
            <div className="mr-decision-buttons">
              <button
                className="ad-primary"
                type="button"
                disabled={busy}
                onClick={() => choose("APPROVED")}
              >
                <CheckCircle size={17} />
                Duyệt phát hành
              </button>
              <button
                className="mr-yellow"
                type="button"
                disabled={busy}
                onClick={() => choose("MORE")}
              >
                <ListChecks size={16} />
                Yêu cầu sửa
              </button>
              <button
                className="mr-red"
                type="button"
                disabled={busy}
                onClick={() => choose("REJECTED")}
              >
                <X size={17} />
                Từ chối
              </button>
            </div>
          </>
        ) : (
          <p className="mr-muted">
            {integrated
              ? "Đây là bài thở tích hợp sẵn của SSCare. Có thể tập thử ở phần nội dung."
              : own
                ? "Bạn không thể tự kiểm duyệt tài liệu của mình."
                : approved
                  ? "Phiên bản này đã được duyệt phát hành."
                  : row.state === "REVOKED"
                    ? "Tài liệu này đã bị thu hồi."
                    : "Phiên bản này đã được xử lý."}
          </p>
        )}
        {row.reason && (
          <div className="mr-note">
            <strong>Ghi chú kiểm duyệt</strong>
            <p>{row.reason}</p>
          </div>
        )}
      </section>
      <section className="mr-panel mr-control">
        <h2>
          Kiểm soát sau phát hành <Shield size={19} />
        </h2>
        <p className="mr-muted">
          {integrated
            ? "Không áp dụng với bài thở tích hợp."
            : approved
              ? "Các tùy chọn can thiệp nhanh khi tài liệu đã được đưa vào sử dụng trong kế hoạch hỗ trợ."
              : "Chỉ áp dụng sau khi tài liệu được duyệt phát hành."}
        </p>
        {!integrated && (
          <>
            <button
              className="mr-stop"
              type="button"
              disabled={busy || !controlsAvailable || !!row.retired_at}
              onClick={() => choose("RETIRE")}
            >
              <CirclePause size={17} />
              <span>
                {row.retired_at ? "Đã ngừng chọn mới" : "Ngừng cho chọn mới"}
              </span>
              <ChevronRight size={15} />
            </button>
            <button
              className="mr-revoke"
              type="button"
              disabled={busy || !controlsAvailable}
              onClick={() => choose("REVOKED")}
            >
              <TriangleAlert size={17} />
              <span>
                {row.state === "REVOKED" ? "Đã thu hồi" : "Thu hồi khẩn cấp"}
              </span>
              <ChevronRight size={15} />
            </button>
          </>
        )}
        {row.retired_at && (
          <div className="mr-note">
            {stamp(row.retired_at)}
            <p>{row.retirement_reason}</p>
          </div>
        )}
      </section>
      {action && (
        <DecisionDialog
          row={row}
          action={action}
          initialReason={reason}
          busy={busy}
          save={save}
          close={() => choose("")}
          changeReason={write}
        />
      )}
    </>
  );
}
export default function MaterialReview({
  row,
  rows,
  pending,
  failed,
  busy,
  save,
  back,
  refresh,
}) {
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  const crumb = (
    <div className="mr-crumb">
      <button type="button" onClick={back}>
        <ArrowLeft size={15} />
        Kho Tài liệu thực hành
      </button>
      <span>/</span>
      <strong>Chi tiết kiểm duyệt</strong>
    </div>
  );
  if (!row)
    return (
      <div className="mr-review">
        {crumb}
        <section className="mr-panel">
          <p>
            {pending
              ? "Đang tải tài liệu…"
              : failed
                ? "Chưa tải được tài liệu."
                : "Tài liệu không còn khả dụng hoặc bạn không có quyền xem."}
          </p>
          {failed && (
            <button disabled={busy} type="button" onClick={refresh}>
              Thử lại
            </button>
          )}
        </section>
      </div>
    );
  const integrated = row.kind === "breath",
    video = row.kind === "video",
    Icon = icons[row.kind];
  const validVideo = videoId.test(row.video || "");
  return (
    <div className="mr-review">
      {crumb}
      <section className="mr-panel mr-hero">
        <div>
          <div className="mr-pills">
            <Pill state={row.kind}>
              <Icon size={15} />
              {materialFormats[row.kind]}
            </Pill>
            {materialVersion(row) !== "—" && (
              <Pill state="pdf">Phiên bản {materialVersion(row)}</Pill>
            )}
            <Pill state={row.display}>
              {integrated ? "Đã phát hành" : materialStates[row.display]}
            </Pill>
          </div>
          <h1 ref={heading} tabIndex={-1}>
            {row.title}
          </h1>
        </div>
        <div className="mr-plan-count">
          <ClipboardCheck size={19} />
          <span>
            Số kế hoạch đang dùng <b>{row.plans ?? "—"}</b>
          </span>
        </div>
      </section>
      <div className="mr-columns">
        <section className="mr-panel mr-content">
          {row.state === "REVOKED" ? (
            <div className="mr-preview-message">
              <TriangleAlert size={38} />
              <p>Tài liệu đã thu hồi. Nội dung không còn khả dụng.</p>
            </div>
          ) : integrated ? (
            <div className="mr-player">
              <Player item={row} />
            </div>
          ) : video ? (
            <Video key={row.id + row.video} row={row} />
          ) : (
            <Pdf key={row.id} row={row} />
          )}
          <div className="mr-content-body">
            <div className="mr-data">
              <div>
                <small>
                  {video ? "Nguồn liên kết YouTube" : "Tác giả / Nguồn"}
                </small>
                {video && validVideo ? (
                  <a
                    href={"https://youtu.be/" + row.video}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    https://youtu.be/{row.video} <ExternalLink size={13} />
                  </a>
                ) : (
                  <strong>
                    {integrated
                      ? "Kho dùng chung SSCare"
                      : row.author_name || row.source || "—"}
                  </strong>
                )}
              </div>
              <div>
                <small>
                  {integrated ? "Loại nội dung" : "Đối tượng phù hợp"}
                </small>
                <Pill>
                  <UserRound size={14} />
                  {integrated
                    ? "Bài thở tích hợp"
                    : row.audience || "Chưa cập nhật"}
                </Pill>
              </div>
              {!integrated && video && (
                <div className="mr-source">
                  <small>Tác giả / Nguồn</small>
                  {[row.author_name, row.source].filter(Boolean).join(" · ") ||
                    "—"}
                </div>
              )}
            </div>
            <div className="mr-instruction">
              <h2>
                <ListChecks size={21} />
                Hướng dẫn thực hành cho gia đình
              </h2>
              <div className="mr-note">
                {integrated
                  ? row.hint
                  : row.instruction || "Chưa có hướng dẫn."}
              </div>
            </div>
            {!integrated && row.shared && (
              <p className="mr-sharing">
                <Info size={15} />
                Tài liệu được đăng ký dùng chung trong kho chuyên gia.
              </p>
            )}
          </div>
        </section>
        <div className="mr-side">
          <Controls row={row} busy={busy} save={save} />
          <HistoryPanel row={row} rows={rows} />
        </div>
      </div>
    </div>
  );
}
