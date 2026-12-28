import { useEffect, useState } from "react";
import api from "@/shared/services/http/axiosClient";

const url = "/v1/experts/package/EXPERT";
export default function FreePackage() {
  const [state, setState] = useState("loading");
  useEffect(() => {
    let live = true;
    api
      .get(url)
      .then((data) => {
        if (live) setState(data?.selected ? "active" : "available");
      })
      .catch(() => {
        if (live) setState("error");
      });
    return () => {
      live = false;
    };
  }, []);
  async function choose() {
    setState("loading");
    try {
      const result = await api.post(url, {});
      setState(result?.selected ? "active" : "error");
    } catch {
      setState("error");
    }
  }
  return (
    <section className="ex-free" aria-label="Gói chuyên gia">
      <div>
        <small>Gói hiện hành</small>
        <strong>Gói Chuyên gia Miễn phí</strong>
        <p aria-live="polite">
          {state === "active"
            ? "Đang hoạt động"
            : state === "loading"
              ? "Đang cập nhật…"
              : state === "error"
                ? "Chưa xác nhận được gói."
                : "0 đồng · Không tự động thu phí"}
        </p>
      </div>
      {state !== "active" && (
        <button type="button" disabled={state === "loading"} onClick={choose}>
          {state === "error" ? "Thử chọn lại" : "Chọn gói miễn phí"}
        </button>
      )}
    </section>
  );
}
