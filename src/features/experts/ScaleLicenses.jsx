import { useEffect, useState } from "react";
import api from "@/shared/services/http/axiosClient";
import toast from "react-hot-toast";
const labels = {
  NEW: "Chưa đăng ký",
  PENDING: "Chờ duyệt",
  MORE: "Cần bổ sung",
  APPROVED: "Đủ điều kiện",
  REJECTED: "Từ chối",
  REVOKED: "Thu hồi",
};
export default function ScaleLicenses({ admin, expanded = false }) {
  const path = admin ? "/admin/experts/scales" : "/v1/experts/scales";
  const [items, set] = useState(null),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    let live = true;
    api
      .get(path)
      .then((rows) => {
        if (live) set(rows);
      })
      .catch(() => {
        if (live) toast.error("Không tải được danh mục thang đo.");
      });
    return () => {
      live = false;
    };
  }, [expanded, path]);
  async function load() {
    wait(true);
    try {
      set(await api.get(path));
    } catch {
      set(null);
      toast.error("Không tải được danh mục thang đo.");
    } finally {
      wait(false);
    }
  }
  async function submit(ev, row) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    wait(true);
    try {
      if (admin) {
        const decision = f.get("decision"),
          reason = f.get("reason").trim();
        if (
          !reason ||
          !window.confirm(
            labels[decision] + " · " + row.name + " · " + row.title + "?",
          )
        )
          return;
        await api.post(path + "/" + row.expert + "/" + row.code, {
          decision,
          reason,
          rev: row.rev,
        });
      } else {
        if (f.get("file").size > 5242880) {
          toast.error("Chọn tệp tối đa 5 MiB.");
          return;
        }
        f.set("rev", row.rev);
        await api.post(path + "/apply/" + row.code, f);
      }
      toast.success("Đã cập nhật thang đo.");
      window.dispatchEvent(new Event("expert-activity"));
      await load();
    } catch {
      toast.error("Kiểm tra tệp hoặc tải lại phiên bản mới nhất.");
    } finally {
      wait(false);
    }
  }
  async function proof(row, h) {
    try {
      const blob = await api.get(
        path + "/" + row.expert + "/" + row.code + "/" + h.rev,
        { responseType: "blob" },
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = row.code + "-" + h.rev + "." + h.mime.split("/")[1];
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      toast.error("Không mở được minh chứng.");
    }
  }
  return (
    <section>
      <button disabled={busy} onClick={load}>
        {admin
          ? "Duyệt minh chứng thang đo"
          : expanded
            ? "Làm mới quyền thang đo"
            : "Thang đo áp dụng"}
      </button>
      {items && (
        <fieldset disabled={busy}>
          {!expanded && <button onClick={() => set(null)}>Thu gọn</button>}
          <p>Quyền sử dụng từng thang được duyệt riêng với hồ sơ chuyên gia.</p>
          {!items.length && <p>Chưa có hồ sơ đăng ký.</p>}
          {items.map((row) => (
            <article
              className={expanded ? "xp-scale" : undefined}
              key={row.expert + row.code + row.rev}
            >
              <h3>
                {admin && row.name + " · "}
                {row.title} · {labels[row.state]}
              </h3>
              <p>{row.requirement} · Tối đa 5 MiB</p>
              {row.history.map((h) => (
                <p key={h.rev}>
                  {new Date(h.sent).toLocaleString("vi-VN")} · {labels[h.state]}{" "}
                  {h.reason}
                  {admin && h.mime && (
                    <button onClick={() => proof(row, h)}>
                      Tải minh chứng lần {h.rev}
                    </button>
                  )}
                </p>
              ))}
              {admin
                ? ["PENDING", "APPROVED"].includes(row.state) && (
                    <form onSubmit={(e) => submit(e, row)}>
                      <select name="decision" required defaultValue="">
                        <option value="">Chọn quyết định</option>
                        {(row.state === "APPROVED"
                          ? ["REVOKED"]
                          : ["APPROVED", "MORE", "REJECTED"]
                        ).map((k) => (
                          <option value={k} key={k}>
                            {labels[k]}
                          </option>
                        ))}
                      </select>
                      <textarea
                        name="reason"
                        required
                        maxLength={1000}
                        placeholder="Lý do quyết định"
                      />
                      <button type="submit">Xác nhận quyết định</button>
                    </form>
                  )
                : !["PENDING", "APPROVED"].includes(row.state) && (
                    <form onSubmit={(e) => submit(e, row)}>
                      <input
                        type="file"
                        name="file"
                        accept="application/pdf,image/jpeg,image/png"
                        required
                      />
                      <button type="submit">Gửi minh chứng</button>
                    </form>
                  )}
            </article>
          ))}
        </fieldset>
      )}
    </section>
  );
}
