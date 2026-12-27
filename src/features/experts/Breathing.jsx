import { fold } from "./search";
import { Wind, Waves, Cloud, Leaf, Droplets } from "lucide-react";
import { useState, useEffect } from "react";
import api from "@/shared/services/http/axiosClient";
import "./practice.css";
const names = ["Hít vào", "Giữ hơi", "Thở ra", "Chờ"];
export function Player({ item }) {
  const [running, start] = useState(false),
    [elapsed, tick] = useState(0),
    [seconds, show] = useState(false),
    [still, reduce] = useState(
      () =>
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
        false,
    );
  const cycle = item.phases.reduce((a, b) => a + b, 0),
    total = item.prep + item.rounds * cycle,
    done = elapsed >= total;
  useEffect(() => {
    if (!running || done) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const delta = (now - last) / 1000;
      last = now;
      tick((t) => Math.min(total, t + delta));
    }, 100);
    function hide() {
      if (document.hidden) start(false);
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [running, done, total]);
  const t = elapsed - item.prep;
  let p = 0,
    f = t % cycle;
  while (p < item.phases.length - 1 && f >= item.phases[p])
    f -= item.phases[p++];
  const progress = still ? 0 : f / item.phases[p];
  const level = done || t < 0 ? 0 : [progress, 1, 1 - progress, 0][p];
  const left = Math.ceil(t < 0 ? -t : item.phases[p] - f);
  return (
    <div className="breathBox">
      <h3>
        {item.title} · {item.hint}
      </h3>
      <p>
        {item.phases.map((n, i) => names[i] + " " + n + " giây").join(" · ")}
      </p>
      <div className="breathCup">
        <div style={{ height: 10 + level * 80 + "%" }} />
      </div>
      <strong>
        {done ? "Đã kết thúc" : t < 0 ? "Bạn chuẩn bị nhé" : names[p]}
      </strong>
      <p>
        {done
          ? "Bạn đã hoàn thành phiên tập"
          : "Vòng " +
            (Math.max(0, Math.floor(t / cycle)) + 1) +
            " / " +
            item.rounds}
      </p>
      {!done && (
        <div aria-label={left + " giây"}>
          {seconds ? left + " giây" : "● ".repeat(left)}
        </div>
      )}
      <label>
        <input
          type="checkbox"
          checked={seconds}
          onChange={() => show(!seconds)}
        />{" "}
        Hiện giây
      </label>
      <label>
        <input
          type="checkbox"
          checked={still}
          onChange={() => reduce(!still)}
        />{" "}
        Giảm chuyển động
      </label>
      <div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            if (done) tick(0);
            start(done || !running);
          }}
        >
          {done
            ? "Tập lại"
            : running
              ? "Tạm dừng"
              : elapsed
                ? "Tiếp tục"
                : "Bắt đầu"}
        </button>
        <button
          type="button"
          onClick={() => {
            start(false);
            tick(0);
          }}
        >
          Kết thúc
        </button>
      </div>
    </div>
  );
}
export default function Breathing({
  admin = false,
  value,
  onPick,
  standalone = false,
  query = "",
}) {
  const [rows, set] = useState(null),
    [id, select] = useState(value || ""),
    [retry, bump] = useState(0);
  useEffect(() => {
    let live = true;
    api
      .get(admin ? "/admin/experts/exercises" : "/v1/experts/exercises")
      .then((x) => {
        if (live) set(x);
      })
      .catch(() => {
        if (live) set(false);
      });
    return () => {
      live = false;
    };
  }, [admin, retry]);
  const visible = (rows || []).filter((x) =>
    fold(x.title + " " + x.hint).includes(fold(query)),
  );
  const item = visible.find((x) => x.id === id);
  return (
    <details open={standalone} className="breathLibrary">
      <summary>
        {standalone
          ? "Bài tập thở tương tác tích hợp sẵn"
          : "Tài liệu thực hành · Bài thở"}{" "}
        {item && " · " + item.title}
      </summary>
      {rows === false ? (
        <button type="button" onClick={() => bump((x) => x + 1)}>
          Thử tải lại
        </button>
      ) : !rows ? (
        <p>Đang tải…</p>
      ) : (
        <>
          <div className={standalone ? "breath-tiles" : undefined}>
            {!visible.length && <p>Không có bài thở phù hợp.</p>}
            {visible.map((x, i) => {
              const Icon = [Wind, Waves, Cloud, Leaf, Droplets][i % 5];
              return (
                <button
                  type="button"
                  key={x.id}
                  className={x.id === id ? "primary" : ""}
                  onClick={() => {
                    select(x.id);
                    onPick?.(x.id);
                  }}
                >
                  {standalone ? (
                    <>
                      <Icon />
                      <strong>{x.title}</strong>
                      <small>{x.hint}</small>
                      <span>{id === x.id ? "Đang chọn" : "Tập thử →"}</span>
                    </>
                  ) : (
                    x.title + " · " + x.hint
                  )}
                </button>
              );
            })}
          </div>
          {onPick && (
            <button
              type="button"
              onClick={() => {
                select("");
                onPick("");
              }}
            >
              Bỏ chọn
            </button>
          )}
          {item && <Player key={id} item={item} />}
        </>
      )}
    </details>
  );
}
