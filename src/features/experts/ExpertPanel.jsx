import { useState, useEffect, useRef } from "react";
import api from "@/shared/services/http/axiosClient";
import toast from "react-hot-toast";

const root = "/v1/experts";
const labels = {
  CHECKIN: "Cảm xúc",
  MEASURE: "Số đo",
  ACTION: "Hành động",
  NOTE: "Ghi chú",
  MEDIA: "Ảnh/video được chọn",
  SCALE: "Kết quả thang đo",
  REPORT: "Báo cáo",
};
const states = {
  PENDING: "Chờ nhận lời",
  WAIT_PLAN: "Chờ kế hoạch",
  ACTIVE: "Đang đồng hành",
};
function CaseCard({ item, perform }) {
  const [sources, setSources] = useState(null);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    const reset = () => {
      generation.current++;
      setSources(null);
    };
    window.addEventListener("blur", reset);
    const timer = setInterval(reset, 60000);
    return () => {
      window.removeEventListener("blur", reset);
      clearInterval(timer);
    };
  }, []);
  async function read() {
    const id = ++generation.current;
    setBusy(true);
    setSources(null);
    try {
      const rows = await api.get(root + "/cases/" + item.id + "/sources");
      if (id === generation.current) setSources(rows);
    } catch {
      toast.error("Không còn quyền xem hoặc dữ liệu đã thay đổi.");
    } finally {
      setBusy(false);
    }
  }
  const send = (action, extra = {}) =>
    perform(root + "/care/" + item.id + "/" + action, {
      revision: item.revision,
      ...extra,
    });
  const pending = item.stage === "PENDING";
  return (
    <article>
      <h3>
        {pending ? "Lời mời · " + item.id.slice(0, 8) : item.nickname} ·{" "}
        {states[item.stage]}
      </h3>
      <p>
        {item.scope
          .split(",")
          .map((k) => labels[k])
          .join(" · ")}
      </p>
      <p>
        Kỳ dữ liệu {item.since_date} – {item.through_date}
        <br />
        Hạn chia sẻ {item.valid_until}
      </p>
      {pending ? (
        <>
          <button className="primary" onClick={() => send("ACCEPT")}>
            Nhận lời
          </button>
          <button
            onClick={() => {
              if (window.confirm("Từ chối lời mời này?")) send("DECLINE");
            }}
          >
            Từ chối
          </button>
        </>
      ) : (
        item.nickname && (
          <>
            <button disabled={busy} onClick={read}>
              Xem dữ liệu được chia sẻ
            </button>
            {sources && (
              <section>
                <p>Cảm xúc và số đo trong kỳ</p>
                {!sources.length && <p>Chưa có dữ liệu được chia sẻ.</p>}
                {sources.map((v, i) => (
                  <p key={i}>
                    {v.kind === "MEASURE"
                      ? v.stamp.slice(0, 7) +
                        " · " +
                        v.details.height +
                        " cm · " +
                        v.details.weight +
                        " kg"
                      : v.stamp + " · " + v.details.join(", ")}
                  </p>
                ))}
              </section>
            )}
            {item.guidance && (
              <p style={{ whiteSpace: "pre-wrap" }}>{item.guidance}</p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const value = new FormData(e.currentTarget).get("body").trim();
                if (value && window.confirm("Phát hành lời dặn cho gia đình?"))
                  send("PUBLISH", {
                    body: value,
                    requestId: crypto.randomUUID(),
                  });
              }}
            >
              <label>
                Lời dặn cho gia đình
                <textarea name="body" required maxLength={4000} />
              </label>
              <button className="primary">Phát hành lời dặn</button>
            </form>
          </>
        )
      )}
    </article>
  );
}
function Moderate({ item, perform }) {
  const [ready, setReady] = useState(false);
  return (
    <article>
      <h3>
        {item.sign} · {item.anonymous ? "Ẩn danh" : "Có thể hiển thị tên"}
      </h3>
      {[item.story, item.first_text, item.supplement, item.second_text]
        .filter(Boolean)
        .map((v, i) => (
          <p key={i}>{v}</p>
        ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          const approve = e.nativeEvent.submitter?.value === "yes";
          if (
            approve
              ? !ready || !data.title.trim() || !data.body.trim()
              : !data.reason.trim()
          )
            return toast.error("Kiểm tra nội dung duyệt hoặc lý do từ chối.");
          if (
            window.confirm(
              approve
                ? "Đăng bản đã biên tập vào Thư viện?"
                : "Từ chối chia sẻ tình huống?",
            )
          )
            perform("/admin/experts/community/" + item.id, {
              ...data,
              approve,
            });
        }}
      >
        <label>
          Tiêu đề công khai
          <input maxLength={180} name="title" />
        </label>
        <label>
          Nội dung công khai đã biên tập
          <textarea name="body" maxLength={8000} />
        </label>
        {!item.anonymous && (
          <label>
            Tên hiển thị
            <input name="author" maxLength={80} />
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={ready}
            onChange={(e) => setReady(e.target.checked)}
          />{" "}
          Tôi đã rà soát thông tin nhận diện trong tiêu đề, nội dung và tên hiển
          thị.
        </label>
        <label>
          Lý do nếu từ chối
          <input name="reason" maxLength={1500} />
        </label>
        <button className="primary" value="yes" disabled={!ready}>
          Duyệt đăng
        </button>
        <button value="no">Từ chối</button>
      </form>
    </article>
  );
}
export default function ExpertPanel({ admin, inviteButton, content }) {
  const [mode, setMode] = useState(""),
    [rows, setRows] = useState(null),
    [busy, setBusy] = useState(false),
    [term, setTerm] = useState("");
  const dialog = useRef(null),
    token = useRef(0);
  const url = admin ? "/admin/experts" : root;
  async function open(next) {
    const id = ++token.current;
    setMode(next);
    setRows(null);
    setTerm("");
    if (!dialog.current.open) dialog.current.showModal();
    try {
      const result = await api.get(url + "/" + next);
      if (id === token.current) setRows(result);
    } catch {
      if (id === token.current) setRows(false);
    }
  }
  async function perform(path, data) {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(path, data);
      toast.success("Đã ghi nhận");
      if (dialog.current.open) await open(mode);
    } catch {
      toast.error("Chưa lưu được. Kiểm tra quyền và tải lại dữ liệu.");
    } finally {
      setBusy(false);
    }
  }
  const title = admin ? "Duyệt tình huống gỡ rối" : "Gia đình đồng hành";
  return (
    <div className="carebar">
      {(!admin || content) && (
        <button
          ref={inviteButton}
          onClick={() => open(admin ? "community" : "cases")}
        >
          {title}
        </button>
      )}
      <button onClick={() => open("bell")}>Thông báo</button>
      <dialog
        ref={dialog}
        onClose={() => {
          token.current++;
          setRows(null);
        }}
        aria-label={mode === "bell" ? "Thông báo" : title}
      >
        <div className="carehead">
          <h2>{mode === "bell" ? "Thông báo" : title}</h2>
          <button disabled={busy} onClick={() => open(mode)}>
            Tải lại
          </button>
          <button onClick={() => dialog.current.close()}>Đóng</button>
        </div>
        <fieldset disabled={busy}>
          {mode === "cases" && (
            <input
              type="search"
              placeholder="Tìm tên con hoặc trạng thái"
              value={term}
              onChange={(e) => setTerm(e.target.value.toLowerCase())}
            />
          )}
          {rows === false ? (
            <p>Không tải được dữ liệu.</p>
          ) : !rows ? (
            <p>Đang tải…</p>
          ) : !rows.length ? (
            <p>Chưa có dữ liệu.</p>
          ) : (
            rows.map((item) =>
              mode === "bell" ? (
                <article key={item.id}>
                  {item.message}
                  <br />
                  <small>
                    {new Date(item.created).toLocaleString("vi-VN")}
                  </small>
                </article>
              ) : mode === "community" ? (
                <Moderate key={item.id} item={item} perform={perform} />
              ) : (
                ((item.nickname || "") + " " + states[item.stage])
                  .toLowerCase()
                  .includes(term) && (
                  <CaseCard
                    key={item.id + item.revision}
                    item={item}
                    perform={perform}
                  />
                )
              ),
            )
          )}
        </fieldset>
      </dialog>
    </div>
  );
}
