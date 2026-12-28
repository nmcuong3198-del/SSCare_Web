import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Contact,
  GraduationCap,
  History,
  ClipboardCheck,
  Eye,
  FileText,
  PauseCircle,
  CheckCircle,
  Award,
  X,
  Pencil,
} from "lucide-react";
import api from "@/shared/services/http/axiosClient";
import auth from "@/features/auth/services/authService";
import "./expertDetail.css";

const root = "/admin/experts/",
  scalesPath = root + "scales";
const statuses = {
  DRAFT: "Bản nháp",
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  RETURNED: "Yêu cầu bổ sung",
  MORE: "Cần bổ sung",
  REJECTED: "Đã từ chối",
  REVOKED: "Đã thu hồi",
  PAUSE: "Đã tạm ngừng",
  RESUME: "Đã khôi phục",
  ENABLE: "Đã bật nhận câu hỏi",
  DISABLE: "Đã tắt nhận câu hỏi",
};
const actions = {
  APPROVED: "Duyệt hồ sơ",
  RETURNED: "Yêu cầu bổ sung",
  REJECTED: "Từ chối",
  MORE: "Yêu cầu bổ sung",
  REVOKED: "Thu hồi quyền",
  PAUSE: "Tạm ngừng hoạt động",
  RESUME: "Khôi phục hoạt động",
  ENABLE: "Bật nhận câu hỏi",
  DISABLE: "Tắt nhận câu hỏi",
};
const sections = [
  "Thông tin cá nhân",
  "Văn bằng",
  "Kinh nghiệm",
  "Đào tạo tham vấn",
  "Thực hành",
  "Trẻ và gia đình",
];
const proofs = {
  TRAINING: ["Chứng chỉ đào tạo tham vấn", sections[3]],
  PRACTICE: ["Thực hành có giám sát hoặc xác nhận công tác", sections[4]],
  FAMILY: ["Làm việc với trẻ hoặc gia đình", sections[5]],
};
function stamp(value) {
  return value
    ? new Date(value).toLocaleString("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "";
}
function Modal({ title, children, close, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="ed-modal"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="ed-row">
        <h2>{title}</h2>
        <button aria-label="Đóng" disabled={busy} onClick={close}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Preview({ file, close }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let live = true,
      url;
    async function read() {
      const data = await api.get(file.path, { responseType: "blob" });
      const bytes = new Uint8Array(await data.slice(0, 5).arrayBuffer());
      const mime =
        String.fromCharCode(...bytes) === "%PDF-"
          ? "application/pdf"
          : bytes[0] === 255 && bytes[1] === 216
            ? "image/jpeg"
            : bytes[0] === 137 && bytes[1] === 80
              ? "image/png"
              : null;
      if (!live) return;
      if (!mime) {
        setSrc(false);
        return;
      }
      url = URL.createObjectURL(data.slice(0, data.size, mime));
      setSrc({ url, mime });
    }
    read().catch(() => {
      if (live) setSrc(false);
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file.path]);
  return (
    <Modal title={file.title} close={close}>
      {src === null ? (
        "Đang tải minh chứng…"
      ) : !src ? (
        "Không mở được minh chứng. Hãy kiểm tra quyền truy cập hoặc tải lại hồ sơ."
      ) : (
        <>
          {src.mime === "application/pdf" ? (
            <iframe title={file.title} src={src.url} />
          ) : (
            <img alt={file.title} src={src.url} />
          )}
          <a download={"minh-chung." + src.mime.split("/")[1]} href={src.url}>
            Tải minh chứng
          </a>
        </>
      )}
    </Modal>
  );
}
function Decision({ p, request, close, save, busy, unchecked }) {
  const { action, scale } = request;
  const [reason, write] = useState(""),
    [confirmed, confirm] = useState(false),
    [section, select] = useState(request.section || ""),
    [error, setError] = useState("");
  const approve = !scale && action === "APPROVED";
  const needs = !!scale || ["RETURNED", "REJECTED", "PAUSE"].includes(action);
  const title = scale && action === "APPROVED" ? "Cấp quyền" : actions[action];
  const blocked =
    approve && (unchecked || p.verification?.issues?.length !== 0);
  async function submit(e) {
    e.preventDefault();
    if (busy || blocked) return;
    const path = scale
      ? scalesPath + "/" + p.id + "/" + encodeURIComponent(scale.code)
      : root + p.id;
    const ok = await save(
      path,
      scale
        ? { rev: scale.rev, decision: action, reason: reason.trim() }
        : {
            revision: p.revision,
            action,
            reason: needs ? reason.trim() : null,
            section: action === "RETURNED" ? section : null,
            confirmed: approve && confirmed,
          },
    );
    if (ok) close(true);
    else
      setError(
        "Chưa lưu được quyết định. Kiểm tra thông tin hoặc tải lại hồ sơ.",
      );
  }
  return (
    <Modal title={title} busy={busy} close={() => close(false)}>
      <form onSubmit={submit}>
        <strong>
          {p.form.name} ·{" "}
          {scale
            ? scale.code + " · Phiên bản " + scale.rev
            : "Phiên bản " + p.revision}
        </strong>
        {action === "PAUSE" && (
          <p>Số ca đồng hành bị ảnh hưởng · {p.affected ?? "Chưa xác định"}</p>
        )}
        {action === "RETURNED" && (
          <label>
            Mục cần bổ sung
            <select
              required
              value={section}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Chọn mục</option>
              {sections.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
        {needs && (
          <label>
            Lý do quyết định
            <textarea
              required
              maxLength={scale ? 1000 : 1950}
              value={reason}
              onChange={(e) => write(e.target.value)}
            />
          </label>
        )}
        {approve &&
          (blocked ? (
            <p role="alert">
              {unchecked
                ? "Hãy đối chiếu và đánh dấu Đạt cho từng minh chứng trước khi duyệt."
                : "Hồ sơ chưa đáp ứng các điều kiện xác minh."}
            </p>
          ) : (
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />{" "}
              Tôi đã đối chiếu thông tin, kinh nghiệm và từng minh chứng với bản
              gốc.
            </label>
          ))}
        {error && <p role="alert">{error}</p>}
        <div className="ed-actions">
          <button type="button" disabled={busy} onClick={() => close(false)}>
            Hủy
          </button>
          <button
            className="ad-primary"
            disabled={
              busy ||
              blocked ||
              (approve && !confirmed) ||
              (needs && !reason.trim()) ||
              (action === "RETURNED" && !section)
            }
          >
            Xác nhận
          </button>
        </div>
      </form>
    </Modal>
  );
}
function Scales({ id, preview, decide, editable }) {
  const [rows, setRows] = useState(null),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    api
      .get(scalesPath)
      .then((data) => {
        if (live) setRows(data.filter((r) => r.expert === id));
      })
      .catch(() => {
        if (live) setRows(false);
      });
    return () => {
      live = false;
    };
  }, [id, attempt]);
  return (
    <section>
      <h2>
        <ClipboardCheck className="ed-yellow" />
        Xác minh Thang đo áp dụng
      </h2>
      <p>
        Quyết định cấp quyền cho từng thang đo độc lập với trạng thái hồ sơ
        chung.
      </p>
      {rows === null ? (
        "Đang tải…"
      ) : !rows ? (
        <button onClick={() => retry((v) => v + 1)}>
          Không tải được thang đo · Thử lại
        </button>
      ) : !rows.length ? (
        <p>Chuyên gia chưa đăng ký thang đo.</p>
      ) : (
        rows.map((r) => {
          const path = scalesPath + "/" + id + "/" + encodeURIComponent(r.code);
          const files = r.history.filter((h) => h.mime);
          const link = (h) => (
            <button
              className="ed-link"
              onClick={() =>
                preview({
                  title: r.code + " · Minh chứng lần " + h.rev,
                  path: path + "/" + h.rev,
                })
              }
            >
              <Eye size={15} />
              Minh chứng v{h.rev}
            </button>
          );
          return (
            <div key={r.code} className="ed-box">
              <div className="ed-row">
                <div>
                  <strong>Thang đo {r.code}</strong>{" "}
                  <span className="ad-badge" data-state={r.state}>
                    {statuses[r.state]}
                  </span>
                  <small>{r.title}</small>
                </div>
                {files.length > 0 && link(files[0])}
              </div>
              <details>
                <summary>Phiên bản {r.rev} · Lịch sử xác minh</summary>
                {r.requirement}
                <br />
                {r.history.map((h) => (
                  <div key={h.rev}>
                    v{h.rev} · {stamp(h.sent)} · {statuses[h.state]} {h.reason}
                    {h.mime && link(h)}
                  </div>
                ))}
              </details>
              {editable && (
                <div className="ed-scale">
                  {(r.state === "APPROVED"
                    ? ["REVOKED"]
                    : r.state === "PENDING"
                      ? ["APPROVED", "MORE", "REJECTED"]
                      : []
                  ).map((a) => (
                    <button
                      key={a}
                      className={
                        a === "APPROVED"
                          ? "ad-primary"
                          : a === "MORE"
                            ? "ed-amber"
                            : "ed-red"
                      }
                      onClick={() => decide({ action: a, scale: r })}
                    >
                      {a === "APPROVED" ? "Cấp quyền" : actions[a]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </section>
  );
}
function PublicInfo({ f, v }) {
  return (
    <section>
      <h2>
        <Contact />
        Thông tin liên hệ & Hồ sơ công khai <small>Mục 1/4</small>
      </h2>
      <div className="ed-box ed-contact">
        <div>
          <small>Email</small>
          {f.email || "—"}
        </div>
        <div>
          <small>Số điện thoại</small>
          {f.phone || "—"}
        </div>
        <div>
          <small>Đơn vị công tác</small>
          {f.workplace || "Chưa cập nhật"}
        </div>
        <div>
          <small>Nhóm tuổi tư vấn</small>
          {f.ages || "—"}
        </div>
        <div>
          <small>Lĩnh vực tư vấn</small>
          {f.focus
            ? f.focus.split(/[,;]/).map((x, i) => (
                <span key={i} className="ad-badge">
                  {x.trim()}
                </span>
              ))
            : "—"}
        </div>
      </div>
      <h3>Giới thiệu bản thân</h3>
      <p>{f.intro || "Chưa cập nhật"}</p>
      <h3>
        Mô tả kinh nghiệm {v?.months != null && " · " + v.months + " tháng"}
      </h3>
      <p>{f.experience || "Chưa cập nhật"}</p>
      {f.periods && (
        <ul>
          {f.periods.split(",").map((x, i) => (
            <li key={i}>{x.replace(":", " – ")}</li>
          ))}
        </ul>
      )}
      <small>
        {f.wants === "on"
          ? "Có đăng ký nhận câu hỏi"
          : "Chưa đăng ký nhận câu hỏi"}{" "}
        ·{" "}
        {f.online === "on"
          ? "Có đăng ký tư vấn trực tuyến"
          : "Chưa đăng ký tư vấn trực tuyến"}
      </small>
    </section>
  );
}
function Timeline({ p }) {
  const history = p.verification?.history || [];
  return (
    <section>
      <h2>
        <History />
        Lịch sử quyết định quản trị
      </h2>
      {!history.length && p.status !== "PENDING" && (
        <p>Chưa có quyết định quản trị.</p>
      )}
      <div className="ed-line">
        {p.status === "PENDING" && (
          <div className="ed-box ed-new">
            <strong>
              {p.resubmitted ? "Chuyên gia nộp bổ sung" : "Hồ sơ chờ duyệt"}
            </strong>
            <small>Cập nhật {stamp(p.updated)}</small>
            <div>
              Phiên bản {p.revision} · {p.form.name}
            </div>
          </div>
        )}
        {history.map((h) => (
          <div key={h.revision} className="ed-box">
            <strong>{statuses[h.decision] || h.decision}</strong>
            <small>{stamp(h.created)}</small>
            <div>
              Phiên bản {h.revision} · {h.actor || "Quản trị viên"}
            </div>
            {h.reason && <p>{h.reason}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
export default function ExpertDetail({
  p,
  profile,
  operations,
  save,
  busy,
  back,
}) {
  const [file, preview] = useState(null),
    [request, decide] = useState(null),
    [marks, mark] = useState({}),
    [epoch, refresh] = useState(0);
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  const crumb = (
    <div className="ed-crumb">
      <button onClick={back}>
        <ArrowLeft size={16} />
        Danh sách chuyên gia
      </button>{" "}
      / <strong>Hồ sơ{p && ": " + p.form.name}</strong>
    </div>
  );
  if (!p)
    return (
      <div className="ed">
        {crumb}
        <section>Hồ sơ không còn khả dụng hoặc bạn không có quyền xem.</section>
      </div>
    );
  const f = p.form,
    v = p.verification,
    base = root + p.id;
  const editable = auth.getCurrentUser()?.id !== p.id;
  const pending = profile && editable && p.status === "PENDING";
  const docs = (v?.proofs || []).map((k) => ({
    key: k,
    title: proofs[k]?.[0] || k,
    section: proofs[k]?.[1],
    path: base + "/proof/" + p.revision + "/" + k,
  }));
  if (p.attached)
    docs.unshift({
      key: "degree",
      title: [f.qualification || "Văn bằng", f.issuer, f.year]
        .filter(Boolean)
        .join(" · "),
      section: "Văn bằng",
      path: base + "/evidence/" + p.revision,
    });
  const action = (a, cls, icon) => (
    <button
      disabled={busy}
      className={cls}
      onClick={() => decide({ action: a })}
    >
      {icon}
      {actions[a]}
    </button>
  );
  return (
    <div className="ed">
      {crumb}
      <section className="ed-hero">
        <div className="ed-identity">
          <div className="ed-photo">
            {p.photo ? (
              <img src={"data:image/jpeg;base64," + p.photo} alt="" />
            ) : (
              (f.name || "?")
                .trim()
                .split(/\s+/)
                .slice(-2)
                .map((t) => t[0])
                .join("")
            )}
            {p.approved && <BadgeCheck size={24} />}
          </div>
          <div>
            <h1 tabIndex={-1} ref={heading}>
              {f.name}
            </h1>
            <span className="ad-badge" data-state={p.status}>
              {statuses[p.status]}
              {profile &&
                " (Phiên bản " +
                  p.revision +
                  (p.resubmitted ? " · Đã bổ sung" : "") +
                  ")"}
            </span>
            {p.approved && (
              <span className="ad-badge">
                {p.active ? "Đang hoạt động" : "Tạm ngừng"}
              </span>
            )}
            <div className="ed-title">
              <Award size={17} />
              {f.title}
              {profile && (
                <span className="ad-badge">
                  {p.package_code === "FREE"
                    ? "Gói Chuyên gia Miễn phí"
                    : "Chưa chọn gói"}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="ed-actions">
          {operations &&
            editable &&
            p.approved &&
            action(
              p.active ? "PAUSE" : "RESUME",
              p.active ? "ed-pause" : "",
              <PauseCircle size={16} />,
            )}
          {pending && (
            <>
              {action("REJECTED", "ed-red", <X size={16} />)}
              {action("RETURNED", "", <Pencil size={15} />)}
              {action("APPROVED", "ad-primary", <CheckCircle size={16} />)}
            </>
          )}
          {operations &&
            editable &&
            p.approved &&
            p.active &&
            action(p.intake ? "DISABLE" : "ENABLE", "")}
        </div>
      </section>
      {p.approved && (
        <div className="ed-meta">
          Bản công khai · {p.public_name} · {p.affected ?? 0} gia đình
        </div>
      )}
      {profile && p.status !== "DRAFT" ? (
        <div className="ed-columns">
          <div>
            <PublicInfo f={f} v={v} />
            <section>
              <h2>
                <GraduationCap />
                Đối chiếu minh chứng trình độ{" "}
                <small>{docs.length} tài liệu</small>
              </h2>
              <p>
                {[
                  f.degree,
                  f.major,
                  f.counselling === "on" && "Bằng thể hiện nội dung tham vấn",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {pending && (
                <small>
                  Đánh dấu Đạt chỉ có hiệu lực trong lần đối chiếu này.
                </small>
              )}
              {!docs.length && <p>Chưa có minh chứng.</p>}
              {docs.map((d) => (
                <div className="ed-box ed-row" key={d.key}>
                  <div>
                    <strong>{d.title}</strong>
                    <br />
                    <button className="ed-link" onClick={() => preview(d)}>
                      <FileText size={15} />
                      Xem minh chứng
                    </button>
                  </div>
                  {pending && (
                    <div className="ed-scale">
                      <button
                        aria-pressed={!!marks[d.key]}
                        className={marks[d.key] ? "ad-primary" : ""}
                        onClick={() =>
                          mark({ ...marks, [d.key]: !marks[d.key] })
                        }
                      >
                        Đạt
                      </button>
                      <button
                        onClick={() => {
                          mark({ ...marks, [d.key]: false });
                          decide({ action: "RETURNED", section: d.section });
                        }}
                      >
                        Cần bổ sung
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {v?.issues?.map((issue) => (
                <p role="alert" key={issue}>
                  {issue}
                </p>
              ))}
              {p.reason && <p>{p.reason}</p>}
            </section>
          </div>
          <div>
            <Scales
              key={epoch}
              id={p.id}
              preview={preview}
              decide={decide}
              editable={editable}
            />
            <Timeline p={p} />
          </div>
        </div>
      ) : (
        <section>
          Chỉ hiển thị thông tin công khai.
          {profile && (
            <Scales
              key={epoch}
              id={p.id}
              preview={preview}
              decide={decide}
              editable={editable}
            />
          )}
        </section>
      )}
      {file && <Preview file={file} close={() => preview(null)} />}
      {request && (
        <Decision
          p={p}
          request={request}
          save={save}
          busy={busy}
          unchecked={docs.some((d) => !marks[d.key])}
          close={(ok) => {
            if (ok && request.scale) refresh((n) => n + 1);
            decide(null);
          }}
        />
      )}
    </div>
  );
}
