import {
  CalendarDays,
  Users,
  ListChecks,
  ShieldCheck,
  FilePenLine,
  Flag,
  ArrowLeftRight,
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  LockKeyhole,
  Share2,
  Clock,
  RefreshCw,
  ClipboardCheck,
  Image,
  Inbox,
  MessagesSquare,
} from "lucide-react";
import { fold } from "./search";
import ReferenceShelf from "./ReferenceShelf";
import Materials from "./Materials";
import Breathing from "./Breathing";
import CaseReport from "./CaseReport";
import ScaleOrders from "./ScaleOrders";
import CaseExchange from "./CaseExchange";
import { useEffect, useId, useRef, useState } from "react";
import api from "@/shared/services/http/axiosClient";
import toast from "react-hot-toast";
import "./casework.css";

const root = "/v1/experts";
const names = {
  CARD: "Thông tin nội bộ",
  NOTE: "Ghi chú riêng",
  VISIT: "Buổi tư vấn",
  PLAN: "Kế hoạch và mục tiêu",
  TASK: "Hành động",
};
const labels = {
  material: "Mã phiên bản tài liệu",
  exercise: "Bài thở (mã phiên bản)",
  flag: "Phân loại",
  reason: "Lý do cần lưu ý",
  alias: "Tên gọi khác",
  city: "Tỉnh / thành phố",
  address: "Địa chỉ",
  email: "Email liên hệ",
  phone: "Điện thoại",
  text: "Nội dung ghi chú",
  occurred: "Ngày tư vấn",
  people: "Người tham gia",
  summary: "Tóm tắt trao đổi",
  observation: "Quan sát",
  proposal: "Kế hoạch dự kiến",
  next: "Lịch tới (giờ Việt Nam)",
  message: "Lời nhắn kèm lịch",
  title: "Tên",
  goal: "Mục tiêu",
  observe: "Nội dung cần quan sát",
  method: "Cách ghi",
  unit: "Đơn vị",
  criteria: "Tiêu chí / quy tắc tổng hợp",
  effective: "Ngày hiệu lực",
  advice: "Lời dặn",
  performer: "Người thực hiện",
  instruction: "Hướng dẫn",
  mode: "Ghi kết quả",
  frequency: "Lịch",
  start: "Bắt đầu từ",
  end: "Kết thúc",
  time: "Giờ Việt Nam",
  days: "Thứ trong tuần",
};
const fields = {
  CARD: ["reason", "alias", "city", "address", "email", "phone"],
  NOTE: ["text"],
  VISIT: [
    "occurred",
    "people",
    "summary",
    "observation",
    "proposal",
    "next",
    "message",
  ],
  PLAN: [
    "title",
    "goal",
    "observe",
    "method",
    "unit",
    "criteria",
    "effective",
    "advice",
  ],
  TASK: [
    "title",
    "instruction",
    "performer",
    "mode",
    "frequency",
    "start",
    "end",
    "time",
    "days",
  ],
};
const choices = {
  flag: {
    NONE: "Chưa phân loại",
    ROUTINE: "Theo dõi thường lệ",
    ATTENTION: "Cần chú ý thêm",
    PRIORITY: "Ưu tiên hỗ trợ",
  },
  method: {
    COUNT: "Số lần",
    DURATION: "Thời lượng",
    CHOICE: "Mô tả hành vi",
    CONFIRM: "Chuyên gia xác nhận",
  },
  performer: { PARENT: "Phụ huynh", CHILD: "Con", BOTH: "Cùng thực hiện" },
  mode: { FULL: "Đã làm / Một phần / Chưa làm", BINARY: "Đã làm / Chưa làm" },
  frequency: {
    ONCE: "Một lần",
    DAILY: "Hằng ngày",
    WEEKLY: "Theo thứ",
    EVENT: "Khi phát sinh",
  },
};
const flagOptions = ["ROUTINE", "ATTENTION", "PRIORITY"];
const flagTone = {
  NONE: "neutral",
  ROUTINE: "blue",
  ATTENTION: "amber",
  PRIORITY: "red",
};
const requiresFlagReason = (flag) => ["ATTENTION", "PRIORITY"].includes(flag);
const statuses = {
  DRAFT: "Nháp",
  LIVE: "Đã phát hành",
  STOPPED: "Đã ngừng",
  DONE: "Đã làm",
  PART: "Làm một phần",
  NO: "Chưa làm",
};
const tabNames = [
  "Tổng quan ca",
  "Diễn biến",
  "Kế hoạch",
  "Lượt và lịch sử",
  "Trao đổi và quan sát",
  "Báo cáo",
];
const stamp = (d) =>
  new Date(d).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
