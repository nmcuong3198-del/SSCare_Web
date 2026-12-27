import { CalendarDays, Users, ListChecks } from "lucide-react";
import { fold } from "./search";
import ReferenceShelf from "./ReferenceShelf";
import Materials from "./Materials";
import Breathing from "./Breathing";
import CaseReport from "./CaseReport";
import ScaleOrders from "./ScaleOrders";
import CaseExchange from "./CaseExchange";
import { useEffect, useState } from "react";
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
  CARD: ["flag", "reason", "alias", "city", "address", "email", "phone"],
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
    ATTENTION: "Cần lưu ý",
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
                (k === "reason" && body.flag === "ATTENTION") ||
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
function CaseDetail({ detail, tab, setTab, refresh, period, onPeriod }) {
  const [editing, edit] = useState(null),
    [busy, wait] = useState(false);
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
      edit(null);
      refresh();
    } catch {
      toast.error("Chưa lưu được. Kiểm tra quyền, lịch và phiên bản dữ liệu.");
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
  return (
    <fieldset disabled={busy}>
      <h2>
        {info.nickname} · {info.contact}
      </h2>
      <p>
        Kỳ dữ liệu {info.since_date} – {info.through_date} · Hạn xem{" "}
        {info.valid_until}
      </p>
      {tabNames.map((name, i) => (
        <button
          key={name}
          disabled={!!editing}
          className={i === tab ? "primary" : ""}
          onClick={() => setTab(i)}
        >
          {name}
        </button>
      ))}
      {editing ? (
        <Editor item={editing} commit={commit} cancel={() => edit(null)} />
      ) : (
        <>
          {tab === 0 && (
            <>
              <p>
                Thông tin bổ sung và ghi chú chỉ dành cho chuyên gia phụ trách.
              </p>
              {!list("CARD").length && (
                <button onClick={() => begin("CARD")}>
                  Bổ sung thông tin và phân loại
                </button>
              )}
              <button onClick={() => begin("NOTE")}>Thêm ghi chú</button>
              {list("CARD").map(record)}
              {list("NOTE").map(record)}
            </>
          )}
          {tab === 1 && (
            <>
              <button onClick={() => begin("VISIT")}>Thêm buổi tư vấn</button>
              {list("VISIT").map(record)}
            </>
          )}
          {tab === 2 && (
            <>
              {canAssign && (
                <ReferenceShelf
                  key={info.id + ":" + info.revision}
                  info={info}
                />
              )}
              <button onClick={() => begin("PLAN")}>Thêm kế hoạch</button>
              {list("PLAN").map(record)}
              <ScaleOrders key={info.id} episode={info.id} />
            </>
          )}
          {tab === 5 && (
            <CaseReport
              info={info}
              key={info.id}
              period={period}
              onPeriod={onPeriod}
            />
          )}
          {tab === 4 && <CaseExchange key={info.id} episode={info.id} />}
          {tab === 3 && (
            <>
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
              {detail.versions.map((v) => (
                <details key={v.record_id + v.rev}>
                  <summary>
                    {v.body.title} · v{v.rev} · {stamp(v.changed)} ·{" "}
                    {statuses[v.state]}
                  </summary>
                  <Summary body={v.body} />
                </details>
              ))}
            </>
          )}
        </>
      )}
    </fieldset>
  );
}

