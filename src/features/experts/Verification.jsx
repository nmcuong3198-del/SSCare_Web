import { useState } from "react";

const folders = {
  FAMILY: "Làm việc với trẻ hoặc gia đình",
  TRAINING: "Chứng chỉ đào tạo tham vấn",
  PRACTICE: "Thực hành có giám sát hoặc xác nhận công tác",
};
const decisions = {
  APPROVED: "Đã duyệt",
  RETURNED: "Cần bổ sung",
  REJECTED: "Từ chối",
  PAUSE: "Tạm ngừng",
  RESUME: "Khôi phục",
  ENABLE: "Bật nhận câu hỏi",
  DISABLE: "Tắt nhận câu hỏi",
};
const monthIndex = (value) => {
  if (!/^[0-9]{4}-(0[1-9]|1[012])$/.test(value)) return NaN;
  return Number(value.slice(0, 4)) * 12 + Number(value.slice(5));
};
export function Qualifications({ form, profession, existing = [] }) {
  const [periods, setPeriods] = useState(() =>
    form.periods ? form.periods.split(",").map((x) => x.split(":")) : [],
  );
  const [major, setMajor] = useState(form.major || "");
  const [covered, setCovered] = useState(form.counselling === "on");
  const now = new Date()
    .toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
    .slice(0, 7);
  const months = new Set();
  let valid = true;
  for (const [a, b] of periods) {
    if (!a || !b || a < "1900-01" || b > now || a > b) {
      valid = false;
      continue;
    }
    for (let n = monthIndex(a); n <= monthIndex(b); n++) months.add(n);
  }
  function change(i, j, v) {
    setPeriods(
      periods.map((r, k) => (k === i ? r.map((x, l) => (l === j ? v : x)) : r)),
    );
  }
  const psychologist = profession === "Chuyên gia tâm lý";
  const extra = !psychologist && major === "Tâm lý học" && !covered;
  return (
    <section className="ex-verify">
      <h3>Trình độ và kinh nghiệm</h3>
      <div className="exgrid">
        <label>
          Trình độ
          <select name="degree" defaultValue={form.degree || ""} required>
            <option value="">Chọn trình độ</option>
            <option>Đại học</option>
            <option>Thạc sĩ</option>
            <option>Tiến sĩ</option>
          </select>
        </label>
        <label>
          Chuyên ngành
          <select
            name="major"
            required
            value={major}
            onChange={(e) => setMajor(e.target.value)}
          >
            <option value="">Chọn chuyên ngành</option>
            <option>Tâm lý học</option>
            <option>Tham vấn tâm lý</option>
          </select>
        </label>
      </div>
      {!psychologist && major === "Tâm lý học" && (
        <label>
          <input
            type="checkbox"
            name="counselling"
            checked={covered}
            onChange={(e) => setCovered(e.target.checked)}
          />{" "}
          Bằng cấp thể hiện nội dung tham vấn
        </label>
      )}
      <p>
        {psychologist
          ? "Cần bằng thạc sĩ trở lên về tâm lý học và ít nhất 24 tháng kinh nghiệm phù hợp."
          : "Cần bằng đại học trở lên về tâm lý học hoặc tham vấn tâm lý."}
      </p>
      <input
        type="hidden"
        name="periods"
        value={periods.map((r) => r.join(":")).join(",")}
      />
      {periods.map(([a, b], i) => (
        <div className="ex-period" key={i}>
          <label>
            Từ tháng
            <input
              type="month"
              min="1900-01"
              max={now}
              required
              value={a}
              onChange={(e) => change(i, 0, e.target.value)}
            />
          </label>
          <label>
            Đến tháng
            <input
              type="month"
              min={a || "1900-01"}
              max={now}
              required
              value={b}
              onChange={(e) => change(i, 1, e.target.value)}
            />
          </label>
          <button
            type="button"
            aria-label={"Xóa giai đoạn " + (i + 1)}
            onClick={() => setPeriods(periods.filter((_, j) => j !== i))}
          >
            Xóa
          </button>
        </div>
      ))}
      <button type="button" onClick={() => setPeriods([...periods, ["", ""]])}>
        Thêm giai đoạn
      </button>
      <p role="status">
        {valid
          ? months.size + " tháng kinh nghiệm · Mỗi tháng chỉ tính một lần."
          : "Kiểm tra lại tháng bắt đầu và kết thúc."}
      </p>
      <h3>Minh chứng xác minh</h3>
      <p>
        Tệp cần ghi rõ họ tên, đơn vị, vai trò, nhóm đối tượng và thời gian. Mỗi
        mục nhận một tệp PDF, JPEG hoặc PNG tối đa 3 MB. Có thể gộp nhiều trang
        trong một PDF.
      </p>
      {Object.entries(folders).map(([k, v]) => (
        <label key={k}>
          {v} {k === "FAMILY" || extra ? "· Cần để được duyệt" : "· Nếu có"}{" "}
          {existing.includes(k) && "· Đã có tệp"}
          <input type="file" accept=".jpg,.jpeg,.png,.pdf" name={k} />
        </label>
      ))}
    </section>
  );
}
export function Evidence({ p, base, download, admin = false }) {
  const v = p?.verification;
  if (!v) return null;
  return (
    <section className="ex-verify">
      <strong>Hồ sơ đã lưu · {v.months ?? "—"} tháng kinh nghiệm</strong>
      <div>
        {v.proofs.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => download(base + "/proof/" + p.revision + "/" + k)}
          >
            Tải · {folders[k]}
          </button>
        ))}
      </div>
      {v.issues.length > 0 && (
        <ul>
          {v.issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      {admin && v.history?.length > 0 && (
        <details>
          <summary>Lịch sử xử lý ({v.history.length})</summary>
          {v.history.map((h) => (
            <p key={h.revision}>
              v{h.revision} · {decisions[h.decision] || h.decision} ·{" "}
              {h.actor || "Quản trị viên"} ·{" "}
              {new Date(h.created).toLocaleString("vi-VN", {
                timeZone: "Asia/Ho_Chi_Minh",
              })}{" "}
              {h.reason && " · " + h.reason}
            </p>
          ))}
        </details>
      )}
    </section>
  );
}
