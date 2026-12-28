import { useState, useRef } from "react";
import toast from "react-hot-toast";
import api from "@/shared/services/http/axiosClient";
import auth from "@/features/auth/services/authService";
import {
  LockKeyhole,
  Globe,
  GraduationCap,
  Camera,
  BadgeCheck,
  AlertTriangle,
  Upload,
  FileText,
  X,
} from "lucide-react";
import FreePackage from "./FreePackage";
import ScaleLicenses from "./ScaleLicenses";
import { Qualifications, Evidence } from "./Verification";
import { labels, status } from "./expertLabels";
import { Fields } from "./ExpertFields";
const root = "/v1/experts";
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
export default function Profile({ p, save, busy, working }) {
  const [preview, setPreview] = useState(null);
  const dialog = useRef(null);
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
      toast.error(
        "Không đọc được ảnh. Vui lòng chọn ảnh JPEG hoặc PNG hợp lệ.",
      );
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
  const user = auth.getCurrentUser() || {};
  const form = {
    name: user.displayName,
    email: user.email,
    phone: user.phone,
    ...p?.form,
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
    if (reading || busy) return;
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
      data.periods = (data.periods || "")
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
  const pending = p?.status === "PENDING";
  const locked = reading || busy || pending;
  function field(k, caption = labels[k], type = "text", wide = false) {
    return (
      <label className={wide ? "xp-wide" : undefined}>
        {caption}
        {["intro", "experience"].includes(k) ? (
          <textarea required name={k} maxLength={4000} defaultValue={form[k]} />
        ) : (
          <input
            name={k}
            required
            maxLength={250}
            type={type}
            defaultValue={form[k]}
          />
        )}
      </label>
    );
  }
  function heading(Icon, title, privacy) {
    return (
      <h2 className="xp-section-heading">
        <span className="xp-icon">
          <Icon size={20} />
        </span>
        {title}
        {privacy && <span className="xp-pill">{privacy}</span>}
      </h2>
    );
  }
  function showPreview(e) {
    const data = read(e.currentTarget.form);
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
        ].map((k) => [k, data[k]]),
      ),
    );
    dialog.current.showModal();
  }
  return (
    <div className="xp xp-profile">
      <div className="xp-page-head">
        <div>
          <div className="xp-title-line">
            <h1>Hồ sơ đăng ký &amp; Xác minh chuyên môn</h1>
            <span
              className="xp-pill"
              data-tone={
                ["RETURNED", "PENDING"].includes(p?.status)
                  ? "amber"
                  : p?.status === "REJECTED"
                    ? "red"
                    : "blue"
              }
            >
              {status[p?.status || "DRAFT"]}
            </span>
          </div>
          <p>
            Hoàn thiện thông tin xác minh và minh chứng chuyên môn để kích hoạt
            hồ sơ công khai trên hệ thống đồng hành cùng phụ huynh và thanh
            thiếu niên SSCare.
          </p>
        </div>
        <FreePackage />
      </div>
      {p?.active === false && p?.approved && (
        <div role="alert" className="xp-alert">
          Hồ sơ đang tạm ngừng hoạt động.
        </div>
      )}
      {p?.reason && (
        <div role="alert" className="xp-alert">
          <AlertTriangle size={24} />
          <div>
            <strong>Phản hồi từ Quản trị viên SSCare</strong>
            <p>{p.reason}</p>
          </div>
        </div>
      )}
      {pending && (
        <div className="xp-alert" role="status">
          <BadgeCheck size={23} />
          <div>
            <strong>Hồ sơ đang chờ xác minh</strong>
            <p>
              Bạn có thể xem thông tin đã gửi. Chờ quản trị viên xử lý trước khi
              chỉnh sửa.
            </p>
          </div>
        </div>
      )}
      <form id="xp-profile-form" onSubmit={submit}>
        <fieldset disabled={locked}>
          <section className="xp-card xp-section">
            {heading(LockKeyhole, "1. Thông tin liên hệ xác minh", "Riêng tư")}
            <div className="xp-grid xp-three">
              <label>
                Họ và tên
                <input
                  readOnly
                  value={user.fullName || user.displayName || ""}
                />
              </label>
              {field("email", "Email liên hệ *", "email")}
              {field("phone", "Số điện thoại liên hệ *", "tel")}
            </div>
          </section>
          <section className="xp-card xp-section">
            {heading(Globe, "2. Hồ sơ công khai", "Công khai")}
            <div className="ex-photo-edit xp-inset">
              {avatar || (
                <span className="portrait">
                  <Camera size={28} />
                </span>
              )}
              <div>
                <strong>Ảnh đại diện (tùy chọn)</strong>
                <small>
                  JPEG hoặc PNG · Tối đa 1 MiB · Chỉ công khai sau khi duyệt.
                </small>
                {!pending && (
                  <>
                    <label className="ex-choose">
                      <Upload size={15} />{" "}
                      {current ? "Tải ảnh mới" : "Tải ảnh đại diện"}
                      <input
                        type="file"
                        aria-label="Ảnh đại diện"
                        accept="image/jpeg,image/png"
                        onChange={pickPhoto}
                      />
                    </label>
                    {current && (
                      <button type="button" onClick={() => setPhoto("")}>
                        Bỏ ảnh
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
            <div className="xp-grid xp-two">
              {field("name", "Tên hiển thị *")}
              <label>
                Chức danh đăng ký *
                <select
                  name="title"
                  value={profession}
                  onChange={(e) => setProfession(e.target.value)}
                >
                  <option>Nhà tham vấn tâm lý</option>
                  <option>Chuyên gia tâm lý</option>
                </select>
              </label>
              {field("focus", "Lĩnh vực tư vấn *")}
              {field("ages", "Nhóm tuổi tư vấn *")}
              {field("intro", "Giới thiệu bản thân *", "text", true)}
              {field("experience", "Mô tả kinh nghiệm *", "text", true)}
            </div>
          </section>
          <section className="xp-card xp-section">
            {heading(GraduationCap, "3. Trình độ chuyên môn", "Riêng tư")}
            <div className="xp-subhead">
              <h3>Văn bằng / chứng chỉ chính</h3>
              {p?.attached && (
                <span className="xp-pill">Đã lưu minh chứng</span>
              )}
            </div>
            <div className="xp-inset xp-grid xp-proof">
              {field("qualification", "Tên văn bằng / chứng chỉ *")}
              {field("issuer", "Đơn vị cấp *")}
              {field("year", "Năm cấp *")}
              <label>
                Minh chứng (PDF, JPEG, PNG)
                <input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" />
              </label>
            </div>
            <Qualifications
              form={form}
              profession={profession}
              existing={p?.verification?.proofs}
            />
          </section>
        </fieldset>
        <dialog
          ref={dialog}
          className="xp-preview"
          onClose={() => setPreview(null)}
        >
          <div className="xp-subhead">
            <h2>Xem trước hồ sơ công khai</h2>
            <button
              type="button"
              aria-label="Đóng bản xem trước"
              onClick={() => dialog.current.close()}
            >
              <X size={20} />
            </button>
          </div>
          {avatar}
          <Fields form={preview} />
          <button
            type="button"
            className="primary"
            onClick={() => dialog.current.close()}
          >
            Đóng
          </button>
        </dialog>
      </form>
      <section className="xp-card xp-section">
        <h2>
          <FileText size={20} /> Minh chứng đã lưu
        </h2>
        {p?.attached && (
          <button
            type="button"
            onClick={() => download(root + "/me/evidence/" + p.revision)}
          >
            Tải văn bằng đã lưu
          </button>
        )}
        <Evidence p={p} base={root + "/me"} download={download} />
        {!p?.attached && !p?.verification?.proofs?.length && (
          <p>Chưa có tệp minh chứng đã lưu.</p>
        )}
      </section>
      <section className="xp-card xp-section xp-licenses">
        <h2>Thang đo tâm lý áp dụng trong tư vấn</h2>
        {working ? (
          <ScaleLicenses admin={false} expanded />
        ) : (
          <p>
            Bạn có thể đăng ký quyền sử dụng từng thang đo sau khi hồ sơ chuyên
            gia được duyệt và hoạt động.
          </p>
        )}
      </section>
      <section className="xp-card xp-section">
        <h2>Phương thức tham gia trên SSCare</h2>
        <p>Bạn có thể chọn một hoặc cả hai mục.</p>
        <div className="xp-grid xp-two">
          {["wants", "online"].map((k) => (
            <label className="xp-check-card xp-inset" key={k}>
              <input
                type="checkbox"
                form="xp-profile-form"
                disabled={locked}
                name={k}
                defaultChecked={form[k] === "on"}
              />
              <span>
                <strong>{labels[k]}</strong>
                <small>
                  {k === "wants"
                    ? "Quản trị viên xác nhận trước khi bạn được phân câu hỏi."
                    : "Ghi nhận đăng ký khi tính năng ra mắt."}
                </small>
              </span>
            </label>
          ))}
        </div>
      </section>
      {!pending && (
        <div className="verify-actions xp-savebar">
          <button form="xp-profile-form" disabled={locked} formNoValidate>
            Lưu nháp
          </button>
          <button
            disabled={locked}
            className="xp-outline"
            form="xp-profile-form"
            type="button"
            onClick={showPreview}
          >
            Xem trước phần công khai
          </button>
          <button
            form="xp-profile-form"
            disabled={locked}
            value="submit"
            className="primary"
          >
            {reading || busy ? "Đang lưu…" : "Gửi duyệt"}
          </button>
        </div>
      )}
    </div>
  );
}
