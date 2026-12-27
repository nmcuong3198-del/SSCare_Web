import { useState, useEffect } from "react";
import api from "@/shared/services/http/axiosClient";
const zone = "Asia/Ho_Chi_Minh";
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: zone });
const local = (d) => new Date(d).toLocaleString("vi-VN", { timeZone: zone });
const shift = (d, n) =>
  new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
const stamp = (d) =>
  new Date(d).toLocaleDateString("sv-SE", { timeZone: zone });
const labels = {
  DONE: "Đã làm",
  PART: "Làm một phần",
  NO: "Chưa làm",
  WAIT: "Chờ chuyên gia xem",
  EMPTY: "Chưa cập nhật",
};
const within = (date, a, b) => date >= a && date <= b;
const distinct = (items) => [...new Set(items)];
const midway = (arr) => {
  const x = [...arr].sort((a, b) => a - b),
    i = Math.floor(x.length / 2);
  return x.length % 2 ? x[i] : (x[i - 1] + x[i]) / 2;
};
function stats(data, a, b) {
  const observations = data.observations.filter((o) => within(o.day, a, b));
  const rows = data.daily
    .filter((d) => within(d.day, a, b))
    .concat(
      observations.map((o) => ({
        day: o.day,
        emotions: (o.content.emotion || "").split(/,\s*/).filter(Boolean),
        context: [o.content.context].filter(Boolean),
        detail: o.content.text,
      })),
    );
  const days = (filter) =>
    distinct(rows.filter(filter).map((r) => r.day)).length;
  const count = (Date.parse(b) - Date.parse(a)) / 86400000 + 1;
  const worry = days((r) =>
    r.emotions.some((x) => x.trim().toLowerCase() === "lo lắng"),
  );
  const emotions = days((r) => r.emotions.length),
    body = days((r) => r.body || r.symptoms?.length),
    context = days((r) => r.context?.length);
  return {
    a,
    b,
    observations,
    rows,
    count,
    emotions,
    worry,
    body,
    context,
    all: days(() => true),
    slots: data.slots.filter((s) => within(s.due, a, b)),
  };
}
function Period({ s, filter, partial, category }) {
  const [day, set] = useState("");
  const rows = s.rows.filter(
    (r) =>
      !filter ||
      [
        ...r.emotions,
        r.body,
        ...(r.symptoms || []),
        ...(r.context || []),
      ].includes(filter),
  );
  const matches = distinct(rows.map((r) => r.day));
  const denom = s[category];
  return (
    <section>
      <b>
        {s.a} – {s.b}
      </b>
      {partial && (
        <p>Khoảng chọn vượt kỳ chia sẻ. Chỉ hiển thị phần có quyền.</p>
      )}
      <p>
        Độ phủ · {s.all}/{s.count} ngày
      </p>
      <p>
        Cảm xúc {s.emotions}/{s.count} · Cơ thể {s.body}/{s.count} · Bối cảnh{" "}
        {s.context}/{s.count}
      </p>
      {s.emotions > 0 && (
        <p>
          Lo lắng · {s.worry}/{s.emotions} ngày có cập nhật cảm xúc
        </p>
      )}
      {filter && (
        <p>
          {filter} · {matches.length}/{denom || "—"} ngày
        </p>
      )}
      {!s.rows.length && <p>Chưa có dữ liệu được chia sẻ trong kỳ.</p>}
      <div className="gridDay">
        {matches.sort().map((d) => (
          <button
            key={d}
            className={day === d ? "primary" : ""}
            onClick={() => set(day === d ? "" : d)}
          >
            {d.slice(5)}
          </button>
        ))}
      </div>
      <details>
        <summary>Nguồn · {day || "tất cả ngày"}</summary>
        <div className="sources">
          {s.rows
            .filter((r) => !day || day === r.day)
            .map((r, i) => (
              <p key={i}>
                {[
                  r.day,
                  ...r.emotions,
                  r.body,
                  ...(r.symptoms || []),
                  ...(r.context || []),
                  r.detail,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ))}
        </div>
      </details>
      <p>
        Đã ghi nhận kết quả · {s.slots.filter((x) => x.result).length}/
        {s.slots.length} lượt
      </p>
      {Object.entries(labels).map(([k, name]) => {
        const list = s.slots.filter((x) => x.bucket === k);
        return (
          <details key={k}>
            <summary>
              {name} · {list.length}
            </summary>
            <div className="sources">
              {list.map((x) => (
                <p key={x.id}>
                  {x.due} · {x.title} · {x.writer_name} {x.note}{" "}
                  {x.reviewed && " · Từ tệp gia đình gửi"}
                </p>
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
function Goal({ rows }) {
  const map = new Map();
  for (const o of rows) {
    if (o.content.answerState !== "VALUE") continue;
    const key = o.situation_id || o.id;
    if (!map.has(key)) map.set(key, new Set());
    map
      .get(key)
      .add(
        ["COUNT", "DURATION"].includes(o.method)
          ? String(Number(o.content.answer))
          : o.content.answer,
      );
  }
  const values = [...map.values()]
    .filter((x) => x.size === 1)
    .map((x) => [...x][0]);

  const r = rows[0];
  return (
    <div className="goal-version">
      <strong>
        {r.question} · v{r.plan_rev}
      </strong>
      {r.criteria && <p>Tiêu chí · {r.criteria}</p>}
      <p>{values.length} tình huống có câu trả lời nhất quán</p>
      {map.size > values.length && (
        <p>
          {map.size - values.length} tình huống có nguồn khác nhau, tạm loại
          khỏi mẫu.
        </p>
      )}
      {r?.method === "COUNT" && values.length > 0 && (
        <p>
          Tổng · {values.reduce((n, x) => n + Number(x), 0)} {r.unit}
        </p>
      )}
      {r?.method === "CHOICE" &&
        distinct(values).map((v) => (
          <p key={v}>
            {v} · {values.filter((x) => x === v).length}/{values.length}
          </p>
        ))}
      {r?.method === "DURATION" && values.length > 0 && (
        <p>
          Trung vị · {midway(values.map(Number))} {r.unit} · {values.length}{" "}
          tình huống
        </p>
      )}
      {r?.method === "CONFIRM" && values.length > 0 && (
        <p>
          Xác nhận Có · {values.filter((v) => v === "Có").length}/
          {values.length}
        </p>
      )}
      {!values.length && <p>Thiếu mẫu để so sánh.</p>}
      <details>
        <summary>Nguồn · {rows.length}</summary>
        <div className="sources">
          {rows.map((o) => (
            <p key={o.id}>
              {local(o.happened)} · {o.by_name} ·{" "}
              {o.content.answerState === "VALUE"
                ? o.content.answer + " " + (o.unit || "")
                : o.content.answerState === "UNKNOWN"
                  ? "Chưa quan sát được"
                  : "Chưa nhập"}{" "}
              · Ghi lúc {local(o.sent)}
            </p>
          ))}
        </div>
      </details>
    </div>
  );
}
function Comment({ item, save, busy }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(
          e.nativeEvent.submitter.value,
          item,
          new FormData(e.currentTarget).get("body").trim(),
        );
      }}
    >
      <textarea
        maxLength={4000}
        placeholder="Nhận định cho kỳ đang xem"
        name="body"
        required
        defaultValue={item?.body || ""}
      />
      {!item?.published && (
        <button disabled={busy} value="SAVE">
          Lưu nháp
        </button>
      )}
      {item && !item.published && (
        <button disabled={busy} formNoValidate value="DELETE">
          Xóa nháp
        </button>
      )}
      <button disabled={busy} className="primary" value="PUBLISH">
        {item?.published ? "Phát hành điều chỉnh" : "Phát hành nhận định"}
      </button>
    </form>
  );
}
export default function CaseReport({ info, period, onPeriod }) {
  const [range, set] = useState(
      () => period || { from: shift(today(), -6), to: today() },
    ),
    [input, edit] = useState(range),
    [data, load] = useState(null),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [filter, choose] = useState("");
  const url = "/v1/experts/reports/" + info.id;
  const permitted = info.groups_allowed.includes("REPORT");
  useEffect(() => {
    if (!permitted) return;
    let live = true;
    api
      .get(url + "?from=" + range.from + "&to=" + range.to)
      .then((d) => {
        if (live) load(d);
      })
      .catch(() => {
        if (live)
          warn("Không thể xem báo cáo. Kiểm tra lại quyền và khoảng ngày.");
      });
    return () => {
      live = false;
    };
  }, [url, range, permitted]);
  function apply(x) {
    if (
      !x.from ||
      !x.to ||
      x.from > x.to ||
      x.to > today() ||
      x.from < "1900-01-01"
    ) {
      warn(
        "Từ ngày phải trước hoặc bằng Đến ngày và không chọn ngày tương lai.",
      );
      return;
    }
    warn("");
    load(null);
    choose("");
    set({ ...x });
    edit(x);
    onPeriod(x);
  }
  async function save(op, item, body) {
    if (op !== "DELETE" && !body) {
      warn("Cần nhập nhận định.");
      return;
    }
    if (
      op !== "SAVE" &&
      !window.confirm(
        op === "DELETE" ? "Xóa bản nháp?" : "Phát hành cho gia đình?",
      )
    )
      return;
    wait(true);
    try {
      await api.post(url, {
        ...range,
        op,
        body,
        grant: info.revision,
        id: item?.id || crypto.randomUUID(),
        rev: item?.rev || 0,
      });
      apply(range);
    } catch {
      warn("Chưa lưu được. Kiểm tra kỳ chia sẻ và phiên bản mới nhất.");
    } finally {
      wait(false);
    }
  }
  if (!permitted) return <p>Chưa được chia sẻ Báo cáo.</p>;
  const controls = (
    <>
      <h3>
        Báo cáo · {info.nickname} · Đợt {info.id.slice(0, 8)}
      </h3>
      <div className="exgrid">
        {["from", "to"].map((k) => (
          <label key={k}>
            {k === "from" ? "Từ ngày" : "Đến ngày"}
            <input
              type="date"
              name={k}
              max={today()}
              value={input[k]}
              onChange={(e) => edit({ ...input, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <button disabled={busy} onClick={() => apply(input)}>
        Áp dụng
      </button>
      <button
        disabled={!data?.lastVisit || busy}
        onClick={() => apply({ from: data.lastVisit, to: today() })}
      >
        Từ buổi tư vấn gần nhất
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
  if (!data)
    return (
      <div className="caseReport">
        {controls}
        {!error && <p>Đang tải…</p>}
      </div>
    );
  const prev = stats(data, data.prev, data.prevEnd),
    cur = stats(data, data.from, data.to);
  const all = [...prev.rows, ...cur.rows],
    forms = distinct(
      all
        .flatMap((r) => [
          ...r.emotions,
          r.body,
          ...(r.symptoms || []),
          ...(r.context || []),
        ])
        .filter(Boolean),
    );
  const goals = [...cur.observations, ...prev.observations].filter(
    (o) => o.plan_id,
  );
  const key = (o) =>
    [o.plan_id, o.plan_rev, o.question, o.unit, o.criteria].join("|");
  const partial = (s) => s.a < info.since_date || s.b > info.through_date;
  const anchor = data.lastVisit || data.from;
  return (
    <div className="caseReport">
      {controls}
      <p>
        Kỳ đã áp dụng {data.from} – {data.to} · Cập nhật {local(data.updated)}
      </p>
      <h3>Hiện trạng của con</h3>
      <p>Lịch tới · {data.nextVisit?.replace("T", " ") || "Chưa có lịch"}</p>
      {data.plans.map((p, i) => (
        <p key={i}>
          {p.title} · {p.goal} · {p.effective}
        </p>
      ))}
      <button onClick={() => apply({ from: anchor, to: data.today })}>
        {data.lastVisit ? "Từ buổi trước" : "Từ đầu kỳ"} đến nay · {anchor}
      </button>
      <div className="counts">
        <span>{data.pending.length} tệp đang xử lý</span>
        <span>
          {data.observations.filter((o) => o.day >= anchor).length} quan sát
        </span>
        <span>
          {data.scores.filter((v) => stamp(v.finished) >= anchor).length} kết
          quả thang đo
        </span>
      </div>
      <details>
        <summary>Nguồn từ {anchor} đến nay</summary>
        {data.pending.map((e) => (
          <p key={e.id}>
            {local(e.sent)} ·{" "}
            {e.state === "MORE" ? "Chờ gia đình bổ sung" : "Chờ chuyên gia xem"}
          </p>
        ))}
        {data.observations
          .filter((o) => o.day >= anchor)
          .map((o) => (
            <p key={o.id}>
              {o.day} · {o.by_name} · {o.question || o.content.emotion} ·{" "}
              {o.content.answer || o.content.text}
            </p>
          ))}
        {data.scores
          .filter((v) => stamp(v.finished) >= anchor)
          .map((v) => (
            <p key={v.id}>
              {local(v.finished)} · {v.form} · {v.score}/70
            </p>
          ))}
      </details>
      <h3>Thay đổi trong quá trình tư vấn</h3>
      <p>Thực hiện kế hoạch · Trạng thái mới nhất</p>
      {data.progress && (
        <div className="cw-stats">
          <div>
            <b>
              {data.progress.recorded}/{data.progress.total}
            </b>
            Đã ghi kết quả
          </div>
          <div>
            <b>{data.progress.waiting}</b>Chờ chuyên gia xem
          </div>
          <div>
            <b>{data.progress.empty}</b>Chưa cập nhật
          </div>
        </div>
      )}
      <p>Kết quả thang đo được tính riêng.</p>
      <select
        aria-label="Biểu hiện"
        value={filter}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="">Tất cả biểu hiện</option>
        {forms.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      {(!prev.all || !cur.all || partial(prev) || partial(cur)) && (
        <p>Thiếu dữ liệu hoặc phạm vi quyền để kết luận xu hướng.</p>
      )}
      <div className="compare">
        {[prev, cur].map((s) => (
          <Period
            key={s.a + filter}
            s={s}
            category={
              all.some((r) => r.emotions.includes(filter))
                ? "emotions"
                : all.some((r) => r.context?.includes(filter))
                  ? "context"
                  : "body"
            }
            filter={filter}
            partial={partial(s)}
          />
        ))}
      </div>
      {distinct(goals.map((o) => o.plan_id)).map((id) => {
        const byPlan = goals.filter((o) => o.plan_id === id);
        const changed =
          distinct(
            byPlan.map((o) =>
              JSON.stringify([o.question, o.method, o.unit, o.criteria]),
            ),
          ).length > 1;
        return (
          <section key={id} className="goal-summary">
            <h4>{byPlan[0].title || "Mục tiêu quan sát"}</h4>
            {changed && (
              <p className="goal-note">
                Tiêu chí quan sát đã thay đổi. Xem kết quả từng kỳ riêng.
              </p>
            )}
            <div
              className="compare"
              role="region"
              aria-label="So sánh hai kỳ quan sát"
              tabIndex={0}
            >
              {[prev, cur].map((s, index) => {
                const rows = s.observations.filter((o) => o.plan_id === id);
                return (
                  <section key={s.a}>
                    <b>{index === 0 ? "Kỳ trước" : "Kỳ hiện tại"}</b>
                    <div>
                      {s.a} – {s.b}
                    </div>
                    {!rows.length && (
                      <p>Chưa có quan sát trong phạm vi được xem.</p>
                    )}
                    {distinct(rows.map(key)).map((version) => (
                      <Goal
                        key={version}
                        rows={rows.filter((o) => key(o) === version)}
                      />
                    ))}
                  </section>
                );
              })}
            </div>
          </section>
        );
      })}
      <details>
        <summary>Số đo theo tháng trọn kỳ chia sẻ</summary>
        {data.measurements.map((m) => (
          <p key={m.month}>
            {m.month} · {m.height} cm · {m.weight} kg
          </p>
        ))}
      </details>
      <details>
        <summary>Kết quả thang đo trong kỳ</summary>
        {data.scores
          .filter((v) => within(stamp(v.finished), data.from, data.to))
          .map((v) => (
            <p key={v.id}>
              {local(v.finished)} · {v.form} · {v.relation} · {v.score}/70
            </p>
          ))}
      </details>
      <h3>Lịch sử và nhận định</h3>
      {data.visits.map((v, i) => (
        <p key={i}>
          Tư vấn · {v.day} · {v.message}
        </p>
      ))}
      {data.changes.map((v, i) => (
        <p key={i}>
          {local(v.changed)} · {v.writer} · {v.title} ·{" "}
          {labels[v.result] || "Đổi lịch từ " + v.due}
        </p>
      ))}
      {data.opinions.map((x) => (
        <article key={x.id + x.rev}>
          <b>
            {x.published ? "Đã phát hành" : "Nháp"} · {x.since_day} –{" "}
            {x.through_day}
          </b>
          {x.since_day === data.from && x.through_day === data.to ? (
            <Comment item={x} busy={busy} save={save} />
          ) : (
            <button
              onClick={() => apply({ from: x.since_day, to: x.through_day })}
            >
              Mở đúng kỳ
            </button>
          )}
          {x.history?.map((h) => (
            <p key={h.rev}>
              {h.author} · {local(h.changed)} · {h.body}
            </p>
          ))}
        </article>
      ))}
      {partial(cur) ? (
        <p>Chọn kỳ nằm trong phạm vi chia sẻ để viết nhận định.</p>
      ) : (
        <Comment save={save} busy={busy} />
      )}
    </div>
  );
}