const weekday = (n) => (n === 7 ? "CN" : "T" + (n + 1));
function Summary({ body }) {
  return (
    <dl>
      {Object.entries(body)
        .filter(([k, v]) => labels[k] && v && (!Array.isArray(v) || v.length))
        .map(([k, v]) => (
          <div key={k}>
            <dt>{labels[k]}</dt>
            <dd>
              {Array.isArray(v)
                ? v.map(weekday).join(", ")
                : choices[k]?.[v] || String(v)}
            </dd>
          </div>
        ))}
    </dl>
  );
}
function Editor({ item, commit, cancel }) {
  const [body, set] = useState(() => ({
    ...(item.kind === "CARD" ? { flag: "NONE" } : {}),
    ...Object.fromEntries(
      fields[item.kind]
        .filter((k) => choices[k])
        .map((k) => [k, Object.keys(choices[k])[0]]),
    ),
    ...item.body,
  }));
  const [preview, show] = useState(false);
  const change = (k, v) => set((old) => ({ ...old, [k]: v }));
  const internal = ["CARD", "NOTE"].includes(item.kind);
  const changing = item.kind === "TASK" && item.state === "LIVE";
  const visible = fields[item.kind].filter(
    (k) =>
      (!changing ||
        ["frequency", "start", "end", "time", "days"].includes(k)) &&
      (k !== "days" || body.frequency === "WEEKLY") &&
      (k !== "end" || body.frequency !== "ONCE") &&
      (k !== "time" || body.frequency !== "EVENT"),
  );
  const cleaned = { ...body };
  if (cleaned.frequency !== "WEEKLY") delete cleaned.days;
  if (cleaned.frequency === "ONCE") delete cleaned.end;
  if (cleaned.frequency === "EVENT") delete cleaned.time;
  const payload = { ...item, body: cleaned };
  const submit = (e) => {
    e.preventDefault();
    if (internal || e.nativeEvent.submitter?.value === "draft")
      return commit("SAVE", payload);
    if (!preview) return show(true);
    commit(changing ? "RESCHEDULE" : "PUBLISH", payload);
  };
  return (
    <form className="cw-editor" onSubmit={submit}>
      <h3>{changing ? "Đổi lịch từ ngày áp dụng" : names[item.kind]}</h3>
      {item.kind === "VISIT" && (
        <p>
          Chỉ lịch tới và lời nhắn kèm lịch được chia sẻ với gia đình khi công
          bố.
        </p>
      )}
      {changing && (
        <p>
          Lượt đã ghi kết quả được giữ nguyên. Lượt chưa thực hiện từ ngày mới
          sẽ được thay thế.
        </p>
      )}
      {item.kind === "TASK" && !changing && !preview && (
        <Breathing
          value={body.exercise}
          onPick={(id) =>
            set((old) => ({
              ...old,
              exercise: id,
              material: id ? "" : old.material,
            }))
          }
        />
      )}
      {item.kind === "TASK" && !changing && !preview && (
        <Materials
          value={body.material}
          onPick={(id) =>
            set((old) => ({
              ...old,
              material: id,
              exercise: id ? "" : old.exercise,
            }))
          }
        />
      )}
      {preview ? (
        <Summary body={cleaned} />
      ) : (
        <div className="exgrid">
          {visible.map((k) => {
            const props = {
              value: body[k] ?? "",
              onChange: (e) => change(k, e.target.value),
              name: k,
              required:
                [
                  "title",
                  "text",
                  "goal",
                  "observe",
                  "effective",
                  "start",
                  "instruction",
                  "people",
                  "summary",
                  "occurred",
                ].includes(k) ||
                (k === "reason" && requiresFlagReason(body.flag)) ||
                (["unit", "criteria"].includes(k) && body.method !== "CONFIRM"),
            };
            if (k === "days")
              return (
                <div key={k}>
                  {labels.days}
                  <div className="cw-days">
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <label key={n}>
                        <input
                          type="checkbox"
                          checked={(body.days || []).includes(n)}
                          onChange={(e) =>
                            change(
                              k,
                              e.target.checked
                                ? [...(body.days || []), n]
                                : (body.days || []).filter((day) => day !== n),
                            )
                          }
                        />
                        {weekday(n)}
                      </label>
                    ))}
                  </div>
                </div>
              );
            return (
              <label key={k}>
                {labels[k]}
                {props.required ? " *" : ""}
                {choices[k] ? (
                  <select {...props}>
                    {Object.entries(choices[k]).map(([val, text]) => (
                      <option key={val} value={val}>
                        {text}
                      </option>
                    ))}
                  </select>
                ) : [
                    "text",
                    "summary",
                    "proposal",
                    "observation",
                    "advice",
                    "instruction",
                    "criteria",
                  ].includes(k) ? (
                  <textarea {...props} maxLength={3000} />
                ) : (
                  <input
                    {...props}
                    maxLength={500}
                    type={
                      ["effective", "start", "end", "occurred"].includes(k)
                        ? "date"
                        : k === "next"
                          ? "datetime-local"
                          : k === "time"
                            ? "time"
                            : k === "email"
                              ? "email"
                              : "text"
                    }
                  />
                )}
              </label>
            );
          })}
        </div>
      )}
      <button className="primary">
        {internal
          ? "Lưu nội bộ"
          : preview
            ? changing
              ? "Áp dụng lịch"
              : "Phát hành"
            : "Xem trước"}
      </button>
      {!internal && !changing && (
        <button value="draft" formNoValidate>
          Lưu nháp
        </button>
      )}
      {preview && (
        <button type="button" onClick={() => show(false)}>
          Chỉnh sửa
        </button>
      )}
      <button type="button" onClick={cancel}>
        Hủy
      </button>
    </form>
  );
}
const scopeNames = {
  CHECKIN: "Cảm xúc",
  MEASURE: "Số đo",
  ACTION: "Hành động",
  NOTE: "Ghi chú",
  MEDIA: "Ảnh/video",
  SCALE: "Thang đo",
  REPORT: "Báo cáo",
};
const initials = (name) =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
const dateLabel = (value) =>
  value ? String(value).slice(0, 10).split("-").reverse().join("/") : "—";
