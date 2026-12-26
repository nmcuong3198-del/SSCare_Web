import { useState, useEffect, useRef } from "react";
import api from "@/shared/services/http/axiosClient";
import toast from "react-hot-toast";
const roles = {
  PARENT: "Phụ huynh",
  CHILD: "Con",
  MOTHER: "Mẹ",
  FATHER: "Bố",
  GUARDIAN: "Người giám hộ",
};
export default function ScaleOrders({ episode }) {
  const url = "/v1/experts/scales/work/" + episode;
  const [data, set] = useState(null),
    [reload, refresh] = useState(0),
    [busy, wait] = useState(false);
  const pending = useRef({});
  useEffect(() => {
    let live = true;
    api
      .get(url)
      .then((d) => {
        if (live) set(d);
      })
      .catch(() => {
        if (live) set(false);
      });
    return () => {
      live = false;
    };
  }, [url, reload]);
  if (!data)
    return data === false ? (
      <button onClick={() => refresh((x) => x + 1)}>Tải lại thang đo</button>
    ) : (
      <p>Đang tải thang đo…</p>
    );
  const { orders = [], forms = [], results = [], today, through } = data;
  async function save(op, row, ev) {
    ev?.preventDefault();
    const fields = ev ? Object.fromEntries(new FormData(ev.currentTarget)) : {};
    if (op === "CANCEL" && !window.confirm("Hủy yêu cầu thang đo này?")) return;
    const signature = JSON.stringify(fields);
    if (pending.current.signature !== signature)
      pending.current = { signature, id: crypto.randomUUID() };
    wait(true);
    try {
      await api.post(url, {
        op,
        id: row?.id || pending.current.id,
        grant: data.grant,
        rev: row?.rev,
        form: row?.form,
        ...fields,
      });
      pending.current = {};
      set(null);
      refresh((x) => x + 1);
    } catch {
      toast.error(
        "Kiểm tra kỳ chia sẻ, độ tuổi, quyền và phiên bản. Hãy tải lại nếu dữ liệu đã thay đổi.",
      );
    } finally {
      wait(false);
    }
  }
  function dates(s) {
    return (
      <>
        <label>
          Từ ngày
          <input
            type="date"
            name="starts"
            required
            defaultValue={s?.starts || today}
            min={s ? undefined : today}
            max={through}
          />
        </label>
        <label>
          Đến hết ngày
          <input
            type="date"
            name="ends"
            required
            defaultValue={s?.ends || today}
            min={today}
            max={through}
          />
        </label>
      </>
    );
  }
  return (
    <fieldset disabled={busy}>
      <h3>Giao thang đo</h3>
      {!forms.length ? (
        <p>
          Cần quyền dùng PSC-35 và quyền chia sẻ kết quả thang đo của hồ sơ.
        </p>
      ) : (
        <>
          <p>
            PSC-35 · Trẻ từ 8 đến hết 17 tuổi. Chọn đúng người trả lời và thời
            hạn trong kỳ chia sẻ.
          </p>
          <form onSubmit={(e) => save("CREATE", null, e)}>
            <select name="form" required defaultValue="">
              <option value="">Chọn thang đo và người trả lời</option>
              {forms.map((f) => (
                <option key={f.form} value={f.form}>
                  PSC-35 · {roles[f.respondent]}
                </option>
              ))}
            </select>
            {dates()}
            <button type="submit" className="primary">
              Giao đánh giá
            </button>
          </form>
          {orders.map((s) => {
            const open = s.state === "OPEN" && s.ends >= today;
            return (
              <article key={s.id}>
                <strong>
                  {s.form} · {s.starts} – {s.ends}
                </strong>
                <p>
                  {s.state === "DONE"
                    ? "Đã nộp"
                    : s.reason ||
                      (!open ? "Hết hạn" : s.started ? "Đang làm" : "Chưa làm")}
                </p>
                {open && (
                  <form onSubmit={(e) => save("EDIT", s, e)}>
                    {dates(s)}
                    <button type="submit">Đổi thời gian</button>
                    <button type="button" onClick={() => save("CANCEL", s)}>
                      Hủy yêu cầu
                    </button>
                  </form>
                )}
              </article>
            );
          })}
          <h3>Kết quả thang đo trong kỳ chia sẻ</h3>
          {!results.length && <p>Chưa có kết quả.</p>}
          {results.map((v, i) => {
            const prev = results
              .slice(i + 1)
              .find(
                (p) =>
                  p.form === v.form &&
                  p.relation === v.relation &&
                  p.processing_version === v.processing_version &&
                  p.cutoff === v.cutoff,
              );
            return (
              <article key={v.id}>
                <strong>
                  {v.form} · {roles[v.relation]} · {v.score}/70
                </strong>
                <p>
                  {new Date(v.finished).toLocaleString("vi-VN")} ·{" "}
                  {v.request_id ? "Bài được giao" : "Gia đình tự làm"} · Ngưỡng{" "}
                  {v.cutoff}
                </p>
                {prev && (
                  <p>
                    Chênh lệch với lần cùng phiên bản và vai trò ngày{" "}
                    {new Date(prev.finished).toLocaleDateString("vi-VN")} ·{" "}
                    {v.score - prev.score} điểm
                  </p>
                )}
                {!v.seen && (
                  <button
                    onClick={() =>
                      save("SEEN", { id: v.request_id, form: v.form })
                    }
                  >
                    Đánh dấu đã xem
                  </button>
                )}
              </article>
            );
          })}
        </>
      )}
    </fieldset>
  );
}
