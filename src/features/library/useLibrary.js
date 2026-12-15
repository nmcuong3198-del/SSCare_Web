import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import auth from "@/features/auth/services/authService";
import { api, catalog, message } from "./libraryApi";

export function useResource(key, load) {
  const [state, set] = useState({});
  const [version, bump] = useState(0);
  const mutate = useCallback(
    (fn) => set((old) => (old.data ? { ...old, data: fn(old.data) } : old)),
    [],
  );
  const retry = useCallback(() => bump((x) => x + 1), []);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const publish = (next) => {
      if (!controller.signal.aborted) set({ key, version, ...next });
    };
    Promise.resolve()
      .then(async () => {
        if (controller.signal.aborted) return;
        if (key === "catalog") await catalog(controller.signal, publish);
        else publish({ data: await load(controller.signal) });
      })
      .catch((err) => publish({ error: message(err) }));
    return () => controller.abort();
  }, [key, version, load]);
  return {
    ...(state.key === key && version === state.version
      ? state
      : { loading: Boolean(key) }),
    retry,
    mutate,
  };
}
export function useSaved(member) {
  const resource = useResource(member ? "saved" : "", api.saved);
  const pending = useRef(new Set());

  const has = (id) => Boolean(resource.data?.some((a) => a.id === id));
  async function toggle(article) {
    const { id } = article;
    if (!resource.data || pending.current.has(id)) return;
    pending.current.add(id);
    const next = !has(id);
    try {
      const result = await api.save(id, next);
      if (result?.saved !== next) {
        toast.error("Chưa thể cập nhật trạng thái lưu bài viết. Vui lòng thử lại.");
        return;
      }
      resource.mutate((items) => {
        const rest = items.filter((row) => row.id !== id);
        return next ? [article, ...rest] : rest;
      });
      toast.success(next ? "Đã lưu bài viết" : "Đã bỏ lưu bài viết");
    } catch (e) {
      toast.error(message(e));
    } finally {
      pending.current.delete(id);
    }
  }
  return { ...resource, has, toggle };
}
export function wasRead(reader, article) {
  try {
    return (
      sessionStorage.getItem(
        "sscare.completed." + reader + "." + article.id,
      ) === "1"
    );
  } catch {
    return false;
  }
}
export function useReading(article, member, reader, body) {
  useEffect(() => {
    if (!article || !body.current) return;
    const node = body.current;
    const storage = () =>
      member ? window.localStorage : window.sessionStorage;
    const key =
      "sscare.read." + reader + "." + article.id + "." + article.contentVersion;
    let seconds = 0,
      max = 0,
      dirty = false,
      sending = false,
      previous = 0;
    try {
      const s = JSON.parse(storage().getItem(key));
      seconds = s?.seconds || 0;
      max = s?.max || 0;
      previous = seconds;
    } catch {
      /* optional */
    }
    const measure = () => {
      const rect = node.getBoundingClientRect();
      if (
        document.hidden ||
        rect.height <= 0 ||
        rect.top >= window.innerHeight ||
        rect.bottom <= 0
      )
        return false;
      const position = Math.min(
        10000,
        Math.floor(((window.innerHeight - rect.top) * 10000) / rect.height),
      );
      if (position > max) {
        max = position;
        dirty = true;
      }
      return true;
    };
    function flush() {
      if (!dirty || sending || (member && auth.getCurrentUser()?.id !== reader))
        return;
      dirty = false;
      sending = true;
      try {
        storage().setItem(key, JSON.stringify({ seconds, max }));
      } catch {
        /* optional */
      }
      api
        .checkpoint(member, article.id, {
          contentVersion: article.contentVersion,
          maxProgressBasisPoints: max,
          activeReadSeconds: seconds,
          clientUpdatedAt: new Date().toISOString(),
        })
        .then((r) => {
          seconds = Math.max(seconds, r.activeReadSeconds || 0);
          max = Math.max(max, r.maxProgressBasisPoints || 0);
          if (r.completedAt || r.newlyCompleted) {
            try {
              sessionStorage.setItem(
                "sscare.completed." + reader + "." + article.id,
                "1",
              );
            } catch {
              /* optional */
            }
          }
          if (r.newlyCompleted) toast.success("Đã ghi nhận bài đã đọc");
        })
        .catch(() => {
          dirty = true;
        })
        .finally(() => {
          sending = false;
        });
    }
    const timer = setInterval(() => {
      if (document.hasFocus() && measure()) {
        seconds++;
        dirty = true;
      }
      if (dirty && seconds - previous >= 10) {
        previous = seconds;
        flush();
      }
    }, 1000);
    const hide = () => {
      if (document.hidden) flush();
    };
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(timer);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hide);
      flush();
    };
  }, [article, member, reader, body]);
}
