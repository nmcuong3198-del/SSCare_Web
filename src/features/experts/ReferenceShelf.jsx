import { useState } from "react";
import api from "@/shared/services/http/axiosClient";
import toast from "react-hot-toast";
import Materials from "./Materials";

const path = "/v1/experts/materials/references";

export default function ReferenceShelf({ info }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pick, setPick] = useState(null);
  const [note, setNote] = useState("");
  const [request, setRequest] = useState("");
  async function refresh() {
    setBusy(true);
    setError("");
    setRows([]);
    try {
      setRows(await api.get(path + "/work/" + info.id));
    } catch {
      setError("Chưa tải được lịch sử gửi. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    if (
      !pick ||
      busy ||
      !window.confirm(
        "Gửi “" +
          pick.title +
          "” (v" +
          pick.version +
          ") đến gia đình " +
          info.nickname +
          "?",
      )
    )
      return;
    setBusy(true);
    try {
      await api.post(path, {
        id: request,
        episode: info.id,
        revision: info.revision,
        material: pick.id,
        note: note.trim(),
      });
      setPick(null);
      setNote("");
      toast.success("Đã gửi tài liệu đến gia đình.");
      await refresh();
    } catch (e) {
      toast.error(
        e.response?.status === 409
          ? "Kiểm tra lại quyền, phiên bản tài liệu và lời nhắn."
          : "Chưa xác nhận được kết quả. Bạn có thể thử gửi lại.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="cw-reference">
      <button
        type="button"
        disabled={busy}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          if (!open) refresh();
        }}
      >
        {open ? "Đóng tài liệu tham khảo" : "Gửi tài liệu tham khảo"}
      </button>
      {open && (
        <fieldset disabled={busy}>
          <p>
            Gia đình <strong>{info.nickname}</strong> sẽ nhận tài liệu trong ứng
            dụng. Không tạo lượt thực hành.
          </p>
          {busy && <p role="status">Đang xử lý…</p>}
          {error ? (
            <div role="alert">
              {error}
              <button type="button" onClick={refresh}>
                Thử lại
              </button>
            </div>
          ) : (
            <>
              {pick ? (
                <>
                  <strong>
                    {pick.title} · v{pick.version}
                  </strong>
                  <button type="button" onClick={() => setPick(null)}>
                    Chọn lại
                  </button>
                  <label>
                    Lời nhắn cho gia đình (không bắt buộc)
                    <textarea
                      maxLength={500}
                      placeholder="Gợi ý cách đọc hoặc xem cùng con, không kèm liên kết"
                      value={note}
                      onChange={(e) => {
                        setNote(e.target.value);
                        setRequest(crypto.randomUUID());
                      }}
                    />
                  </label>
                  <button type="button" className="primary" onClick={send}>
                    Gửi cho gia đình
                  </button>
                </>
              ) : (
                <Materials
                  onPick={(id, title, version) => {
                    setPick({ id, title, version });
                    setRequest(crypto.randomUUID());
                  }}
                />
              )}
              <h4>Đã gửi ({rows.length})</h4>
              {rows.map((row) => (
                <article key={row.id}>
                  <strong>
                    {row.title} · v{row.version}
                  </strong>
                  {row.revoked && <b> · Đã thu hồi</b>}
                  <div>{new Date(row.sent).toLocaleString("vi-VN")}</div>
                  {row.note && <p>{row.note}</p>}
                </article>
              ))}
            </>
          )}
        </fieldset>
      )}
    </section>
  );
}
