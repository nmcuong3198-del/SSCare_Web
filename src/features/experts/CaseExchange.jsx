import { useState, useEffect, useRef } from "react";
import api from "@/shared/services/http/axiosClient";
import toast from "react-hot-toast";
const base = "/v1/experts/exchange";
const status = {
  WAIT: "Chờ chuyên gia xem",
  MORE: "Chờ gia đình bổ sung",
  DONE: "Đã xử lý",
  CANCELLED: "Đã hủy",
};
const result = { DONE: "Đã làm", PART: "Làm một phần", NO: "Chưa làm" };
const time = (s) =>
  new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
const now = (date = new Date()) =>
  date
    .toLocaleString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
    .replace(" ", "T")
    .slice(0, 16);
const label = (s) =>
  [s.due, s.at_time, s.title, result[s.result] || "Chưa ghi kết quả"]
    .filter(Boolean)
    .join(" · ");
function Media({ entry }) {
  const [url, set] = useState(""),
    live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
  async function open() {
    try {
      const blob = await api.get(base + "/files/" + entry.id, {
        responseType: "blob",
      });
      if (live.current) set(URL.createObjectURL(blob));
    } catch {
      toast.error("Tệp không còn khả dụng.");
    }
  }
  if (!url)
    return (
      <button onClick={open}>
        Xem {entry.mime.startsWith("image") ? "ảnh" : "video"} gia đình gửi
      </button>
    );
  return (
    <div>
      {entry.mime.startsWith("image") ? (
        <img
          style={{ maxWidth: "100%", maxHeight: 420 }}
          src={url}
          alt="Ảnh gia đình gửi"
        />
      ) : (
        <video style={{ maxWidth: "100%" }} controls src={url} />
      )}
      <button onClick={() => set("")}>Đóng tệp</button>
    </div>
  );
}
function Entry({ e }) {
  const d = e.content;
  return (
    <div>
      <small>
        {e.by_name || "SSCare"} · {time(e.sent)} · {e.context_label}
      </small>
      {e.kind === "OBS" && (
        <p>
          Quan sát · {time(e.happened)} · {d.precision}
          {e.checkin_source != null && (
            <strong> · Cảm xúc từ Cập nhật ngày {e.checkin_day}</strong>
          )}
        </p>
      )}
      {e.kind === "MORE" && <strong> Cần bổ sung</strong>}
      <p>
        {[
          d.emotion,
          d.context,
          d.behavior,
          d.support,
          d.after,
          d.text,
          result[d.result],
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {e.question && (
        <p>
          {e.question} —{" "}
          {d.answerState === "VALUE"
            ? d.answer
            : d.answerState === "UNKNOWN"
              ? "Chưa quan sát được"
              : "Chưa nhập"}
        </p>
      )}
      {e.mime && <Media entry={e} />}
    </div>
  );
}
function Review({ row, data, send, reload }) {
  const [slot, choose] = useState(row.slot_id || ""),
    [form, set] = useState(""),
    [busy, wait] = useState(false),
    [eventDay, setEventDay] = useState(now().slice(0, 10)),
    [goal, pickGoal] = useState(""),
    [answer, change] = useState("DONE");
  const lease = useRef(null);
  const current = data.slots.find((s) => s.id === slot);
  const thread = { thread: row.id, rev: row.rev };
  function release() {
    const cmd = lease.current;
    lease.current = null;
    if (cmd) send("RELEASE", cmd).catch(() => {});
  }
  useEffect(
    () => () => {
      const cmd = lease.current;
      if (cmd)
        api
          .post(base + "/children/" + data.child, { op: "RELEASE", ...cmd })
          .catch(() => {});
    },
    [data.child],
  );
  async function lock() {
    const cmd = {
      ...thread,
      slot,
      revision: current.revision,
      token: crypto.randomUUID(),
    };
    wait(true);
    try {
      lease.current = cmd;
      await send("LOCK", cmd);
      change(current.result || "DONE");
      set("RESULT");
    } catch {
      lease.current = null;
      toast.error("Lượt này đang được cập nhật hoặc đã thay đổi. Hãy làm mới.");
    } finally {
      wait(false);
    }
  }
  async function save(ev) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const fields = { ...thread, content: { text: f.get("text").trim() } };
    if (form === "RESULT")
      Object.assign(fields, lease.current, { result: answer });
    if (form === "OBS" && goal) {
      fields.sourceEntry = f.get("sourceEntry") || null;
      fields.plan = goal;
      fields.planRev = data.plans.find((p) => p.id === goal).rev;
      fields.content.answerState = f.get("answer")?.trim()
        ? "VALUE"
        : "UNKNOWN";
      fields.content.answer = f.get("answer")?.trim() || "";
    }
    if (f.get("actual")) fields.actual = f.get("actual") + ":00+07:00";
    wait(true);
    try {
      await send(form, fields);
      lease.current = null;
      reload();
    } catch {
      toast.error("Chưa lưu được. Kiểm tra quyền, thời điểm và phiên nhập.");
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <strong>
        {status[row.state]} ·{" "}
        {data.parents.find((p) => p.id === row.recipient_parent)?.name}
      </strong>
      <Entry e={row} />
      {data.entries
        .filter((e) => e.thread === row.id)
        .sort((a, b) => a.sent.localeCompare(b.sent))
        .map((e) => (
          <Entry key={e.id} e={e} />
        ))}
      {row.state === "WAIT" && (
        <fieldset disabled={busy}>
          {!form ? (
            <>
              <button onClick={() => set("MORE")}>Yêu cầu bổ sung</button>
              {data.scope.includes("CHECKIN") && (
                <button onClick={() => set("OBS")}>Ghi quan sát</button>
              )}
              <button onClick={() => set("CANCEL")}>Hủy yêu cầu</button>
              {!row.slot_id && (
                <select
                  aria-label="Chọn lượt"
                  value={slot}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">Chọn lượt để ghi kết quả</option>
                  {data.slots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {label(s)}
                    </option>
                  ))}
                </select>
              )}
              {current && (
                <>
                  <p>
                    {label(current)} · {current.writer_name} {current.note}
                  </p>
                  <button onClick={lock}>
                    {current.result ? "Cập nhật kết quả" : "Ghi kết quả"}
                  </button>
                </>
              )}
            </>
          ) : (
            <form onSubmit={save}>
              <h4>
                {
                  {
                    RESULT: "Kết quả của lượt",
                    OBS: "Quan sát độc lập",
                    MORE: "Nội dung cần bổ sung",
                    CANCEL: "Lý do hủy",
                  }[form]
                }
              </h4>
              {form === "OBS" && (
                <>
                  <select
                    value={goal}
                    onChange={(e) => pickGoal(e.target.value)}
                    aria-label="Mục tiêu"
                  >
                    <option value="">Quan sát độc lập</option>
                    {(data.plans || [])
                      .filter((p) => !row.slot_id || p.id === current?.plan)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} · {p.observe} ({p.unit || p.method})
                        </option>
                      ))}
                  </select>
                  {goal && (
                    <label>
                      Liên kết quan sát
                      <select key={goal + eventDay} name="sourceEntry">
                        <option value="">Tình huống mới</option>
                        {(data.entries || [])
                          .filter(
                            (e) =>
                              e.kind === "OBS" &&
                              e.shared &&
                              e.plan_id === goal &&
                              e.plan_rev ===
                                data.plans.find((p) => p.id === goal)?.rev &&
                              now(new Date(e.happened)).slice(0, 10) ===
                                eventDay,
                          )
                          .map((e) => (
                            <option key={e.id} value={e.id}>
                              {time(e.happened)} · {e.by_name} ·{" "}
                              {e.content.context ||
                                e.content.emotion ||
                                e.content.text ||
                                e.content.answer}
                            </option>
                          ))}
                      </select>
                      <small>
                        Chọn cùng tình huống nếu đang ghi thêm góc nhìn cho một
                        sự việc trong ngày.
                      </small>
                    </label>
                  )}
                  {goal && (
                    <input
                      key={goal}
                      name="answer"
                      placeholder="Giá trị hoặc Có/Không, bỏ trống nếu chưa quan sát được"
                    />
                  )}
                </>
              )}
              {form === "RESULT" && (
                <>
                  <p>
                    {label(current)} · {current.note} · Phiên nhập 5 phút
                  </p>
                  <select
                    value={answer}
                    onChange={(e) => change(e.target.value)}
                  >
                    {Object.entries(result)
                      .filter(
                        ([k]) => current.mode !== "BINARY" || k !== "PART",
                      )
                      .map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                  </select>
                </>
              )}
              {(form === "OBS" || (form === "RESULT" && answer !== "NO")) && (
                <label>
                  Thời điểm xảy ra (giờ Việt Nam)
                  <input
                    type="datetime-local"
                    name="actual"
                    onChange={(e) => setEventDay(e.target.value.slice(0, 10))}
                    required
                    max={now()}
                    defaultValue={
                      form === "RESULT" && current.actual
                        ? now(new Date(current.actual))
                        : now()
                    }
                  />
                </label>
              )}
              <textarea
                name="text"
                defaultValue={form === "RESULT" ? current.note || "" : ""}
                required={form !== "RESULT"}
                maxLength={2000}
                placeholder={
                  ["RESULT", "OBS"].includes(form)
                    ? "Gia đình có thể xem nội dung này"
                    : "Chỉ gửi người đã gửi tệp"
                }
              />
              <button type="submit" className="primary">
                Xác nhận lưu
              </button>
              <button
                type="button"
                onClick={() => {
                  release();
                  set("");
                }}
              >
                Đóng
              </button>
            </form>
          )}
        </fieldset>
      )}
    </article>
  );
}
export default function CaseExchange({ episode }) {
  const [data, load] = useState(null),
    [key, update] = useState(0),
    [parent, pick] = useState(""),
    [busy, wait] = useState(false),
    [filter, select] = useState("WAIT"),
    [context, link] = useState("");
  useEffect(() => {
    let live = true;
    api
      .get(base + "/work/" + episode)
      .then((d) => {
        if (live) load(d);
      })
      .catch(() => {
        if (live) load(false);
      });
    return () => {
      live = false;
    };
  }, [episode, key]);
  function reload() {
    load(null);
    update((k) => k + 1);
  }
  if (!data)
    return data === false ? (
      <button onClick={reload}>Tải lại trao đổi</button>
    ) : (
      <p>Đang tải…</p>
    );
  const send = (op, fields) =>
    api.post(base + "/children/" + data.child, {
      op,
      id: crypto.randomUUID(),
      episode,
      grant: data.grant,
      ...fields,
    });
  async function chat(ev) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    wait(true);
    try {
      await send("CHAT", {
        parent,
        slot: context.startsWith("s") ? context.slice(1) : null,
        guidance: context.startsWith("g") ? context.slice(1) : null,
        content: { text: f.get("message").trim() },
      });
      reload();
    } catch {
      toast.error("Chưa gửi được. Kiểm tra người nhận và bỏ liên kết.");
    } finally {
      wait(false);
    }
  }
  const files = data.entries.filter(
    (e) => e.kind === "MEDIA" && (!filter || e.state === filter),
  );
  return (
    <section>
      <h3>Ảnh và video của gia đình</h3>
      <select
        aria-label="Trạng thái xem"
        value={filter}
        onChange={(e) => select(e.target.value)}
      >
        <option value="">Tất cả</option>
        {Object.entries(status).map(([k, v]) => (
          <option value={k} key={k}>
            {v}
          </option>
        ))}
      </select>
      {!files.length && <p>Không có tệp ở trạng thái này.</p>}
      {files.map((row) => (
        <Review
          key={row.id}
          row={row}
          data={data}
          send={send}
          reload={reload}
        />
      ))}
      <h3>Trao đổi riêng</h3>
      <select
        aria-label="Phụ huynh"
        value={parent}
        onChange={(e) => {
          pick(e.target.value);
          link("");
        }}
      >
        <option value="">Chọn phụ huynh</option>
        {data.parents.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} ·{" "}
            {{ FATHER: "Bố", MOTHER: "Mẹ" }[p.relation] || "Người giám hộ"} ·{" "}
            {p.id.slice(0, 6)} (
            {
              data.entries.filter(
                (e) => e.recipient_parent === p.id && e.kind === "CHAT",
              ).length
            }
            )
          </option>
        ))}
      </select>
      {data.parents.some((p) => p.id === parent) && (
        <>
          {data.entries
            .filter((e) => e.kind === "CHAT" && e.recipient_parent === parent)
            .map((e) => (
              <article key={e.id}>
                <Entry e={e} />
                <button
                  onClick={() =>
                    link(
                      e.slot_id
                        ? "s" + e.slot_id
                        : e.guidance_id
                          ? "g" + e.guidance_id
                          : "",
                    )
                  }
                >
                  Trả lời
                </button>
              </article>
            ))}
          <form key={parent} onSubmit={chat}>
            <select
              aria-label="Nội dung liên quan"
              value={context}
              onChange={(e) => link(e.target.value)}
            >
              <option value="">Trao đổi chung</option>
              {data.guidance.map((g) => (
                <option value={"g" + g.id} key={g.id}>
                  {g.body}
                </option>
              ))}
              {data.slots.map((s) => (
                <option value={"s" + s.id} key={s.id}>
                  {label(s)}
                </option>
              ))}
            </select>
            <textarea
              name="message"
              maxLength={2000}
              required
              placeholder="Tin nhắn riêng, không chứa liên kết"
            />
            <button disabled={busy} type="submit">
              Gửi tin nhắn
            </button>
          </form>
        </>
      )}
      <h3>Quan sát theo thời điểm xảy ra</h3>
      {data.entries
        .filter((e) => e.kind === "OBS")
        .map((e) => (
          <article key={e.id}>
            <Entry e={e} />
          </article>
        ))}
    </section>
  );
}
