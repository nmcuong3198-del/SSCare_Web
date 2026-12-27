import Breathing from "./Breathing";
import { useState, useRef, useEffect } from "react";
import api from "@/shared/services/http/axiosClient";
import toast from "react-hot-toast";
import "./materials.css";

const labels = {
  DRAFT: "Nháp",
  PENDING: "Chờ duyệt",
  MORE: "Cần sửa",
  REJECTED: "Từ chối",
  APPROVED: "Đã duyệt",
  REVOKED: "Thu hồi",
  RETIRE: "Ngừng giao mới",
};
const time = (v) =>
  new Date(v).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
function Preview({ row, path }) {
  const [open, show] = useState(false),
    [pdf, set] = useState(null);
  useEffect(() => {
    if (!open || row.video) return;
    let live = true,
      href;
    api
      .get(path + "/" + row.id + "/pdf", { responseType: "blob" })
      .then((blob) => {
        if (live) {
          href = URL.createObjectURL(blob);
          set(href);
        }
      })
      .catch(() => {
        if (live) toast.error("Không mở được tài liệu.");
      });
    return () => {
      live = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [open, path, row.id, row.video]);
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          set(null);
          show(!open);
        }}
      >
        {open ? "Đóng xem trước" : "Xem trước tài liệu"}
      </button>
      {open &&
        (row.video ? (
          <iframe
            title={row.title}
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            src={"https://www.youtube-nocookie.com/embed/" + row.video}
          />
        ) : pdf ? (
          <>
            <iframe title={row.title} src={pdf} />
            <a href={pdf} download="practice.pdf">
              Tải PDF
            </a>
          </>
        ) : (
          <p>Đang mở PDF…</p>
        ))}
    </div>
  );
}
function Draft({ previous, save, cancel }) {
  const [video, choose] = useState(previous ? !!previous.video : true);
  const key = useRef(null);
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const file = f.get("file");
    if (file?.size > 8388608) {
      toast.error("Tệp vượt quá 8 MiB.");
      return;
    }
    key.current ??= crypto.randomUUID();
    const body = new FormData();
    const command = {
      id: key.current,
      previous: previous?.id,
      shared: f.has("shared"),
    };
    for (const k of ["title", "audience", "source", "instruction", "video"])
      command[k] = f.get(k)?.trim() || "";
    body.set("command", JSON.stringify(command));
    if (file?.size) body.set("file", file);
    save("", body);
  }
  return (
    <form
      onSubmit={submit}
      onChange={() => {
        key.current = null;
      }}
    >
      <h3>{previous ? "Tạo phiên bản mới" : "Thêm tài liệu"}</h3>
      {Object.entries({
        title: "Tên tài liệu",
        audience: "Đối tượng",
        source: "Nguồn",
        instruction: "Mô tả và hướng dẫn",
      }).map(([name, label]) => (
        <label key={name}>
          {label}
          <textarea
            name={name}
            required
            maxLength={2000}
            defaultValue={previous?.[name] || ""}
          />
        </label>
      ))}
      <label>
        Loại tài liệu
        <select
          value={video ? "VIDEO" : "PDF"}
          onChange={(e) => choose(e.target.value === "VIDEO")}
        >
          <option value="VIDEO">Video YouTube</option>
          <option>PDF</option>
        </select>
      </label>
      {video ? (
        <label>
          Đường dẫn YouTube
          <input
            type="url"
            name="video"
            required
            placeholder="https://www.youtube.com/watch?v=..."
            defaultValue={
              previous?.video ? "https://youtu.be/" + previous.video : ""
            }
          />
        </label>
      ) : (
        <label>
          PDF tối đa 8 MiB{" "}
          {previous && !previous.video && "· Để trống để giữ tệp cũ"}
          <input
            type="file"
            name="file"
            required={!previous || !!previous.video}
            accept="application/pdf"
          />
        </label>
      )}
      <label>
        <input
          type="checkbox"
          name="shared"
          defaultChecked={!!previous?.shared}
        />{" "}
        Dùng chung với các chuyên gia khác sau khi duyệt
      </label>
      <button className="primary" type="submit">
        Lưu nháp tài liệu
      </button>
      <button type="button" onClick={cancel}>
        Hủy
      </button>
    </form>
  );
}
export default function Materials({
  admin = false,
  value,
  onPick,
  standalone = false,
  refreshKey,
}) {
  const path = admin ? "/admin/experts/materials" : "/v1/experts/materials";
  const [rows, set] = useState(null),
    [editing, edit] = useState(false),
    [busy, wait] = useState(false),
    [query, search] = useState("");
  const [format, setFormat] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [pending, setPending] = useState(null);
  useEffect(() => {
    if (!admin) return;
    let alive = true;
    api
      .get(path + "/pending-count")
      .then((n) => {
        if (alive && Number.isInteger(n)) setPending(n);
      })
      .catch(() => {
        if (alive) setPending(null);
      });
    return () => {
      alive = false;
    };
  }, [admin, path, refreshKey]);
  useEffect(() => {
    if (!standalone) return;
    let live = true;
    api
      .get(path)
      .then((list) => {
        if (live) set(list);
      })
      .catch(() => {
        if (live) set(false);
      });
    return () => {
      live = false;
    };
  }, [path, standalone, refreshKey]);
  async function load() {
    wait(true);
    try {
      const list = await api.get(path);
      set(list);
      if (admin) setPending(list.filter((x) => x.state === "PENDING").length);
    } catch {
      set(false);
      toast.error("Không tải được tài liệu. Kiểm tra quyền chuyên gia.");
    } finally {
      wait(false);
    }
  }
  async function save(suffix, body) {
    if (busy) return;
    wait(true);
    try {
      await api.post(path + suffix, body);
      edit(false);
      toast.success("Đã cập nhật tài liệu.");
      await load();
    } catch {
      toast.error(
        "Kiểm tra nội dung, định dạng tệp hoặc tải lại phiên bản mới nhất.",
      );
      wait(false);
    }
  }
  function decide(e, r) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      action = f.get("action"),
      reason = f.get("reason").trim();
    if (
      !reason ||
      !window.confirm(
        labels[action] +
          " · " +
          r.title +
          " · v" +
          r.version +
          "?" +
          (action === "REVOKED"
            ? " Gia đình sẽ không mở được tài liệu đã giao. Kết quả cũ được giữ lại."
            : action === "RETIRE"
              ? " Các lượt đã giao vẫn mở được tài liệu."
              : ""),
      )
    )
      return;
    save("/" + r.id, { version: r.version, action, reason });
  }
  const list = (rows || []).filter(
    (r) =>
      (!onPick || r.assignable) &&
      format !== "breath" &&
      (!format ||
        (format === "video") === Boolean(r.video || r.format === "YouTube")) &&
      (onPick || !stateFilter || r.state === stateFilter) &&
      [
        r.title,
        r.author_name,
        r.audience,
        labels[r.state],
        r.video ? "YouTube video" : "PDF",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <section
      className={
        standalone ? "materialShelf standalone-shelf" : "materialShelf"
      }
    >
      <button type="button" disabled={busy} onClick={load}>
        {standalone
          ? rows === false
            ? "Thử tải lại"
            : "Làm mới kho"
          : admin
            ? "Duyệt tài liệu thực hành"
            : onPick
              ? "Chọn video hoặc PDF"
              : "Kho video và PDF"}
      </button>
      {admin && pending !== null && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            search("");
            setStateFilter("PENDING");
            setFormat("");
            load();
          }}
        >
          Tài liệu chờ duyệt ({pending})
        </button>
      )}
      {onPick && value && (
        <button type="button" onClick={() => onPick("")}>
          Bỏ tài liệu đã chọn
        </button>
      )}
      {standalone && !rows && (
        <p>
          {rows === false ? "Không tải được tài liệu." : "Đang tải tài liệu…"}
        </p>
      )}
      {rows && (
        <fieldset disabled={busy}>
          {!standalone && (
            <button
              type="button"
              onClick={() => {
                set(null);
                search("");
                setStateFilter("");
                setFormat("");
                edit(false);
              }}
            >
              Thu gọn kho
            </button>
          )}
          {!admin && !onPick && editing === false && (
            <button
              type="button"
              className="primary"
              onClick={() => edit(null)}
            >
              + Thêm tài liệu mới
            </button>
          )}
          {editing !== false ? (
            <Draft previous={editing} save={save} cancel={() => edit(false)} />
          ) : (
            <>
              <div className={standalone ? "shelf-filters" : undefined}>
                <input
                  type="search"
                  aria-label="Tìm tài liệu"
                  placeholder="Tên, tác giả hoặc đối tượng"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <div className="exgrid">
                  <select
                    aria-label="Định dạng"
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                  >
                    <option value="">Tất cả định dạng</option>
                    {standalone && (
                      <option value="breath">Bài thở tương tác</option>
                    )}
                    <option value="pdf">PDF</option>
                    <option value="video">Video YouTube</option>
                  </select>
                  {!onPick && (
                    <select
                      aria-label="Trạng thái tài liệu"
                      value={stateFilter}
                      onChange={(e) => setStateFilter(e.target.value)}
                    >
                      <option value="">Tất cả trạng thái</option>
                      {Object.entries(labels)
                        .filter(([key]) => !admin || key !== "DRAFT")
                        .map(([key, v]) => (
                          <option key={key} value={key}>
                            {v}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              </div>
              {standalone &&
                (!format || format === "breath") &&
                (!stateFilter || stateFilter === "APPROVED") && (
                  <Breathing standalone admin={admin} query={query} />
                )}
              <div className="ex-count" role="status">
                {format === "breath"
                  ? "Bài thở tương tác"
                  : list.length + " tài liệu PDF / video"}
                {admin && (
                  <button
                    type="button"
                    onClick={() => {
                      search("");
                      setFormat("");
                      setStateFilter("PENDING");
                    }}
                  >
                    Chờ duyệt (
                    {rows.filter((r) => r.state === "PENDING").length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    search("");
                    setFormat("");
                    setStateFilter("");
                  }}
                >
                  Xóa bộ lọc
                </button>
              </div>
              {!list.length &&
                (format !== "breath" ||
                  (stateFilter && stateFilter !== "APPROVED")) && (
                  <p>Chưa có tài liệu phù hợp.</p>
                )}
              {admin && standalone && list.length > 0 && (
                <div className="doc-head" aria-hidden="true">
                  <span>Tên tài liệu &amp; Đối tượng</span>
                  <span>Định dạng</span>
                  <span>Tác giả / Nguồn</span>
                  <span>Phiên bản</span>
                  <span>Đang dùng</span>
                  <span>Trạng thái</span>
                  <span>Thao tác</span>
                </div>
              )}
              {list.map((r) => (
                <article
                  className={admin && standalone ? "review-row" : undefined}
                  data-record={r.id}
                  key={r.id + r.state}
                >
                  <details
                    className="material-detail"
                    open={!admin || !standalone}
                  >
                    <summary className="doc-summary">
                      <strong>
                        {r.title}
                        <small>{r.audience}</small>
                      </strong>
                      <span>
                        {r.format || (r.video ? "Video YouTube" : "PDF")}
                      </span>
                      <span>{r.author_name || r.source}</span>
                      <span>v{r.version}</span>
                      <span>{r.plans ?? 0} kế hoạch</span>
                      <span className="flag">{labels[r.state]}</span>
                      <span>
                        {r.state === "PENDING" ? "Xem & Duyệt" : "Chi tiết"}
                      </span>
                    </summary>
                    <h3>
                      <span className="flag">{r.video ? "Video" : "PDF"}</span>{" "}
                      {r.title} · v{r.version} <small>{labels[r.state]}</small>
                    </h3>
                    <p>
                      {r.author_name} · {r.shared ? "Dùng chung" : "Riêng"} ·{" "}
                      {r.format || (r.video ? "YouTube" : "PDF")} ·{" "}
                      {time(r.submitted || r.created)}
                    </p>
                    {admin && (
                      <p>
                        {r.plans ?? 0} kế hoạch có hành động đang dùng phiên bản
                        này
                      </p>
                    )}
                    {r.retired_at && (
                      <p>
                        Đã ngừng giao mới · {time(r.retired_at)} ·{" "}
                        {r.retirement_reason}
                      </p>
                    )}
                    <p>Đối tượng · {r.audience}</p>
                    <p>Nguồn · {r.source}</p>
                    <p>{r.instruction}</p>
                    {r.reason && (
                      <p>
                        {time(r.reviewed)} · {r.reason}
                      </p>
                    )}
                    {admin && r.version > 1 && (
                      <details>
                        <summary>Lịch sử xét duyệt</summary>
                        {rows
                          .filter(
                            (x) =>
                              x.series === r.series && x.version < r.version,
                          )
                          .map((x) => (
                            <p key={x.id}>
                              v{x.version} · {labels[x.state]} · {x.reason}
                            </p>
                          ))}
                      </details>
                    )}
                    {r.state === "REVOKED" ? (
                      <p>Đã thu hồi. Không thể mở nội dung này.</p>
                    ) : (
                      <Preview row={r} path={path} />
                    )}
                    {onPick ? (
                      <button
                        type="button"
                        className="primary"
                        onClick={() => onPick(r.id, r.title, r.version)}
                      >
                        {value === r.id ? "Đang chọn" : "Gắn tài liệu"}
                      </button>
                    ) : admin ? (
                      ["PENDING", "APPROVED"].includes(r.state) && (
                        <form onSubmit={(e) => decide(e, r)}>
                          <select name="action" required defaultValue="">
                            <option value="">Quyết định</option>
                            {(r.state === "PENDING"
                              ? ["APPROVED", "MORE", "REJECTED"]
                              : r.retired_at
                                ? ["REVOKED"]
                                : ["RETIRE", "REVOKED"]
                            ).map((op) => (
                              <option value={op} key={op}>
                                {labels[op]}
                              </option>
                            ))}
                          </select>
                          <textarea
                            name="reason"
                            placeholder="Lý do"
                            maxLength={1000}
                            required
                          />
                          <button type="submit">
                            {r.state === "APPROVED"
                              ? "Xác nhận thay đổi"
                              : "Xác nhận duyệt tài liệu"}
                          </button>
                        </form>
                      )
                    ) : (
                      r.mine &&
                      r.state !== "REVOKED" &&
                      r.latest &&
                      r.state !== "PENDING" && (
                        <>
                          <button type="button" onClick={() => edit(r)}>
                            Sửa thành phiên bản mới
                          </button>
                          {r.state === "DRAFT" && (
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    "Xóa bản nháp “" +
                                      r.title +
                                      "” · v" +
                                      r.version +
                                      "?",
                                  )
                                )
                                  save(
                                    "/" +
                                      r.id +
                                      "/delete-draft?version=" +
                                      r.version,
                                    {},
                                  );
                              }}
                            >
                              Xóa bản nháp
                            </button>
                          )}
                          {r.state === "DRAFT" && (
                            <button
                              type="button"
                              onClick={() =>
                                save(
                                  "/" + r.id + "/submit?version=" + r.version,
                                  {},
                                )
                              }
                            >
                              Gửi duyệt tài liệu
                            </button>
                          )}
                        </>
                      )
                    )}
                  </details>
                </article>
              ))}
            </>
          )}
        </fieldset>
      )}
    </section>
  );
}
