import FreePackage from "./FreePackage";
import { fold } from "./search";
import ExpertDuties from "./ExpertDuties";
import { Qualifications, Evidence } from "./Verification";
import Materials from "./Materials";

import ScaleLicenses from "./ScaleLicenses";
import CaseWorkspace from "./CaseWorkspace";
import ExpertPanel from "./ExpertPanel";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "@/shared/services/http/axiosClient";
import "./experts.css";
import { useSearchParams } from "react-router-dom";
import auth from "@/features/auth/services/authService";
import Library from "../library/Library";
import { WorkspaceBar, AdminHome, FocusRecord } from "./WorkspaceBar";
import { LockKeyhole, Globe, GraduationCap, Camera } from "lucide-react";
import "./desk.css";

const root = "/v1/experts",
  adminPath = "/admin/experts";
const labels = {
  name: "Tên hiển thị",
  email: "Email",
  phone: "Điện thoại",
  title: "Chức danh",
  ages: "Nhóm tuổi tư vấn",
  focus: "Lĩnh vực",
  intro: "Giới thiệu",
  experience: "Kinh nghiệm",
  major: "Chuyên ngành",
  degree: "Trình độ",
  periods: "Giai đoạn kinh nghiệm",
  counselling: "Bằng thể hiện nội dung tham vấn",
  qualification: "Văn bằng / chứng chỉ",
  issuer: "Đơn vị cấp",
  year: "Năm cấp",
  wants: "Đăng ký trả lời câu hỏi của phụ huynh",
  online: "Đăng ký tư vấn trực tuyến qua SSCare",
  topic: "Chủ đề",
  secondary: "Chủ đề phụ",
  relation: "Quan hệ",
  age: "Nhóm tuổi",
  sign: "Biểu hiện",
  story: "Tình huống",
  context: "Bối cảnh",
  source: "Nguồn quan sát",
  start: "Bắt đầu",
  frequency: "Tần suất",
  trend: "Diễn biến",
  impact: "Ảnh hưởng",
  attempt: "Gia đình đã thử",
  result: "Kết quả",
  need: "Nhu cầu",
  safety: "Lo ngại an toàn",
  author: "Người trả lời",
  sent: "Lúc gửi",
  text: "Nội dung",
  direction: "Hướng tiếp theo",
  clarify: "Câu hỏi làm rõ",
  type: "Loại bổ sung",
};
const status = {
  DRAFT: "Bản nháp",
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  RETURNED: "Cần bổ sung",
  REJECTED: "Từ chối",
  QUEUE: "Chờ phân bổ",
  FIRST: "Chờ phản hồi lượt 1",
  PARENT: "Chờ phụ huynh bổ sung",
  SECOND: "Chờ phản hồi lượt 2",
  CLOSED: "Đã đóng",
};
function Fields({ form }) {
  return (
    <dl>
      {Object.entries(form || {})
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k}>
            <dt>{labels[k]}</dt>
            <dd>
              {k === "periods"
                ? v
                    .split(",")
                    .map((x) => x.replace(":", " – "))
                    .join(", ")
                : v === "on"
                  ? "Có"
                  : k === "sent"
                    ? new Date(v).toLocaleString("vi-VN")
                    : v}
            </dd>
          </div>
        ))}
    </dl>
  );
}
async function download(path) {
  try {
    const file = await api.get(path, { responseType: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    const first = new Uint8Array(await file.slice(0, 1).arrayBuffer())[0];
    a.download =
      "minh-chung." + (first === 37 ? "pdf" : first === 137 ? "png" : "jpg");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } catch {
    toast.error("Không tải được minh chứng. Hãy tải lại trang.");
  }
}
function Profile({ p, save }) {
  const [preview, setPreview] = useState(null);
  const [photo, setPhoto] = useState(undefined);
  const current = photo === undefined ? p?.photo : photo;
  async function pickPhoto(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 1048576)
      return toast.error("Chọn ảnh JPEG hoặc PNG tối đa 1 MiB.");
    setReading(true);
    try {
      const reader = new FileReader();
      const url = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const img = new Image();
      img.src = url;
      await img.decode();
      if (
        Math.max(img.width, img.height) > 4096 ||
        img.width * img.height > 12000000
      ) {
        toast.error("Ảnh vượt giới hạn 4096 px mỗi chiều hoặc 12 MP.");
        return;
      }
      setPhoto(url);
    } catch {
      toast.error("Không đọc được ảnh. Vui lòng chọn ảnh JPEG hoặc PNG hợp lệ.");
    } finally {
      setReading(false);
    }
  }
  const avatar = current && (
    <img
      className="ex-photo"
      src={photo === undefined ? "data:image/jpeg;base64," + current : current}
      alt="Ảnh đại diện chuyên gia"
    />
  );
  const user = auth.getCurrentUser();
  const form = p?.form || {
    name: user.displayName,
    email: user.email,
    phone: user.phone,
  };
  const [profession, setProfession] = useState(
    form.title || "Nhà tham vấn tâm lý",
  );
  const [reading, setReading] = useState(false);
  const read = (e) => Object.fromEntries(new FormData(e));
  async function submit(e) {
    e.preventDefault();
    const submit = e.nativeEvent.submitter?.value === "submit";
    const data = read(e.currentTarget);
    if (reading) return;
    const files = {};
    for (const k of Object.keys(data)) {
      if (typeof data[k] === "string") continue;
      const file = data[k];
      delete data[k];
      if (!file?.size) continue;
      if (file.size > 3145728) return toast.error("Mỗi minh chứng tối đa 3 MB");
      files[k] = file;
    }
    if (submit && !files.file && !p?.attached)
      return toast.error("Vui lòng chọn văn bằng");
    if (!submit)
      data.periods = data.periods
        .split(",")
        .filter((x) => x !== ":")
        .join(",");
    setReading(true);
    try {
      const proofs = {};
      for (const [k, f] of Object.entries(files)) {
        proofs[k] = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(f);
        });
      }
      const file = proofs.file;
      delete proofs.file;
      await save(root + "/me", {
        form: data,
        photo: photo ? photo.split(",")[1] : photo,
        proofs,
        file,
        revision: p?.revision || 0,
        submit,
      });
    } catch {
      toast.error("Không đọc được tệp minh chứng.");
    } finally {
      setReading(false);
    }
  }
  return (
    <article className="verify">
      <div className="desk-title">
        <div>
          <span className="flag">{status[p?.status || "DRAFT"]}</span>
          <h1>Hồ sơ đăng ký &amp; Xác minh chuyên môn</h1>
          <p>
            Hoàn thiện hồ sơ để SSCare xác minh chuyên môn và giới thiệu bạn đến
            các gia đình.
          </p>
        </div>
        <FreePackage />
      </div>
      {p?.active === false && p?.approved && (
        <p role="alert">Hồ sơ đang tạm ngừng hoạt động.</p>
      )}
      {p?.reason && <p role="alert">Phản hồi từ quản trị viên · {p.reason}</p>}
      <Evidence p={p} base={root + "/me"} download={download} />
      {p?.attached && (
        <button onClick={() => download(root + "/me/evidence/" + p.revision)}>
          Tải minh chứng đã lưu
        </button>
      )}
      {p?.status === "PENDING" ? (
        <section className="ex-profile-block">
          {avatar}
          <h3>Đang chờ xác minh</h3>
          <Fields form={form} />
        </section>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={reading}>
            {[
              ["1. Thông tin liên hệ xác minh", ["email", "phone"]],
              [
                "2. Hồ sơ công khai",
                ["name", "title", "ages", "focus", "intro", "experience"],
              ],

              ["3. Trình độ chuyên môn", ["qualification", "issuer", "year"]],
            ].map(([heading, keys]) => (
              <div key={heading} className="ex-profile-block">
                <h3>
                  {keys.includes("name") ? (
                    <Globe />
                  ) : keys.includes("year") ? (
                    <GraduationCap />
                  ) : (
                    <LockKeyhole />
                  )}
                  {heading}
                  <small>
                    {keys.includes("name") ? "Công khai" : "Riêng tư"}
                  </small>
                </h3>
                {keys.includes("name") && (
                  <div className="ex-photo-edit">
                    {avatar || (
                      <span className="portrait">
                        <Camera size={28} />
                      </span>
                    )}
                    {p?.status !== "PENDING" && (
                      <div>
                        <label className="ex-choose">
                          {current ? "Đổi ảnh đại diện" : "Chọn ảnh đại diện"}
                          <input
                            type="file"
                            disabled={reading}
                            accept="image/jpeg,image/png"
                            onChange={pickPhoto}
                          />
                        </label>
                        <small>
                          JPEG hoặc PNG · Tối đa 1 MiB · Ảnh được cắt vuông và
                          chỉ công khai sau khi duyệt.
                        </small>
                        {current && (
                          <button
                            type="button"
                            disabled={reading}
                            onClick={() => setPhoto("")}
                          >
                            Bỏ ảnh
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <div className="exgrid">
                  {keys.includes("email") && (
                    <label>
                      Họ và tên
                      <input
                        readOnly
                        value={user.fullName || user.displayName || ""}
                      />
                    </label>
                  )}
                  {keys.map((k) => (
                    <label key={k}>
                      {labels[k]}
                      {k === "title" ? (
                        <select
                          name={k}
                          value={profession}
                          onChange={(e) => setProfession(e.target.value)}
                        >
                          <option>Nhà tham vấn tâm lý</option>
                          <option>Chuyên gia tâm lý</option>
                        </select>
                      ) : ["intro", "experience"].includes(k) ? (
                        <textarea
                          required
                          name={k}
                          maxLength={4000}
                          defaultValue={form[k]}
                        />
                      ) : (
                        <input
                          name={k}
                          required
                          maxLength={250}
                          type={k === "email" ? "email" : "text"}
                          defaultValue={form[k]}
                        />
                      )}
                    </label>
                  ))}
                  {keys.includes("year") && (
                    <label>
                      Văn bằng PDF, PNG hoặc JPEG · tối đa 3 MB
                      <input
                        name="file"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                      />
                    </label>
                  )}
                </div>
              </div>
            ))}
            <section className="ex-profile-block">
              <Qualifications
                form={form}
                profession={profession}
                existing={p?.verification?.proofs}
              />
              {["wants", "online"].map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    name={k}
                    defaultChecked={form[k] === "on"}
                  />{" "}
                  {labels[k]}
                </label>
              ))}
            </section>
            <div className="verify-actions">
              <button formNoValidate>Lưu nháp</button>
              <button
                type="button"
                onClick={(e) => {
                  const values = read(e.currentTarget.form);
                  setPreview(
                    Object.fromEntries(
                      [
                        "name",
                        "title",
                        "ages",
                        "focus",
                        "intro",
                        "experience",
                        "qualification",
                      ].map((k) => [k, values[k]]),
                    ),
                  );
                }}
              >
                Xem trước hồ sơ công khai
              </button>
              <button value="submit" className="primary">
                Gửi duyệt
              </button>
            </div>{" "}
            {preview && (
              <section>
                <h3>Bản xem trước</h3>
                {avatar}
                <Fields form={preview} />
              </section>
            )}
          </fieldset>
        </form>
      )}
    </article>
  );
}
function Review({ p, save, operations, profile }) {
  const [reason, setReason] = useState("");
  const [section, setSection] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const act = (action, title, needs = false) => (
    <button
      disabled={
        (needs && !reason.trim()) ||
        (action === "RETURNED" && !section) ||
        (action === "APPROVED" &&
          (!confirmed || p.verification?.issues?.length !== 0))
      }
      onClick={() => {
        if (
          window.confirm(
            title +
              " · " +
              p.form.name +
              (action === "PAUSE"
                ? " · Số hồ sơ bị ảnh hưởng " + p.affected
                : "") +
              "?",
          )
        )
          save(adminPath + "/" + p.id, {
            revision: p.revision,
            action,
            reason: needs ? reason.trim() : null,
            section: action === "RETURNED" ? section : null,
            confirmed: action === "APPROVED" && confirmed,
          });
      }}
    >
      {title}
    </button>
  );
  return (
    <article data-record={p.id} className="ex-person">
      <details>
        <summary>
          <span className="ex-avatar" aria-hidden="true">
            {p.photo ? (
              <img
                className="ex-photo"
                alt=""
                src={"data:image/jpeg;base64," + p.photo}
              />
            ) : (
              (p.form.name || "?")
                .trim()
                .split(/\s+/)
                .slice(-2)
                .map((word) => word[0])
                .join("")
                .toUpperCase()
            )}
          </span>
          <span className="ex-person-name">
            {p.form.name || "Chưa đặt tên"}
            <small>
              {p.form.title || (p.public_name !== p.form.name && p.public_name)}
              {profile && (
                <span className="desk-contact">
                  {[p.form.email, p.form.phone].filter(Boolean).join(" · ")}
                </span>
              )}
            </small>
          </span>
          <span className="ex-badges">
            {profile && <span data-state={p.status}>{status[p.status]}</span>}
            {p.resubmitted && <span>Đã bổ sung</span>}
            {p.approved && p.active && (
              <span data-state="APPROVED">Đang hoạt động</span>
            )}
            {p.approved && p.affected != null && (
              <span>{p.affected} ca đồng hành</span>
            )}
            {!p.active && <span data-state="PAUSED">Tạm ngừng</span>}
            {operations && p.active && p.approved && (
              <span>{p.intake ? "Đang nhận câu hỏi" : "Tắt nhận câu hỏi"}</span>
            )}
          </span>
        </summary>
        {profile && (
          <p>
            {p.package_code === "FREE"
              ? "Gói miễn phí · Đang sử dụng"
              : "Chưa chọn gói"}
          </p>
        )}
        {profile && (
          <>
            <Fields form={p.form} />
            <Evidence
              p={p}
              base={adminPath + "/" + p.id}
              admin
              download={download}
            />
            {p.attached && (
              <button
                onClick={() =>
                  download(adminPath + "/" + p.id + "/evidence/" + p.revision)
                }
              >
                Tải minh chứng
              </button>
            )}
            <p>{p.reason}</p>
          </>
        )}
        {p.status === "PENDING" && (
          <>
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />{" "}
              Tôi đã đối chiếu thông tin, kinh nghiệm và từng minh chứng với bản
              gốc.
            </label>
            <label>
              Mục yêu cầu bổ sung
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
              >
                <option value="">Chọn mục khi yêu cầu bổ sung</option>
                {[
                  "Thông tin cá nhân",
                  "Văn bằng",
                  "Kinh nghiệm",
                  "Đào tạo tham vấn",
                  "Thực hành",
                  "Trẻ và gia đình",
                ].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <textarea
          maxLength={1950}
          placeholder="Mục cần sửa và lý do"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {p.status === "PENDING" && (
          <>
            {act("APPROVED", "Duyệt")}
            {act("RETURNED", "Yêu cầu bổ sung", true)}
            {act("REJECTED", "Từ chối", true)}
          </>
        )}
        {operations && p.approved && (
          <>
            <p>Bản công khai · {p.public_name}</p>
            {p.active &&
              act(
                p.intake ? "DISABLE" : "ENABLE",
                p.intake ? "Tắt nhận câu hỏi" : "Bật nhận câu hỏi",
              )}
            {act(
              p.active ? "PAUSE" : "RESUME",
              p.active ? "Tạm ngừng" : "Khôi phục",
              p.active,
            )}
          </>
        )}
      </details>
    </article>
  );
}
function Ticket({ q, save }) {
  return (
    <article data-record={q.id}>
      <span className="flag">{status[q.stage]}</span>{" "}
      {q.created && <time>{new Date(q.created).toLocaleString("vi-VN")}</time>}
      <h3>{q.form.sign}</h3>
      <Fields
        form={Object.fromEntries(
          Object.entries(q.form).filter(([k]) => k !== "sign"),
        )}
      />
      {q.first_reply && (
        <>
          <h4>Phản hồi lượt 1</h4>
          <Fields form={q.first_reply} />
        </>
      )}
      {q.follow_up && (
        <>
          <h4>Bổ sung</h4>
          <Fields form={q.follow_up} />
        </>
      )}
      {q.second_reply && <Fields form={q.second_reply} />}
      {["FIRST", "SECOND"].includes(q.stage) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(root + "/inbox/" + q.id, {
              revision: q.revision,
              form: Object.fromEntries(new FormData(e.currentTarget)),
              draft: e.nativeEvent.submitter?.value === "draft",
            });
          }}
        >
          <label>
            Nội dung tư vấn
            <textarea name="text" required defaultValue={q.draft?.text} />
          </label>
          <label>
            Hướng tiếp theo
            <input
              name="direction"
              required
              defaultValue={q.draft?.direction}
            />
          </label>
          {q.stage === "FIRST" && (
            <label>
              Câu hỏi cần làm rõ (nếu có)
              <input name="clarify" defaultValue={q.draft?.clarify} />
            </label>
          )}
          <button formNoValidate value="draft">
            Lưu nháp
          </button>
          <button className="primary">Gửi phản hồi</button>
        </form>
      )}
    </article>
  );
}
export default function Experts({ admin = false }) {
  const [params] = useSearchParams();
  return (
    <Desk
      admin={admin}
      key={String(admin) + ":" + (params.get("event") || "")}
    />
  );
}
function Desk({ admin }) {
  const [stage, setStage] = useState("");
  const [review, setReview] = useState("");
  const [activity, setActivity] = useState("");
  const [title, setTitle] = useState("");
  const [params, setParams] = useSearchParams();
  const [reload, setReload] = useState(0),
    [data, setData] = useState(null),
    [busy, setBusy] = useState(false),
    [filter, setFilter] = useState("");
  useEffect(() => {
    let live = true;
    async function load() {
      const duties = admin ? await api.get(adminPath + "/duties") : [];
      const can = (task) => duties.includes(task);
      const [profiles, queue, staff] = await Promise.all([
        !admin
          ? api.get(root + "/me")
          : can("PROFILE")
            ? api.get(adminPath)
            : can("OPERATIONS")
              ? api.get(adminPath + "/operations").then((rows) =>
                  rows.map((p) => ({
                    ...p,
                    form: { name: p.public_name },
                    status: "APPROVED",
                  })),
                )
              : [],
        admin && can("OPERATIONS") ? api.get(adminPath + "/queue") : [],
        admin && can("MANAGE") ? api.get(adminPath + "/staff") : [],
      ]);
      if (!live) return;
      const working = !admin && profiles[0]?.approved && profiles[0]?.active;
      const items = working
        ? await api.get(root + "/inbox").catch(() => null)
        : queue;
      if (live) {
        setData({ admin, profiles, items, staff, duties });
      }
    }
    load().catch(() => {
      if (live) setData({ error: true });
    });
    return () => {
      live = false;
    };
  }, [admin, reload]);
  async function save(url, body) {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(url, body);
      toast.success("Đã lưu");
      setReload((v) => v + 1);
    } catch (e) {
      toast.error(
        e.response?.data?.detail ||
          e.response?.data?.message ||
          "Không lưu được. Kiểm tra thông tin và tải lại.",
      );
    } finally {
      setBusy(false);
    }
  }
  const can = (task) => data?.admin === admin && data?.duties?.includes(task);
  const profile = can("PROFILE"),
    operations = can("OPERATIONS"),
    content = can("CONTENT");
  const profiles = data?.profiles || [],
    items = data?.items || [];
  const working = !admin && profiles[0]?.approved && profiles[0]?.active;
  const available = profiles.filter((p) => p.status !== "DRAFT" || p.approved);
  function filterReview(next) {
    setReview(next);
    setTitle("");
    setActivity("");
    setFilter("");
  }
  const shown = available.filter(
    (p) =>
      (!review ||
        (review === "RESUBMITTED" ? p.resubmitted : p.status === review)) &&
      (!activity || (activity === "active") === p.active) &&
      (!title || title === p.form.title) &&
      fold(
        [
          p.form.name,
          p.form.email,
          p.form.phone,
          p.form.title,
          status[p.status],
        ].join(" "),
      ).includes(fold(filter)),
  );
  const tickets = items.filter(
    (q) =>
      (!stage || q.stage === stage) &&
      fold(
        [q.sign, q.topic, q.form?.topic, q.form?.sign, status[q.stage]].join(
          " ",
        ),
      ).includes(fold(filter)),
  );

  const allowed = admin
    ? [
        "admin",
        ...(profile || operations ? ["people"] : []),
        ...(content ? ["materials", "community"] : []),
        ...(operations ? ["assign"] : []),
      ]
    : [
        "profile",
        ...(working
          ? ["materials", "articles", "questions", "work", "invites"]
          : []),
      ];
  const tab = allowed.includes(params.get("tab"))
    ? params.get("tab")
    : allowed[0];
  const second = tab === "questions" || tab === "assign";
  function go(next, target) {
    setParams({ tab: next, ...(target ? { target } : {}) });
    setStage("");
    setFilter("");
    filterReview("");
    window.scrollTo(0, 0);
  }
  return (
    <div className="desk">
      <WorkspaceBar
        admin={admin}
        allowed={allowed}
        tab={tab}
        go={go}
        count={
          items.filter((i) => ["FIRST", "SECOND"].includes(i.stage)).length
        }
      />
      <div className="experts" key={tab}>
        <FocusRecord
          target={params.get("target")}
          eventId={params.get("event")}
        />
        {!data ? (
          <p>Đang tải…</p>
        ) : data.error ? (
          <button onClick={() => setReload((x) => x + 1)}>
            Không tải được dữ liệu · Thử lại
          </button>
        ) : tab === "admin" ? (
          <>
            <AdminHome
              key={reload}
              profiles={available}
              items={items}
              allowed={allowed}
              go={go}
              profile={profile}
              refresh={() => setReload((x) => x + 1)}
            />
            {can("MANAGE") && (
              <ExpertDuties staff={data.staff} save={save} busy={busy} />
            )}
            {profile && <ScaleLicenses admin />}
          </>
        ) : tab === "work" ? (
          <CaseWorkspace
            onInvites={() => go("invites")}
            onQuestions={() => go("questions")}
          />
        ) : tab === "community" || tab === "invites" ? (
          <ExpertPanel admin={admin} />
        ) : tab === "materials" ? (
          <>
            <Materials standalone admin={admin} refreshKey={reload} />
          </>
        ) : tab === "articles" ? null : (
          <>
            {(admin || second) && (
              <button
                className="desk-refresh"
                onClick={() => setReload((x) => x + 1)}
              >
                Làm mới
              </button>
            )}
            <fieldset disabled={busy}>
              {admin && !second && profile && (
                <section className="ex-queue" aria-label="Tổng quan hồ sơ">
                  {[
                    ["", "Tất cả hồ sơ", available.length],
                    [
                      "PENDING",
                      "Hồ sơ chờ duyệt",
                      available.filter((p) => p.status === "PENDING").length,
                    ],
                    [
                      "RESUBMITTED",
                      "Trong đó đã bổ sung",
                      available.filter((p) => p.resubmitted).length,
                    ],
                  ].map(([value, label, count]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={review === value}
                      onClick={() => filterReview(value)}
                    >
                      <span>
                        {label} <b>{count}</b>
                      </span>
                    </button>
                  ))}
                </section>
              )}
              {second && (
                <div className="stage-tabs">
                  {["", ...new Set(items.map((q) => q.stage))].map((k) => (
                    <button
                      key={k}
                      aria-pressed={k === stage}
                      onClick={() => setStage(k)}
                    >
                      {k ? status[k] : "Tất cả"} ·{" "}
                      {items.filter((q) => !k || q.stage === k).length}
                    </button>
                  ))}
                </div>
              )}
              {(admin || second) && (
                <input
                  type="search"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value.toLowerCase())}
                  aria-label={second ? "Tìm câu hỏi" : "Tìm hồ sơ"}
                  placeholder={
                    second
                      ? "Tìm nội dung, chủ đề hoặc trạng thái"
                      : profile
                        ? "Tìm tên, email hoặc số điện thoại"
                        : "Tìm tên chuyên gia"
                  }
                />
              )}
              {!second ? (
                admin ? (
                  <>
                    <div className="exgrid ex-filter">
                      {profile && (
                        <>
                          <select
                            aria-label="Chức danh"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                          >
                            <option value="">Tất cả chức danh</option>
                            {[
                              ...new Set(
                                available
                                  .map((p) => p.form.title)
                                  .filter(Boolean),
                              ),
                            ].map((t) => (
                              <option key={t}>{t}</option>
                            ))}
                          </select>
                          <select
                            aria-label="Trạng thái hồ sơ"
                            value={review}
                            onChange={(e) => setReview(e.target.value)}
                          >
                            <option value="">Tất cả trạng thái hồ sơ</option>
                            <option value="RESUBMITTED">
                              Chờ duyệt sau bổ sung
                            </option>
                            {[
                              "DRAFT",
                              "PENDING",
                              "APPROVED",
                              "RETURNED",
                              "REJECTED",
                            ].map((t) => (
                              <option key={t} value={t}>
                                {status[t]}
                              </option>
                            ))}
                          </select>
                        </>
                      )}
                      <select
                        aria-label="Hoạt động"
                        value={activity}
                        onChange={(e) => setActivity(e.target.value)}
                      >
                        <option value="">Tất cả hoạt động</option>
                        <option value="active">Đang hoạt động</option>
                        <option value="paused">Tạm ngừng</option>
                      </select>
                    </div>
                    <div className="ex-count" role="status">
                      <span>
                        {shown.length} / {available.length} hồ sơ
                      </span>
                      <button type="button" onClick={() => filterReview("")}>
                        Xóa bộ lọc
                      </button>
                    </div>
                    {!shown.length && (
                      <div className="ex-empty">
                        <strong>Không có hồ sơ phù hợp.</strong>
                        <p>
                          Thử đổi từ khóa hoặc xóa bộ lọc để xem lại danh sách.
                        </p>
                      </div>
                    )}
                    {shown.map((p) => (
                      <Review
                        operations={operations}
                        profile={profile}
                        key={p.id + p.revision}
                        p={p}
                        save={save}
                      />
                    ))}
                  </>
                ) : (
                  <Profile
                    p={profiles[0]}
                    key={profiles[0]?.revision}
                    save={save}
                  />
                )
              ) : data.items === null ? (
                <p role="alert">Không tải được hộp thư. Hãy bấm Làm mới.</p>
              ) : tickets.length === 0 ? (
                <p>
                  {filter ? "Không có câu hỏi phù hợp." : "Chưa có câu hỏi."}
                </p>
              ) : (
                tickets.map((q) =>
                  admin ? (
                    <article data-record={q.id} key={q.id + q.revision}>
                      <span className="flag">{q.topic}</span>{" "}
                      {q.created && (
                        <time>
                          {new Date(q.created).toLocaleString("vi-VN")}
                        </time>
                      )}
                      <h3>{q.sign}</h3>
                      <p>
                        {status[q.stage]} · Lo ngại an toàn: {q.safety}
                      </p>
                      <p>
                        Phụ trách ·{" "}
                        {profiles.find((p) => p.id === q.expert)?.public_name ||
                          "Chờ phân bổ"}
                      </p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          save(adminPath + "/queue/" + q.id, {
                            revision: q.revision,
                            expert: new FormData(e.currentTarget).get("expert"),
                          });
                        }}
                      >
                        <select required name="expert">
                          <option value="">Chọn chuyên gia</option>
                          {profiles
                            .filter(
                              (p) =>
                                p.approved &&
                                p.active &&
                                p.intake &&
                                p.id !== q.expert,
                            )
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.public_name}
                              </option>
                            ))}
                        </select>
                        <button className="primary">
                          {q.expert ? "Gán lại" : "Phân bổ"}
                        </button>
                      </form>
                    </article>
                  ) : (
                    <Ticket key={q.id + q.revision} q={q} save={save} />
                  ),
                )
              )}
            </fieldset>
            {working && !second && <ScaleLicenses admin={false} />}
          </>
        )}
      </div>
      {tab === "articles" && <Library />}
    </div>
  );
}