export default function CaseWorkspace({ onQuestions, onInvites }) {
  const [period, onPeriod] = useState(null);
  const [view, setView] = useState(null),
    [selected, select] = useState(""),
    [tab, setTab] = useState(0),
    [query, search] = useState(""),
    [flag, filter] = useState(""),
    [key, reload] = useState(0);
  useEffect(() => {
    let live = true;
    api
      .get(root + (selected ? "/work/" + selected : "/dashboard"))
      .then((data) => {
        if (live) setView(data);
      })
      .catch(() => {
        if (live) setView(false);
      });
    return () => {
      live = false;
    };
  }, [selected, key]);
  function go(id = "", index = 0) {
    setView(null);
    setTab(index);
    select(id);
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
        [r.replacements, "hành động cần thay tài liệu", 2],
        [r.newScales, "kết quả thang đo mới", 2],
        [r.waiting, "tệp chờ xem", 4],
        [r.drafts, "bản nháp", 0],
        [Number(r.stage === "WAIT_PLAN"), "kế hoạch cần lập", 2],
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
  return (
    <section className="cw">
      {selected && <button onClick={() => go()}>‹ Tổng quan chuyên gia</button>}
      <button onClick={() => go(selected, tab)}>Làm mới</button>
      {view === false ? (
        <p>Không thể mở dữ liệu. Kiểm tra lại quyền đồng hành.</p>
      ) : !view ? (
        <p>Đang tải…</p>
      ) : selected ? (
        <CaseDetail
          period={period}
          onPeriod={onPeriod}
          detail={view}
          tab={tab}
          setTab={setTab}
          refresh={() => go(selected, tab)}
        />
      ) : (
        <>
          <div className="cw-stats desk-cards">
            <div>
              <Users />
              <span>Trẻ đang đồng hành</span>
              <strong>{rows.length} trẻ</strong>
              <small>Hồ sơ đang theo dõi</small>
            </div>
            <div>
              <ListChecks />
              <span>Việc cần xử lý</span>
              <strong>{total + view.invites + view.questions} việc chờ</strong>
              <small>{tasks.length} gia đình có việc cần xử lý</small>
            </div>
            <button disabled={!next} onClick={() => go(next.id)}>
              <CalendarDays />
              <span>Buổi tới gần nhất</span>
              <strong>
                {next
                  ? next.appointment.slice(0, 16).replace("T", " · ")
                  : "Chưa có lịch"}
              </strong>
              <small>{next?.nickname || "Lịch từ ghi chú đã lưu"}</small>
            </button>
          </div>
          <article className="pending-work">
            <h2>Cần xử lý</h2>
            <button onClick={onInvites}>Lời mời mới · {view.invites}</button>
            <button onClick={onQuestions}>
              Câu hỏi chờ trả lời · {view.questions}
            </button>
            {tasks.map(({ r, actions }) => (
              <div key={r.id}>
                <strong>{r.nickname}</strong>
                {actions.map(([n, text, index]) => (
                  <button key={text} onClick={() => go(r.id, index)}>
                    {n} {text} →
                  </button>
                ))}
              </div>
            ))}
          </article>
          <div className="cw-family-heading">
            <h3>Gia đình đồng hành</h3>
            <span role="status">
              {visible.length} / {rows.length} hồ sơ
            </span>
            {(query || flag) && (
              <button
                onClick={() => {
                  search("");
                  filter("");
                }}
              >
                Xóa bộ lọc gia đình
              </button>
            )}
          </div>
          <div className="exgrid">
            <input
              type="search"
              aria-label="Tìm gia đình"
              placeholder="Tên, liên hệ, tỉnh thành hoặc mã đợt"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Phân loại gia đình"
              value={flag}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">Mọi phân loại</option>
              {Object.entries(choices.flag).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          {!visible.length && <p>Chưa có hồ sơ phù hợp.</p>}
          {visible.map((r) => (
            <article data-record={r.id} key={r.id} className="cw-family">
              <div className="cw-family-heading">
                <h3>
                  {r.nickname}
                  {r.contact && " · " + r.contact}
                </h3>
                <div className="ex-badges">
                  <span data-state={r.flag === "ATTENTION" ? "PENDING" : ""}>
                    {choices.flag[r.flag] || choices.flag.NONE}
                  </span>
                  <span
                    data-state={
                      r.stage === "WAIT_PLAN" ? "PENDING" : "APPROVED"
                    }
                  >
                    {r.stage === "WAIT_PLAN"
                      ? "Chờ kế hoạch"
                      : "Đang đồng hành"}
                  </span>
                  {r.drafts > 0 && <span>{r.drafts} bản nháp</span>}
                </div>
              </div>
              <p>
                {r.event_on
                  ? r.event_on + " · " + r.description
                  : "Chưa có ghi nhận"}
              </p>
              <p>
                Buổi tới ·{" "}
                {r.appointment &&
                r.appointment >
                  new Date()
                    .toLocaleString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
                    .replace(" ", "T")
                  ? r.appointment.replace("T", " ")
                  : "Chưa ghi lịch"}
              </p>
              {!!r.replacements && (
                <button className="cw-replace" onClick={() => go(r.id, 2)}>
                  {r.replacements} hành động cần thay tài liệu
                </button>
              )}
              {!!r.newScales && (
                <button onClick={() => go(r.id, 2)}>
                  {r.newScales} kết quả thang đo mới
                </button>
              )}
              {!!r.waiting && (
                <button onClick={() => go(r.id, 4)}>
                  {r.waiting} tệp chờ xem
                </button>
              )}
              <div className="cw-actions">
                <button className="primary" onClick={() => go(r.id)}>
                  Xem chi tiết
                </button>
                <button onClick={() => go(r.id, 1)}>Diễn biến</button>
                <button onClick={() => go(r.id, 5)}>Báo cáo</button>
                <button onClick={() => go(r.id, 2)}>Kế hoạch</button>
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