const caseStage = (value) =>
  value === "WAIT_PLAN" ? "Chờ kế hoạch" : "Đang đồng hành";
function Avatar({ name, index = 0 }) {
  return (
    <span className="xp-avatar" data-variant={index % 3}>
      {initials(name)}
    </span>
  );
}
function PublishedGuidance({ info, refresh }) {
  const [data, setData] = useState(null),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    [reload, bump] = useState(0);
  useEffect(() => {
    let live = true;
    api
      .get(root + "/cases")
      .then((rows) => {
        if (live) {
          setData(rows.find((r) => r.id === info.id && r.nickname));
          setFailed(false);
        }
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [info.id, reload]);
  async function publish(e) {
    e.preventDefault();
    const body = new FormData(e.currentTarget).get("body").trim();
    if (
      !body ||
      busy ||
      !data ||
      !window.confirm("Phát hành lời dặn cho gia đình?")
    )
      return;
    setBusy(true);
    try {
      await api.post(root + "/care/" + info.id + "/PUBLISH", {
        revision: info.revision,
        body,
        requestId: crypto.randomUUID(),
      });
      toast.success("Đã phát hành lời dặn");
      window.dispatchEvent(new Event("expert-activity"));
      refresh();
    } catch {
      toast.error("Không phát hành được. Kiểm tra quyền và phiên bản dữ liệu.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="xp-guidance">
      {failed ? (
        <button onClick={() => bump((x) => x + 1)}>
          Không tải được lời dặn · Thử lại
        </button>
      ) : data === null ? (
        <p>Đang tải lời dặn…</p>
      ) : !data ? (
        <p>Không còn quyền xem lời dặn.</p>
      ) : (
        <>
          <h3>Lời dặn đã phát hành</h3>
          {data.guidance ? (
            <p className="xp-inset xp-story">{data.guidance}</p>
          ) : (
            <p>Chưa có lời dặn đã phát hành.</p>
          )}
          <form onSubmit={publish}>
            <label>
              Lời dặn cho gia đình
              <textarea required name="body" maxLength={4000} />
            </label>
            <button className="primary" disabled={busy}>
              Phát hành lời dặn
            </button>
          </form>
        </>
      )}
    </div>
  );
}
function CaseFlagMenu({ card, disabled, onSave }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState("");
  const [reason, setReason] = useState("");
  const wrapper = useRef(null);
  const toggle = useRef(null);
  const reasonInput = useRef(null);
  const popupId = useId();
  const flag = card?.body?.flag || "NONE";

  function close(restoreFocus = false) {
    setOpen(false);
    setPending("");
    if (restoreFocus) toggle.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!wrapper.current?.contains(event.target)) {
        setOpen(false);
        setPending("");
      }
    }
    function escape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        setPending("");
        toggle.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  useEffect(() => {
    if (pending) reasonInput.current?.focus();
  }, [pending]);

  async function choose(value, note = card?.body?.reason || "") {
    if (value === flag) {
      close(true);
      return;
    }
    if (requiresFlagReason(value) && !note.trim()) {
      setPending(value);
      setReason("");
      return;
    }
    const saved = await onSave(value, note);
    if (saved) close();
  }

  return (
    <div className="xp-flag-control" ref={wrapper}>
      <span
        className="xp-pill xp-case-flag"
        data-tone={flagTone[flag] || "neutral"}
      >
        <Flag size={14} aria-hidden="true" />
        {choices.flag[flag] || choices.flag.NONE}
      </span>
      <div className="xp-flag-anchor">
        <button
          type="button"
          ref={toggle}
          disabled={disabled}
          className="xp-outline"
          aria-expanded={open}
          aria-controls={open ? popupId : undefined}
          onClick={() => {
            if (open) close();
            else setOpen(true);
          }}
        >
          <ArrowLeftRight size={15} aria-hidden="true" /> Đổi cờ
        </button>
        {open && (
          <div
            id={popupId}
            className="xp-flag-dropdown"
            role="group"
            aria-label="Cờ tình trạng"
          >
            {flagOptions.map((value) => (
              <button
                key={value}
                type="button"
                className="xp-flag-option"
                data-tone={flagTone[value]}
                aria-pressed={value === flag}
                onClick={() => choose(value)}
              >
                <span className="xp-flag-dot" aria-hidden="true" />
                {choices.flag[value]}
              </button>
            ))}
            {pending && (
              <form
                className="xp-flag-reason"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (reason.trim()) choose(pending, reason.trim());
                }}
              >
                <label>
                  Lý do ({choices.flag[pending]}) *
                  <textarea
                    ref={reasonInput}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    required
                    maxLength={500}
                    rows={3}
                  />
                </label>
                <div className="xp-flag-actions">
                  <button
                    type="button"
                    className="xp-outline"
                    onClick={() => setPending("")}
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="primary"
                    disabled={!reason.trim()}
                  >
                    Lưu cờ
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function CaseDetail({
  detail,
  tab,
  setTab,
  refresh,
  period,
  onPeriod,
  focusSection,
}) {
  useEffect(() => {
    if (focusSection)
      document.getElementById(focusSection)?.scrollIntoView({ block: "start" });
  }, [focusSection]);
  const [editing, edit] = useState(null),
    [busy, wait] = useState(false),
    [noteTab, setNoteTab] = useState("private");
  const info = detail.case;
  const canAssign = info.groups_allowed.includes("ACTION");
  const list = (k) => detail.records.filter((r) => r.kind === k);
  const begin = (kind, body = {}, parent_id = null) =>
    edit({ kind, body, parent_id, id: crypto.randomUUID(), rev: 0 });
  async function commit(op, item) {
    if (busy) return;
    if (
      ["DELETE", "STOP"].includes(op) &&
      !window.confirm(
        op === "STOP" ? "Ngừng giao việc và giữ lịch sử?" : "Xóa bản ghi này?",
      )
    )
      return;
    wait(true);
    try {
      await api.post(root + "/work/" + info.id + "/" + op, {
        id: item.id,
        grant: info.revision,
        kind: item.kind,
        rev: item.rev,
        body: item.body,
        parent: item.parent_id,
        due: item.due,
        time: item.time,
      });
      toast.success("Đã lưu");
      window.dispatchEvent(new Event("expert-activity"));
      edit(null);
      refresh();
      return true;
    } catch {
      toast.error("Chưa lưu được. Kiểm tra quyền, lịch và phiên bản dữ liệu.");
      return false;
    } finally {
      wait(false);
    }
  }
  function record(r) {
    const privateItem = ["CARD", "NOTE"].includes(r.kind);
    return (
      <article key={r.id}>
        <h3>
          {r.body.title || names[r.kind]} ·{" "}
          {privateItem ? "Nội bộ" : statuses[r.state]}
        </h3>
        <small>
          Ghi lúc {stamp(r.changed)} · Phiên bản {r.rev}
        </small>
        <Summary body={r.body} />
        {(privateItem || r.state === "DRAFT") && (
          <button onClick={() => edit(r)}>Chỉnh sửa</button>
        )}
        {(r.kind === "NOTE" || r.state === "DRAFT") && (
          <button onClick={() => commit("DELETE", r)}>Xóa</button>
        )}
        {r.kind === "VISIT" && r.body.proposal && (
          <button
            onClick={() => {
              setTab(2);
              begin("PLAN", { goal: r.body.proposal });
            }}
          >
            Tạo kế hoạch từ dự kiến
          </button>
        )}
        {r.kind === "PLAN" && r.state === "LIVE" && (
          <>
            {info.groups_allowed.includes("CHECKIN") && (
              <details>
                <summary>Đổi tiêu chí quan sát</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const criteria = new FormData(e.currentTarget)
                      .get("criteria")
                      .trim();
                    if (
                      criteria &&
                      window.confirm(
                        "Áp dụng từ hôm nay và giữ nguyên các quan sát đã lưu?",
                      )
                    )
                      commit("CRITERION", { ...r, body: { criteria } });
                  }}
                >
                  <textarea
                    required
                    maxLength={1000}
                    name="criteria"
                    defaultValue={r.body.criteria || ""}
                  />
                  <button type="submit">Phát hành tiêu chí mới</button>
                </form>
              </details>
            )}
            {canAssign ? (
              <button
                onClick={() => begin("TASK", { start: r.body.effective }, r.id)}
              >
                Thêm hành động
              </button>
            ) : (
              <p>Chưa được chia sẻ quyền Hành động.</p>
            )}
            {list("TASK")
              .filter((t) => t.parent_id === r.id)
              .map(record)}
          </>
        )}
        {r.kind === "TASK" && r.state === "LIVE" && (
          <>
            {canAssign &&
              (detail.replacements?.includes(r.id) ? (
                <section className="cw-replace">
                  <strong>Tài liệu đã thu hồi</strong>
                  <p>
                    Chọn bản đã duyệt cho các lượt chưa ghi kết quả. Các lượt đã
                    ghi vẫn giữ lịch sử.
                  </p>
                  <Materials
                    onPick={(id, title, version) => {
                      if (
                        id &&
                        window.confirm(
                          "Thay bằng “" +
                            title +
                            "” · v" +
                            version +
                            " cho các lượt chưa ghi kết quả?",
                        )
                      )
                        commit("REPLACE_MATERIAL", {
                          ...r,
                          body: { material: id },
                        });
                    }}
                  />
                </section>
              ) : (
                <button onClick={() => edit(r)}>Đổi lịch</button>
              ))}
            <button onClick={() => commit("STOP", r)}>Ngừng việc</button>
          </>
        )}
      </article>
    );
  }
  const card = list("CARD")[0];
  const cardBody = card?.body || {};
  const cardEdit = () => (card ? edit(card) : begin("CARD"));
  const saveFlag = (flag, reason) =>
    commit("SAVE", {
      ...(card || {
        kind: "CARD",
        id: crypto.randomUUID(),
        rev: 0,
        parent_id: null,
      }),
      body: { ...cardBody, flag, ...(reason ? { reason } : {}) },
    });
  return (
    <fieldset disabled={busy} className="xp-case-detail">
      <section className="xp-card xp-case-hero">
        <div className="xp-case-top">
          <Avatar name={info.nickname} />
          <div className="xp-case-name">
            <h1>{info.nickname}</h1>
            <p>
              {info.contact && info.contact + " · "}
              {dateLabel(info.since_date)} – {dateLabel(info.through_date)} ·{" "}
              <strong>{caseStage(info.stage)}</strong>
            </p>
          </div>
          <CaseFlagMenu card={card} disabled={!!editing} onSave={saveFlag} />
        </div>
        <div
          className="xp-case-tabs"
          role="group"
          aria-label="Chuyên mục ca đồng hành"
        >
          {tabNames.map((name, i) => (
            <button
              key={name}
              disabled={!!editing}
              aria-current={i === tab ? "page" : undefined}
              onClick={() => setTab(i)}
            >
              {name}
            </button>
          ))}
        </div>
      </section>
      {editing ? (
        <Editor item={editing} commit={commit} cancel={() => edit(null)} />
      ) : (
        <>
          {tab === 0 && (
            <>
              <div className="xp-grid xp-two xp-case-columns">
                <section className="xp-card xp-case-panel">
                  <div className="xp-subhead">
                    <h2>
                      <ShieldCheck size={22} /> Thông tin gia đình đã chia sẻ
                    </h2>
                    <span className="xp-pill">Đang hiệu lực</span>
                  </div>
                  <div className="xp-inset">
                    <small>NGUỒN CHIA SẺ</small>
                    <p>{info.contact || "Chưa có tên liên hệ"} · Chủ hồ sơ</p>
                  </div>
                  <div className="xp-inset">
                    <small>PHẠM VI DỮ LIỆU ĐƯỢC PHÉP XEM</small>
                    <div className="xp-badges">
                      {(info.groups_allowed || []).map((k) => (
                        <span className="xp-pill" key={k}>
                          {scopeNames[k] || k}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="xp-case-footer">
                    <span>
                      <CalendarDays size={16} /> Kỳ dữ liệu chia sẻ
                    </span>
                    <strong>
                      {dateLabel(info.since_date)} –{" "}
                      {dateLabel(info.through_date)}
                    </strong>
                  </div>
                  <div className="xp-case-footer">
                    <span>
                      <Clock size={16} /> Hạn quyền truy cập
                    </span>
                    <strong>{dateLabel(info.valid_until)}</strong>
                  </div>
                </section>
                <section className="xp-card xp-case-panel">
                  <div className="xp-subhead">
                    <h2>
                      <FilePenLine size={22} /> Phần chuyên gia bổ sung
                    </h2>
                    <button className="xp-outline" onClick={cardEdit}>
                      <Pencil size={15} /> Chỉnh sửa
                    </button>
                  </div>
                  <div className="xp-grid xp-two">
                    <div className="xp-inset">
                      <small>Tên gọi khác</small>
                      <p>{cardBody.alias || "Chưa bổ sung"}</p>
                    </div>
                    <div className="xp-inset">
                      <small>Địa chỉ</small>
                      <p>
                        {[cardBody.address, cardBody.city]
                          .filter(Boolean)
                          .join(", ") || "Chưa bổ sung"}
                      </p>
                    </div>
                  </div>
                  {(cardBody.email || cardBody.phone) && (
                    <div className="xp-inset">
                      <small>Liên hệ bổ sung</small>
                      <p>
                        {[cardBody.email, cardBody.phone]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  )}
                  <div className="xp-inset">
                    <small>Điểm cần lưu ý</small>
                    <p className="xp-story">
                      {cardBody.reason || "Chưa có ghi chú lưu ý."}
                    </p>
                  </div>
                  {card && (
                    <div className="xp-case-footer">
                      <span>Cập nhật lần cuối</span>
                      <strong>{stamp(card.changed)}</strong>
                    </div>
                  )}
                </section>
              </div>
              <section className="xp-card xp-notes">
                <div className="xp-subhead">
                  <div>
                    <h2>Ghi chú hồ sơ</h2>
                    <p>
                      Quản lý ghi chú chuyên môn nội bộ và nội dung phát hành
                      cho gia đình.
                    </p>
                  </div>
                  {noteTab === "private" && (
                    <button className="primary" onClick={() => begin("NOTE")}>
                      <Plus size={17} /> Thêm ghi chú
                    </button>
                  )}
                </div>
                <div className="xp-note-tabs">
                  <button
                    aria-pressed={noteTab === "private"}
                    onClick={() => setNoteTab("private")}
                  >
                    <LockKeyhole size={15} /> Ghi chú nội bộ{" "}
                    <small>Chỉ chuyên gia xem</small>
                  </button>
                  <button
                    aria-pressed={noteTab === "published"}
                    onClick={() => setNoteTab("published")}
                  >
                    <Share2 size={15} /> Nội dung phát hành cho gia đình
                  </button>
                </div>
                {noteTab === "private" ? (
                  list("NOTE").length ? (
                    list("NOTE").map((r) => (
                      <div className="xp-note" key={r.id}>
                        <div className="xp-subhead">
                          <div className="xp-badges">
                            <span className="xp-pill">
                              <LockKeyhole size={13} /> Nội bộ
                            </span>
                            <small>
                              {stamp(r.changed)} · v{r.rev}
                            </small>
                          </div>
                          <div className="xp-controls">
                            <button
                              className="xp-icon-button"
                              aria-label="Chỉnh sửa ghi chú"
                              onClick={() => edit(r)}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              className="xp-icon-button"
                              aria-label="Xóa ghi chú"
                              onClick={() => commit("DELETE", r)}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                        <p className="xp-story">{r.body.text}</p>
                      </div>
                    ))
                  ) : (
                    <p>Chưa có ghi chú nội bộ.</p>
                  )
                ) : (
                  <PublishedGuidance info={info} refresh={refresh} />
                )}
              </section>
              {detail.records.some(
                (r) =>
                  r.state === "DRAFT" &&
                  ["VISIT", "PLAN", "TASK"].includes(r.kind),
              ) && (
                <section className="xp-card xp-section" id="xp-case-drafts">
                  <h2>Bản nháp cần hoàn thiện</h2>
                  {detail.records
                    .filter(
                      (r) =>
                        r.state === "DRAFT" &&
                        ["VISIT", "PLAN", "TASK"].includes(r.kind),
                    )
                    .map((r) => (
                      <div className="xp-subhead" key={r.id}>
                        <span>{r.body.title || names[r.kind]}</span>
                        <button
                          onClick={() => {
                            setTab(r.kind === "VISIT" ? 1 : 2);
                            edit(r);
                          }}
                        >
                          Tiếp tục chỉnh sửa
                        </button>
                      </div>
                    ))}
                </section>
              )}
            </>
          )}
          {tab === 1 && (
            <section className="xp-card xp-section">
              <div className="xp-subhead">
                <h2>Diễn biến &amp; buổi tư vấn</h2>
                <button className="primary" onClick={() => begin("VISIT")}>
                  <Plus size={16} /> Thêm buổi tư vấn
                </button>
              </div>
              {!list("VISIT").length && (
                <p>Chưa có buổi tư vấn được ghi nhận.</p>
              )}
              {list("VISIT").map(record)}
            </section>
          )}
          {tab === 2 && (
            <>
              {canAssign && (
                <ReferenceShelf
                  key={info.id + ":" + info.revision}
                  info={info}
                />
              )}
              <section className="xp-card xp-section" id="xp-case-plans">
                <div className="xp-subhead">
                  <h2>Kế hoạch và mục tiêu</h2>
                  <button className="primary" onClick={() => begin("PLAN")}>
                    <Plus size={16} /> Thêm kế hoạch
                  </button>
                </div>
                {!list("PLAN").length && <p>Chưa có kế hoạch.</p>}
                {list("PLAN").map(record)}
              </section>
              <section className="xp-card xp-section" id="xp-case-scales">
                <h2>Thang đo và kết quả đánh giá</h2>
                <ScaleOrders key={info.id} episode={info.id} />
              </section>
            </>
          )}
          {tab === 5 && (
            <section className="xp-card xp-section">
              <h2>Báo cáo ca đồng hành</h2>
              <CaseReport
                info={info}
                key={info.id}
                period={period}
                onPeriod={onPeriod}
              />
            </section>
          )}
          {tab === 4 && (
            <section className="xp-card xp-section" id="xp-case-exchange">
              <h2>Trao đổi &amp; quan sát</h2>
              <CaseExchange key={info.id} episode={info.id} />
            </section>
          )}
          {tab === 3 && (
            <section className="xp-card xp-section">
              <h3>Lượt có kết quả trong kỳ được chia sẻ</h3>
              {!detail.slots.length && <p>Chưa có kết quả được chia sẻ.</p>}
              {detail.slots.map((s) => (
                <article key={s.id}>
                  {s.due} · {s.title} · {statuses[s.result]}
                  <p>
                    {s.writer_name} · {stamp(s.recorded)} · Lịch v{s.version}
                  </p>
                  {s.actual && <p>Thực hiện {stamp(s.actual)}</p>}
                  {s.note}
                </article>
              ))}
              <h3>Điều chỉnh một lượt</h3>
              {!detail.upcoming.length && (
                <p>Chưa có lượt có thể điều chỉnh.</p>
              )}
              {detail.upcoming.map((s) => (
                <details key={s.id}>
                  <summary>
                    {s.due} · {s.title}
                  </summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commit("MOVE", {
                        id: s.id,
                        rev: s.revision,
                        ...Object.fromEntries(new FormData(e.currentTarget)),
                      });
                    }}
                  >
                    <label>
                      Ngày mới
                      <input
                        type="date"
                        name="due"
                        required
                        defaultValue={s.due}
                      />
                    </label>
                    <label>
                      Giờ mới
                      <input
                        type="time"
                        name="time"
                        defaultValue={s.at_time?.slice(0, 5)}
                      />
                    </label>
                    <button>Lưu lượt</button>
                  </form>
                </details>
              ))}
              <h3>Phiên bản kế hoạch và hành động</h3>
              {!detail.versions.length && (
                <p>Chưa có phiên bản đã phát hành.</p>
              )}
              {detail.versions.map((v) => (
                <details key={v.record_id + v.rev}>
                  <summary>
                    {v.body.title} · v{v.rev} · {stamp(v.changed)} ·{" "}
                    {statuses[v.state]}
                  </summary>
                  <Summary body={v.body} />
                </details>
              ))}
            </section>
          )}
        </>
      )}
    </fieldset>
  );
}

export default function CaseWorkspace({ onQuestions, onInvites, target }) {
  const [period, onPeriod] = useState(null);
  const [view, setView] = useState(null),
    [selected, select] = useState(target || ""),
    [tab, setTab] = useState(0),
    [query, search] = useState(""),
    [flag, filter] = useState(""),
    [key, reload] = useState(0),
    [page, setPage] = useState(1),
    [focusSection, setFocusSection] = useState("");
  useEffect(() => {
    let live = true;
    api
      .get(root + (selected ? "/work/" + selected : "/dashboard"))
      .then((data) => {
        if (live) setView(data || false);
      })
      .catch(() => {
        if (live) setView(false);
      });
    return () => {
      live = false;
    };
  }, [selected, key]);
  function go(id = "", index = 0, section = "") {
    setFocusSection(section);
    setView(null);
    setTab(index);
    select(id);
    window.scrollTo({ top: 0, behavior: "auto" });
    reload((x) => x + 1);
  }
  const rows = view?.cases || [];
  const now = new Date()
    .toLocaleString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
    .replace(" ", "T");
  const next = rows
    .filter((r) => r.appointment > now)
    .sort((x, y) => x.appointment.localeCompare(y.appointment))[0];
  const tasks = rows
    .map((r) => ({
      r,
      actions: [
        [
          r.replacements,
          "Hành động cần thay tài liệu",
          2,
          ClipboardCheck,
          "xp-case-plans",
        ],
        [
          r.newScales,
          "Kết quả thang đo mới",
          2,
          ClipboardCheck,
          "xp-case-scales",
        ],
        [
          r.waiting,
          "Nội dung gia đình gửi chưa ghi nhận",
          4,
          Image,
          "xp-case-exchange",
        ],
        [r.drafts, "Bản nháp cần hoàn thiện", 0, FilePenLine, "xp-case-drafts"],
        [
          Number(r.stage === "WAIT_PLAN"),
          "Kế hoạch cần lập",
          2,
          ListChecks,
          "xp-case-plans",
        ],
      ].filter(([n]) => n > 0),
    }))
    .filter((t) => t.actions.length);
  const total = tasks.reduce(
    (sum, t) => sum + t.actions.reduce((n, [count]) => n + Number(count), 0),
    0,
  );
  const visible = rows.filter(
    (r) =>
      (!flag || r.flag === flag) &&
      fold(
        [r.nickname, r.alias, r.contact, r.phone, r.email, r.id, r.city].join(
          " ",
        ),
      ).includes(fold(query)),
  );
  const pageSize = 5;
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const currentPage = Math.min(page, pages);
  const shown = visible.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const pendingCount =
    total + Number(view?.invites || 0) + Number(view?.questions || 0);
  return (
    <section className="cw xp xp-work">
      {selected && (
        <div className="xp-breadcrumb">
          <button onClick={() => go()}>
            <ArrowLeft size={16} /> Gia đình đồng hành
          </button>
          <button className="xp-outline" onClick={() => go(selected, tab)}>
            <RefreshCw size={16} /> Làm mới
          </button>
        </div>
      )}
      {view === false ? (
        <div className="xp-card" role="alert">
          <p>Không thể mở dữ liệu. Kiểm tra lại quyền đồng hành.</p>
          <button onClick={() => go(selected, tab)}>Thử lại</button>
        </div>
      ) : !view ? (
        <p>Đang tải…</p>
      ) : selected ? (
        <CaseDetail
          period={period}
          onPeriod={onPeriod}
          detail={view}
          tab={tab}
          setTab={setTab}
          focusSection={focusSection}
          refresh={() => go(selected, tab)}
        />
      ) : (
        <>
          <div className="xp-page-head">
            <div>
              <h1>Tổng quan công việc</h1>
              <p>
                Theo dõi các ca đồng hành, việc cần xử lý và lịch hẹn sắp tới
                của bạn.
              </p>
            </div>
            <div className="xp-controls">
              <span className="xp-pill">
                <CalendarDays size={16} />
                {new Date().toLocaleDateString("vi-VN", {
                  weekday: "long",
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  timeZone: "Asia/Ho_Chi_Minh",
                })}
              </span>
              <button
                className="xp-outline"
                onClick={() => go()}
                aria-label="Làm mới công việc"
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </div>
          <div className="xp-grid xp-three xp-stats">
            <div className="xp-card xp-stat">
              <div>
                <span>Trẻ đang đồng hành</span>
                <strong>{rows.length} trẻ</strong>
                <small>Hồ sơ đang theo dõi</small>
              </div>
              <span className="xp-icon">
                <Users size={23} />
              </span>
            </div>
            <div className="xp-card xp-stat">
              <div>
                <span>Việc cần xử lý</span>
                <strong className="xp-amber">{pendingCount} việc chờ</strong>
                <small>{tasks.length} gia đình có việc cần xử lý</small>
              </div>
              <span className="xp-icon xp-gold">
                <ListChecks size={23} />
              </span>
            </div>
            <button
              className="xp-card xp-stat"
              disabled={!next}
              onClick={() => go(next.id, 1)}
            >
              <div>
                <span>Buổi tới gần nhất</span>
                <strong className="xp-appointment">
                  {next
                    ? dateLabel(next.appointment) +
                      " · " +
                      next.appointment.slice(11, 16)
                    : "Chưa có lịch"}
                </strong>
                <small>{next?.nickname || "Lịch từ ghi chú đã lưu"}</small>
              </div>
              <span className="xp-icon">
                <CalendarDays size={23} />
              </span>
            </button>
          </div>
          <div className="xp-subhead xp-work-heading">
            <h2>
              Cần xử lý{" "}
              <span className="xp-pill" data-tone="amber">
                {pendingCount} việc chờ
              </span>
            </h2>
          </div>
          <div className="xp-grid xp-three xp-task-grid">
            {tasks.map(({ r, actions }, i) => (
              <section className="xp-card xp-task-group" key={r.id}>
                <div className="xp-task-person">
                  <Avatar name={r.nickname} index={i} />
                  <div>
                    <strong>{r.nickname}</strong>
                    <small>
                      {actions.reduce((sum, [n]) => sum + Number(n), 0)} việc
                      chờ xử lý
                    </small>
                  </div>
                </div>
                {actions.map(([n, title, index, Icon, section]) => (
                  <div className="xp-task" key={title}>
                    <div>
                      <Icon size={19} />
                      <strong>{title}</strong>
                    </div>
                    <div className="xp-subhead">
                      <small>{n} việc chờ</small>
                      <button
                        className="primary"
                        onClick={() => go(r.id, index, section)}
                      >
                        Xem chi tiết
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            ))}
            {(Number(view.invites) > 0 || Number(view.questions) > 0) && (
              <section className="xp-card xp-task-group xp-global-task">
                <div className="xp-task-person">
                  <span className="xp-avatar">
                    <Inbox size={19} />
                  </span>
                  <div>
                    <strong>Yêu cầu mới</strong>
                    <small>Chưa thuộc ca đồng hành</small>
                  </div>
                </div>
                {Number(view.invites) > 0 && (
                  <div className="xp-task">
                    <div>
                      <Inbox size={19} />
                      <strong>Lời mời kết nối mới</strong>
                    </div>
                    <div className="xp-subhead">
                      <small>{view.invites} lời mời</small>
                      <button className="primary" onClick={onInvites}>
                        Xem chi tiết
                      </button>
                    </div>
                  </div>
                )}
                {Number(view.questions) > 0 && (
                  <div className="xp-task">
                    <div>
                      <MessagesSquare size={19} />
                      <strong>Câu hỏi chờ trả lời</strong>
                    </div>
                    <div className="xp-subhead">
                      <small>{view.questions} câu hỏi</small>
                      <button className="primary" onClick={onQuestions}>
                        Xem chi tiết
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
          {!pendingCount && (
            <p className="xp-card xp-empty">Không có việc cần xử lý.</p>
          )}
          <div className="xp-subhead xp-work-heading">
            <h2>Tình hình từng trẻ đang đồng hành</h2>
            <small>
              Hiển thị {shown.length} trong số {rows.length} trẻ
            </small>
          </div>
          <section className="xp-card xp-family-filters">
            <label>
              Tìm kiếm
              <input
                type="search"
                aria-label="Tìm gia đình"
                placeholder="Tên, liên hệ, tỉnh thành hoặc mã đợt"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label>
              Phân loại
              <select
                aria-label="Phân loại gia đình"
                value={flag}
                onChange={(e) => {
                  filter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Mọi phân loại</option>
                {Object.entries(choices.flag).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {(query || flag) && (
              <button
                onClick={() => {
                  search("");
                  filter("");
                  setPage(1);
                }}
              >
                Xóa bộ lọc
              </button>
            )}
          </section>
          <div className="xp-card xp-family-table">
            <div
              className="xp-table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Danh sách gia đình đồng hành"
            >
              <table>
                <thead>
                  <tr>
                    <th>Tên con</th>
                    <th>Người liên hệ</th>
                    <th>Trạng thái đợt</th>
                    <th>Tiến độ gần nhất &amp; Ngày thực hiện</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r, i) => (
                    <tr data-record={r.id} key={r.id}>
                      <td>
                        <div className="xp-task-person">
                          <Avatar name={r.nickname} index={i} />
                          <strong>{r.nickname}</strong>
                        </div>
                      </td>
                      <td>{r.contact || "—"}</td>
                      <td>
                        <span
                          className="xp-pill"
                          data-tone={r.stage === "WAIT_PLAN" ? "amber" : "blue"}
                        >
                          {caseStage(r.stage)}
                        </span>
                        {requiresFlagReason(r.flag) && (
                          <small
                            className={
                              r.flag === "PRIORITY"
                                ? "xp-priority-text"
                                : "xp-warning-text"
                            }
                          >
                            {choices.flag[r.flag]}
                          </small>
                        )}
                      </td>
                      <td>
                        <span>{r.description || "Chưa có ghi nhận"}</span>
                        {r.event_on && <small>{dateLabel(r.event_on)}</small>}
                        {r.appointment > now && (
                          <small>
                            Buổi tới: {dateLabel(r.appointment)} ·{" "}
                            {r.appointment.slice(11, 16)}
                          </small>
                        )}
                      </td>
                      <td>
                        <button className="xp-outline" onClick={() => go(r.id)}>
                          Xem chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!shown.length && (
                    <tr>
                      <td colSpan={5}>Chưa có hồ sơ phù hợp.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="xp-pagination">
              <small>
                {visible.length
                  ? "Hiển thị " +
                    ((currentPage - 1) * pageSize + 1) +
                    "–" +
                    Math.min(currentPage * pageSize, visible.length) +
                    " trên " +
                    visible.length
                  : "0 hồ sơ"}
              </small>
              <div className="xp-controls">
                <button
                  aria-label="Trang trước"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  ‹
                </button>
                <span className="xp-pill">
                  {currentPage} / {pages}
                </span>
                <button
                  aria-label="Trang sau"
                  disabled={currentPage >= pages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
