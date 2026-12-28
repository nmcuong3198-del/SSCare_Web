import { Fragment, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Contact,
  Newspaper,
  Clock,
  ArrowRight,
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Users,
  Wind,
  FileText,
  PlayCircle,
} from "lucide-react";
import api from "@/shared/services/http/axiosClient";
import auth from "@/features/auth/services/authService";
import articles from "../posts/services/articleService";
import { fold } from "./search";
import MaterialReview from "./MaterialReview";
import {
  materialKind,
  materialVersion,
  materialState,
  materialFormats,
  materialStates,
} from "./materialMeta";

const base = "/admin/experts";
const date = (v) =>
  v
    ? new Date(v).toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
const match = (q, ...fields) => fold(fields.join(" ")).includes(fold(q));
const states = {
  APPROVED: "Đã duyệt",
  PENDING: "Chờ duyệt",
  REJECTED: "Từ chối",
  RETURNED: "Yêu cầu bổ sung",
  DRAFT: "Bản nháp",
  MORE: "Yêu cầu sửa",
  REVOKED: "Đã thu hồi",
  RETIRE: "Ngừng chọn mới",
};
function Badge({ state, children }) {
  return (
    <span className="ad-badge" data-state={state}>
      {children || states[state] || "—"}
    </span>
  );
}
function Heading({ title, description, children }) {
  return (
    <div className="ad-title">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}
function Query({ value, set, hint }) {
  return (
    <label>
      Tìm kiếm
      <span className="ad-search">
        <Search size={17} />
        <input
          type="search"
          value={value}
          placeholder={hint}
          onChange={(e) => set(e.target.value)}
        />
      </span>
    </label>
  );
}
function Select({ label, value, set, options, all = "Tất cả" }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        <option value="">{all}</option>
        {Object.entries(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
function Grid({
  rows,
  cols,
  cells,
  detail,
  target,
  limit = 6,
  empty = "Chưa có dữ liệu phù hợp.",
}) {
  const [active, open] = useState(target),
    [page, change] = useState(null);
  const pages = Math.ceil(rows.length / limit),
    current = Math.min(
      page ??
        Math.max(0, Math.floor(rows.findIndex((r) => r.id === target) / limit)),
      Math.max(0, pages - 1),
    ),
    start = current * limit;
  const visible = rows.slice(start, start + limit);
  const jump = (i) => {
    change(i);
    open(null);
  };
  return (
    <div className="ad-grid">
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => (
            <Fragment key={r.id}>
              <tr data-record={r.id}>
                {cells(r, active === r.id, () =>
                  open(active === r.id ? null : r.id),
                ).map((cell, i) => (
                  <td key={cols[i]} data-col={cols[i]}>
                    {cell}
                  </td>
                ))}
              </tr>
              {detail && active === r.id && (
                <tr className="ad-open">
                  <td colSpan={cols.length}>{detail(r)}</td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
      {!rows.length ? (
        <p className="ad-empty">{empty}</p>
      ) : (
        <div className="ad-pages">
          <span>
            Hiển thị {start + 1}–{start + visible.length} trên {rows.length}
          </span>
          <button
            aria-label="Trang trước"
            disabled={!current}
            onClick={() => jump(current - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          {Array.from({ length: pages }, (_, i) => i)
            .filter(
              (i) => i === 0 || i === pages - 1 || Math.abs(i - current) <= 1,
            )
            .map((i, n, all) => (
              <Fragment key={i}>
                {i - all[n - 1] > 1 && <span>…</span>}
                <button
                  aria-current={i === current ? "page" : undefined}
                  onClick={() => jump(i)}
                >
                  {i + 1}
                </button>
              </Fragment>
            ))}
          <button
            aria-label="Trang sau"
            disabled={current + 1 >= pages}
            onClick={() => jump(current + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
async function pendingArticles(live) {
  const result = [];
  for (let page = 0; live(); page++) {
    const data = await articles.getList(page, 100, { status: "pending" });
    if (!Array.isArray(data?.content))
      throw Error("Danh sách bài viết không hợp lệ");
    result.push(...data.content.filter((a) => a.status === "pending"));
    if (data.last || !data.content.length || page + 1 >= (data.totalPages || 1))
      break;
  }
  return result;
}
export function AdminHome({ profiles, allowed, go, profile, refresh }) {
  const [kind, choose] = useState(""),
    [state, set] = useState(""),
    [feed, update] = useState({}),
    [stamp, clock] = useState(() => new Date());
  const content = allowed.includes("materials"),
    navigate = useNavigate();
  useEffect(() => {
    if (!content) return;
    let live = true;
    for (const [k, job] of [
      ["materials", api.get(base + "/materials")],
      ["posts", pendingArticles(() => live)],
    ]) {
      job
        .then((data) => {
          if (live) {
            update((old) => ({ ...old, [k]: data }));
            clock(new Date());
          }
        })
        .catch(() => {
          if (live) update((old) => ({ ...old, [k]: false }));
        });
    }
    return () => {
      live = false;
    };
  }, [content]);
  const groups = [
    {
      key: "people",
      icon: Contact,
      label: "Hồ sơ chuyên gia",
      unit: "hồ sơ",
      enabled: profile,
      rows: profiles
        .filter((p) => p.status === "PENDING")
        .map((p) => ({
          ref: p.id,
          title: [p.form.name, p.form.title].filter(Boolean).join(" – "),
          by: p.form.name,
          version: p.revision,
          time: p.updated,
          again: p.resubmitted,
        })),
    },
    {
      key: "materials",
      icon: BookOpen,
      label: "Tài liệu thực hành",
      unit: "tài liệu",
      enabled: content,
      rows:
        feed.materials &&
        feed.materials
          .filter((m) => m.state === "PENDING")
          .map((m) => ({
            ref: m.id,
            title: m.title,
            by: m.author_name,
            version: m.version,
            time: m.submitted || m.created,
            again: m.version > 1,
          })),
    },
    {
      key: "posts",
      icon: Newspaper,
      label: "Bài viết cộng đồng",
      unit: "bài viết",
      enabled: content,
      rows:
        feed.posts &&
        feed.posts.map((a) => ({
          ref: a.code,
          title: a.title,
          by: a.authorName,
          time: a.createdAt,
        })),
    },
  ].filter((g) => g.enabled);
  const list = groups
    .filter((g) => !kind || kind === g.key)
    .flatMap((g) =>
      (g.rows || []).map((r) => ({
        ...r,
        id: g.key + r.ref,
        kind: g.key,
        label: g.label,
      })),
    )
    .filter((r) => !state || (state === "again") === Boolean(r.again))
    .sort((a, b) => (Date.parse(a.time) || 0) - (Date.parse(b.time) || 0));
  if (!groups.length)
    return (
      <p className="ad-empty">
        {allowed.includes("assign")
          ? "Bạn được giao phân bổ câu hỏi. Mở tab Phân bổ câu hỏi để xử lý."
          : "Bạn chưa được giao nhiệm vụ kiểm duyệt."}
      </p>
    );
  return (
    <>
      <Heading
        title="Tổng quan hàng chờ quản trị"
        description="Theo dõi và xử lý các hồ sơ chuyên gia, tài liệu thực hành và bài viết đang chờ kiểm duyệt."
      >
        <button onClick={refresh} title="Làm mới">
          <Clock size={16} />
          Cập nhật lúc {date(stamp)}
        </button>
      </Heading>
      <div className="ad-stats">
        {groups.map(({ key, label, unit, rows, icon: Icon }) => {
          const again = rows && rows.filter((r) => r.again).length;
          return (
            <button
              key={key}
              onClick={() => {
                if (rows === false) return refresh();
                choose(key);
                set("");
              }}
              aria-pressed={kind === key}
            >
              <Icon />
              <span>{label} chờ duyệt</span>
              <div>
                <b>{rows === false ? "—" : (rows?.length ?? "…")}</b> {unit}
              </div>
              <footer>
                <Badge state={again ? "PENDING" : "normal"}>
                  {rows === false
                    ? "Lỗi tải · Thử lại"
                    : !rows
                      ? "Đang tải…"
                      : again
                        ? "Trong đó " +
                          again +
                          " bản " +
                          (key === "people" ? "đã bổ sung" : "đã chỉnh sửa")
                        : rows.length
                          ? "Đang chờ duyệt"
                          : "Không có mục chờ duyệt"}
                </Badge>
                <ArrowRight size={17} />
              </footer>
            </button>
          );
        })}
      </div>
      <div className="ad-toolbar">
        <h2>
          Hàng chờ cần xử lý <Badge>{list.length} mục</Badge>
        </h2>
        {[{ key: "", label: "Tất cả" }, ...groups].map((g) => (
          <button
            key={g.key}
            aria-pressed={kind === g.key}
            onClick={() => choose(g.key)}
          >
            {g.key === "posts" ? "Bài viết" : g.label}
          </button>
        ))}
        <select
          aria-label="Trạng thái hàng chờ"
          value={state}
          onChange={(ev) => set(ev.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="pending">Chờ duyệt</option>
          <option value="again">Đã bổ sung</option>
        </select>
      </div>
      <Grid
        key={kind + state}
        limit={8}
        rows={list}
        empty={
          groups.some((g) => g.rows === undefined)
            ? "Đang tải…"
            : "Không có yêu cầu phù hợp."
        }
        cols={[
          "Đối tượng / Tiêu đề",
          "Loại yêu cầu",
          "Người gửi",
          "Phiên bản",
          "Thời gian gửi",
          "Trạng thái",
          "Thao tác",
        ]}
        cells={(r) => [
          <strong key="title">{r.title}</strong>,
          <Badge key="type">{r.label}</Badge>,
          r.by || "—",
          r.version != null ? "v" + r.version : "—",
          date(r.time),
          <Badge key="status" state={r.again ? "PENDING" : "normal"}>
            {r.again ? "Đã bổ sung" : "Chờ duyệt"}
          </Badge>,
          <button
            key="open"
            className="ad-primary"
            onClick={() =>
              r.kind === "posts"
                ? navigate("/posts/" + encodeURIComponent(r.ref))
                : go(r.kind, r.ref, true)
            }
          >
            Xem chi tiết
          </button>,
        ]}
      />
    </>
  );
}
export function People({ rows, profile, pending, onDetail }) {
  const [q, query] = useState(""),
    [title, job] = useState(""),
    [status, check] = useState(pending ? "PENDING" : ""),
    [active, toggle] = useState("");
  const working = (p) => p.active && p.approved;
  const list = rows.filter(
    (p) =>
      match(q, p.form.name, p.form.email, p.form.phone, p.public_name) &&
      (!title || title === p.form.title) &&
      (!status || status === p.status) &&
      (!active || (active === "on") === Boolean(working(p))),
  );
  return (
    <>
      <Heading
        title="Quản lý Chuyên gia"
        description="Theo dõi hồ sơ xác minh, trạng thái hoạt động và ca đồng hành của đội ngũ chuyên gia."
      >
        <Badge>
          <Users size={16} />
          {rows.length} chuyên gia
        </Badge>
      </Heading>
      <div className="ad-filters">
        <Query
          value={q}
          set={query}
          hint={
            profile
              ? "Tìm theo tên, email, số điện thoại…"
              : "Tìm theo tên chuyên gia…"
          }
        />
        <Select
          label="Chức danh"
          value={title}
          set={job}
          options={Object.fromEntries(
            rows
              .filter((p) => p.form.title)
              .map((p) => [p.form.title, p.form.title]),
          )}
        />
        {profile && (
          <Select
            label="Xác minh"
            value={status}
            set={check}
            options={Object.fromEntries(
              ["PENDING", "APPROVED", "RETURNED", "REJECTED", "DRAFT"].map(
                (k) => [k, states[k]],
              ),
            )}
          />
        )}
        <Select
          label="Hoạt động"
          value={active}
          set={toggle}
          options={{ on: "Đang hoạt động", off: "Chưa hoạt động / Tạm ngừng" }}
        />
      </div>
      <Grid
        rows={list}
        key={JSON.stringify([q, title, status, active])}
        cols={[
          "Chuyên gia",
          "Chức danh",
          "Xác minh",
          "Hoạt động",
          "Ca đồng hành",
          "Thao tác",
        ]}
        cells={(p) => [
          <div className="ad-person" key="name">
            {p.photo ? (
              <img alt="" src={"data:image/jpeg;base64," + p.photo} />
            ) : (
              <b>
                {(p.form.name || "?")
                  .trim()
                  .split(/\s+/)
                  .slice(-2)
                  .map((t) => t[0])
                  .join("")}
              </b>
            )}
            <div>
              <strong>{p.form.name}</strong>
              {profile && (
                <>
                  <small>{p.form.email}</small>
                  <small>{p.form.phone}</small>
                </>
              )}
            </div>
          </div>,
          p.form.title || "—",
          <Badge key="verify" state={p.status} />,
          <Badge key="state" state={working(p) ? "APPROVED" : "off"}>
            {working(p)
              ? "Đang hoạt động"
              : p.approved
                ? "Tạm ngừng"
                : "Chưa kích hoạt"}
          </Badge>,
          (p.affected ?? 0) + " gia đình",
          <button key="show" onClick={() => onDetail(p.id)}>
            Xem chi tiết
          </button>,
        ]}
      />
    </>
  );
}
export function MaterialList({
  rows,
  target,
  pendingOnly,
  refresh,
  busy,
  save,
  onDetail,
  onBack,
}) {
  const [q, query] = useState(""),
    [format, type] = useState(""),
    [status, check] = useState(pendingOnly ? "PENDING" : ""),
    [breath, update] = useState(null),
    [retry, reload] = useState(0);
  useEffect(() => {
    let live = true;
    api
      .get(base + "/exercises")
      .then((data) => {
        if (live) update(Array.isArray(data) ? data : false);
      })
      .catch(() => {
        if (live) update(false);
      });
    return () => {
      live = false;
    };
  }, [retry]);
  const list = [
    ...(rows || []).map((r) => ({
      ...r,
      kind: materialKind(r),
      display: materialState(r),
    })),
    ...(breath || []).map((r) => ({
      ...r,
      kind: "breath",
      display: "APPROVED",
    })),
  ];
  const results = list.filter(
    (r) =>
      match(
        q,
        r.title,
        r.author_name,
        r.source,
        r.audience,
        r.hint,
        r.kind === "breath" ? "SSCare" : "",
      ) &&
      (!status || status === r.display) &&
      (!format || format === r.kind),
  );
  const selected = target ? list.find((r) => r.id === target) : null;
  const refreshAll = () => {
    refresh();
    reload((n) => n + 1);
  };
  return (
    <>
      <div className="mr-library" hidden={!!target}>
        <Heading
          title="Kho Tài liệu thực hành"
          description="Kiểm duyệt và quản lý video YouTube, tài liệu PDF và bài tập thở tương tác."
        >
          <button
            disabled={!rows}
            onClick={() => {
              check("PENDING");
              query("");
              type("");
            }}
          >
            <Badge state="PENDING">
              {rows ? rows.filter((r) => r.state === "PENDING").length : "—"}{" "}
              tài liệu chờ duyệt
            </Badge>
          </button>
        </Heading>
        <div className="ad-filters">
          <Query value={q} set={query} hint="Tìm theo tên tài liệu, tác giả…" />
          <Select
            label="Định dạng"
            value={format}
            set={type}
            options={materialFormats}
          />
          <Select
            label="Trạng thái"
            value={status}
            set={check}
            options={materialStates}
          />
          <button
            type="button"
            aria-label="Làm mới kho"
            title="Làm mới kho"
            disabled={busy}
            onClick={refreshAll}
          >
            <RefreshCw size={16} />
          </button>
        </div>
        {(rows === false || breath === false) && (
          <p role="alert">Một phần kho chưa tải được. Vui lòng làm mới.</p>
        )}
        <Grid
          rows={results}
          key={JSON.stringify([q, format, status])}
          empty={
            rows === null || breath === null
              ? "Đang tải…"
              : "Không có tài liệu phù hợp."
          }
          cols={[
            "Tên tài liệu & Đối tượng áp dụng",
            "Định dạng",
            "Tác giả / Nguồn",
            "Phiên bản",
            "Đang dùng",
            "Trạng thái",
            "Thao tác",
          ]}
          cells={(r) => {
            const Icon = { video: PlayCircle, pdf: FileText, breath: Wind }[
              r.kind
            ];
            return [
              <div key="title">
                <strong>{r.title}</strong>
                <small>
                  {r.kind === "breath"
                    ? r.hint
                    : "Đối tượng: " + (r.audience || "—")}
                </small>
              </div>,
              <Badge key="format" state={r.kind}>
                <Icon size={15} />
                {materialFormats[r.kind]}
              </Badge>,
              <div key="author">
                {r.kind === "breath"
                  ? "Kho dùng chung SSCare"
                  : r.author_name || r.source || "—"}
                {r.kind !== "breath" &&
                  r.source &&
                  r.source !== r.author_name && <small>{r.source}</small>}
              </div>,
              materialVersion(r),
              r.plans != null ? r.plans + " kế hoạch" : "—",
              <Badge key="state" state={r.display}>
                {r.kind === "breath"
                  ? "Đã phát hành"
                  : materialStates[r.display]}
              </Badge>,
              <button
                key="show"
                className={r.state === "PENDING" ? "ad-primary" : ""}
                onClick={() => onDetail(r.id)}
              >
                {r.kind === "breath" ? "Xem chi tiết" : "Xem & Duyệt"}
              </button>,
            ];
          }}
        />
      </div>
      {target && (
        <MaterialReview
          key={target + ":" + (selected?.display || "")}
          row={selected}
          rows={rows || []}
          pending={!selected && (rows === null || breath === null)}
          failed={!selected && (rows === false || breath === false)}
          busy={busy}
          save={save}
          refresh={refreshAll}
          back={onBack}
        />
      )}
    </>
  );
}
export function Assignments({ profiles, items, save, busy, refresh }) {
  const [q, query] = useState(""),
    [filter, select] = useState("");
  const user = auth.getCurrentUser();
  const staff = profiles.filter((p) => p.approved);
  const list = items.filter(
    (r) =>
      match(q, r.sign, r.story, r.topic, r.impact) &&
      (!filter ||
        (filter === "waiting"
          ? !r.expert
          : filter === "assigned"
            ? r.expert
            : r.safety !== "Không")),
  );
  return (
    <>
      <Heading
        title="Phân bổ câu hỏi"
        description={
          items.filter((r) => !r.expert).length + " câu hỏi chờ phân bổ"
        }
      >
        <button onClick={refresh}>
          <RefreshCw size={15} /> Làm mới
        </button>
      </Heading>
      <fieldset disabled={busy}>
        <div className="ad-panel">
          <h2>Thiết lập tiếp nhận câu hỏi</h2>
          {!staff.length && <p>Chưa có chuyên gia đã duyệt.</p>}
          {staff.map((p) => (
            <label className="intake-row" key={p.id}>
              <input
                type="checkbox"
                disabled={user.id === p.id || (!p.active && !p.intake)}
                checked={!!p.intake}
                onChange={() =>
                  save(base + "/" + p.id, {
                    revision: p.revision,
                    action: p.intake ? "DISABLE" : "ENABLE",
                  })
                }
              />
              <strong>{p.public_name}</strong> ·{" "}
              {p.registered ? "Đã đăng ký" : "Chưa đăng ký"}
              {!p.active && " · Tạm ngừng"}
            </label>
          ))}
        </div>
        <div className="ad-filters">
          <Query value={q} set={query} hint="Tìm câu hỏi hoặc chủ đề…" />
          <Select
            label="Trạng thái"
            options={{
              waiting: "Chờ phân bổ",
              assigned: "Đã phân bổ",
              safety: "Cần rà soát an toàn",
            }}
            value={filter}
            set={select}
          />
        </div>
        {!list.length && <p className="ad-empty">Chưa có câu hỏi phù hợp.</p>}
        {list.map((r) => {
          const owner = staff.find((p) => p.id === r.expert),
            options = staff.filter(
              (p) => p.id !== r.expert && p.active && p.intake,
            );
          return (
            <article
              className="ad-question"
              data-record={r.id}
              key={r.id + ":" + r.revision}
            >
              <h2>{r.sign}</h2>
              <small>
                {[r.age, r.relation, r.topic, date(r.created)]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
              {r.story && <p>{r.story}</p>}
              {r.impact && <p>{r.impact}</p>}
              {r.safety && r.safety !== "Không" && (
                <p className="ad-warning">Cần rà soát an toàn · {r.safety}</p>
              )}
              <p>
                {r.expert
                  ? "Đang phụ trách · " +
                    (owner?.public_name || "Chuyên gia đã được gán")
                  : "Chờ phân bổ"}
              </p>
              <form
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const expert = new FormData(ev.currentTarget).get("expert");
                  if (
                    expert &&
                    (!r.expert ||
                      window.confirm(
                        "Gán lại sẽ xóa bản nháp phản hồi của chuyên gia hiện tại. Tiếp tục?",
                      ))
                  )
                    save(base + "/queue/" + r.id, {
                      expert,
                      revision: r.revision,
                    });
                }}
              >
                <label>
                  Chuyên gia tiếp nhận
                  <select required name="expert" disabled={!options.length}>
                    <option value="">
                      {options.length
                        ? "Chọn chuyên gia"
                        : "Chưa có chuyên gia khác đang nhận câu hỏi"}
                    </option>
                    {options.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.public_name}
                      </option>
                    ))}
                  </select>
                </label>
                <button disabled={!options.length} className="ad-primary">
                  {r.expert ? "Gán lại" : "Phân bổ"}
                </button>
              </form>
            </article>
          );
        })}
      </fieldset>
    </>
  );
}
