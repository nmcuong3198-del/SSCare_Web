import { useEffect, useRef, useState } from "react";
import api from "../services/campaignService";
import "./PscCampaigns.css";

const states = { DRAFT: "Bản nháp", LOCKED: "Đã khóa", PUBLISHED: "Đã phát hành" };

function effectiveState(row) {
  if (row.status !== "PUBLISHED") return states[row.status];
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  if (today < row.starts_on) return "Chưa bắt đầu";
  return today > row.ends_on ? "Đã hết hạn" : "Đang diễn ra";
}

function message(error) {
  if (error.response?.status === 409) return "Dữ liệu đã thay đổi. Chọn Tải lại trước khi tiếp tục.";
  return error.response?.data?.detail || error.response?.data?.message || (error instanceof RangeError && error.message) || "Không thể thực hiện. Vui lòng thử lại.";
}

function Field({ label, ...props }) {
  return <label>{label}<input required {...props} /></label>;
}

function Settings({ row, forms, busy, save }) {
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    save({
      ...data, fixedForm: data.fixedForm || null, reuse14Days: data.reuse14Days === "on",
      retentionDays: Number(data.retentionDays), viewDays: Number(data.viewDays), revision: row?.revision ?? 0,
    });
  }
  return <form onSubmit={submit}><fieldset disabled={busy} className="psc-grid">
    <Field label="Tên chiến dịch" name="name" defaultValue={row?.name} maxLength={160} />
    <Field label="Tên trường" name="school" defaultValue={row?.school} maxLength={200} />
    <label className="psc-wide">Mục tiêu<textarea required name="goal" defaultValue={row?.goal} maxLength={2000} /></label>
    <Field label="Năm triển khai" name="schoolYear" defaultValue={row?.school_year} maxLength={40} />
    <label>Phiên bản PSC-35<select name="fixedForm" defaultValue={row?.fixed_form || ""}>
      <option value="">Cho phép chọn bản phụ huynh hoặc bản con</option>
      {forms.map(f => <option key={f.id} value={f.id}>{f.respondent === "CHILD" ? "Con trả lời" : "Phụ huynh trả lời"} · {f.id}</option>)}
    </select></label>
    <Field label="Ngày bắt đầu" type="date" name="startsOn" defaultValue={row?.starts_on} />
    <Field label="Ngày kết thúc" type="date" name="endsOn" defaultValue={row?.ends_on} />
    <label className="psc-check psc-wide"><input type="checkbox" name="reuse14Days" defaultChecked={row?.reuse_14_days} />
      Cho phép dùng lại kết quả phù hợp trong 2 tuần trước</label>
    <label className="psc-wide">Phạm vi dữ liệu trường được nhận<select required name="shareScope" defaultValue={row?.share_scope || ""}>
      <option value="">Chọn dữ liệu chia sẻ</option>
      {["Điểm tổng","Mức sàng lọc","Điểm tổng và mức sàng lọc"].map(scope => <option key={scope}>{scope}</option>)}
    </select></label>
    <Field label="Thời hạn lưu (ngày)" type="number" min="1" name="retentionDays" defaultValue={row?.retention_days} />
    <Field label="Thời hạn xem (ngày)" type="number" min="1" name="viewDays" defaultValue={row?.view_days} />
    <div className="psc-wide"><button className="primary">{row ? "Lưu cấu hình" : "Tạo chiến dịch"}</button></div>
  </fieldset></form>;
}

function Roster({ rows, busy, importCodes, change, unlink }) {
  const [codes, setCodes] = useState("");
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState(null);
  const [reason, setReason] = useState("");
  const matches = rows.filter(s => s.student_code.toLowerCase().includes(query.trim().toLowerCase()));
  return <section>
    <form onSubmit={async e => {
      e.preventDefault();
      if (await importCodes(codes.split(/\r?\n/).map(c => c.trim()).filter(Boolean))) setCodes("");
    }}>
      <label>Mã học sinh do trường cung cấp<textarea value={codes} onChange={e => setCodes(e.target.value)}
        placeholder="Dán một cột từ Excel, mỗi dòng một mã" required /></label>
      <button disabled={busy || !codes.trim()}>Thêm mã</button>
    </form>
    <div className="psc-head"><h3>Danh sách mã ({rows.length})</h3>
      <input aria-label="Tìm mã học sinh" placeholder="Tìm mã học sinh" value={query} onChange={e => setQuery(e.target.value)} /></div>
    <div className="psc-scroll"><table><thead><tr><th>Mã học sinh</th><th>Hồ sơ con liên kết</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
      <tbody>{matches.map(s => <tr key={s.student_code}><td>{s.student_code}</td><td>{s.child_id || "Chưa liên kết"}</td>
        <td>{s.enabled ? "Được sử dụng" : "Đã khóa"}</td><td>
          <button disabled={busy} onClick={() => change(s)}>{s.enabled ? "Khóa mã" : "Mở mã"}</button>
          {s.child_id && <button disabled={busy} onClick={() => {setTarget(s); setReason("");}}>Gỡ liên kết</button>}
        </td></tr>)}</tbody></table></div>
    {!matches.length && <p>Không có mã học sinh phù hợp.</p>}
    {target && <form onSubmit={async e => {
      e.preventDefault();
      if (await unlink(target, reason.trim())) setTarget(null);
    }}><label>Lý do gỡ liên kết mã {target.student_code}<input required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
      <button disabled={busy || !reason.trim()}>Xác nhận gỡ liên kết</button>
      <button type="button" disabled={busy} onClick={() => setTarget(null)}>Hủy</button></form>}
  </section>;
}

function fetchCampaignData() {
  return Promise.all([api.list(), api.forms()]);
}

export default function PscCampaigns() {
  const [rows, setRows] = useState([]), [forms, setForms] = useState([]), [students, setStudents] = useState([]);
  const [view, setView] = useState("list"), [row, setRow] = useState(null), [query, setQuery] = useState("");
  const [busy, setBusy] = useState(true), [error, setError] = useState(""), [note, setNote] = useState("");
  const [generation, setGeneration] = useState(0);
  const [results, setResults] = useState([]);
  const lock = useRef(false);
  async function run(work) {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setError(""); setNote("");
    try { await work(); return true; }
    catch (e) { setError(message(e)); return false; }
    finally { lock.current = false; setBusy(false); }
  }
  async function load() {
    const [campaigns, versions] = await fetchCampaignData();
    setRows(campaigns); setForms(versions);
    return campaigns;
  }
  useEffect(() => {
    let active = true;
    async function loadInitialData() {
      try {
        const [campaigns, versions] = await fetchCampaignData();
        if (active) {
          setRows(campaigns);
          setForms(versions);
        }
      } catch (e) {
        if (active) setError(message(e));
      } finally {
        if (active) setBusy(false);
      }
    }
    loadInitialData();
    return () => { active = false; };
  }, []);
  function navigate(next, item) { setView(next); setRow(item); setError(""); setNote(""); }
  function update(item) {
    setRow(item); setRows(old => [item, ...old.filter(it => it.code !== item.code)]);
  }
  function reload() {
    return run(async () => {
      const fresh = await load();
      if (row) {
        const item = fresh.find(it => it.code === row.code);
        if (!item) { navigate("list", null); return; }
        setRow(item);
        if (view === "results") setResults(await api.results(item.code));
        if (view === "students") setStudents(await api.students(item.code));
      }
      setGeneration(n => n + 1);
    });
  }
  const save = data => run(async () => {
    if (data.endsOn < data.startsOn) throw new RangeError("Ngày kết thúc phải từ ngày bắt đầu trở đi.");
    if (data.viewDays > data.retentionDays) throw new RangeError("Thời hạn xem phải nằm trong thời hạn lưu.");
    update(await api.save(row?.code, data)); setNote("Đã lưu chiến dịch.");
  });
  const changeStatus = () => run(async () => {
    const status = row.status === "PUBLISHED" ? "LOCKED" : "PUBLISHED";
    update(await api.status(row.code, { status, revision: row.revision }));
    setNote("Đã cập nhật trạng thái.");
  });
  const rosterAction = work => run(async () => {
    const feedback = await work();
    setStudents(await api.students(row.code)); setNote(feedback);
  });
  const filtered = rows.filter(r => [r.name, r.school, r.code, r.short_code || ""].some(value => value.toLowerCase().includes(query.trim().toLowerCase())));
  return <main className="psc-admin"><div className="psc-head"><h1>{view === "list" ? "Chiến dịch thang đo" : row?.name || "Tạo chiến dịch"}</h1>
    <div><button onClick={reload} disabled={busy}>Tải lại</button>
    {view === "list" ? <button className="primary" disabled={busy || !forms.length} onClick={() => navigate("settings", null)}>Tạo chiến dịch</button>
      : <button disabled={busy} onClick={() => navigate("list", null)}>Về danh sách</button>}</div></div>
    {busy && <p role="status">Đang xử lý…</p>}{error && <p role="alert">{error}</p>}{note && <p role="status">{note}</p>}
    {view === "list" ? <>
      <input aria-label="Tìm chiến dịch" placeholder="Tìm theo tên, trường hoặc mã" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="psc-scroll"><table><thead><tr><th>Chiến dịch</th><th>Trường</th><th>Thời gian</th><th>Trạng thái</th></tr></thead>
        <tbody>{filtered.map(r => <tr key={r.code}><td><button disabled={busy} onClick={() => navigate("settings", r)}>{r.name}</button><small>{r.short_code || r.code}</small></td>
          <td>{r.school}</td><td>{r.starts_on} – {r.ends_on}</td><td>{effectiveState(r)}</td></tr>)}</tbody></table></div>
      {!busy && !error && !filtered.length && <p>Chưa có chiến dịch phù hợp.</p>}</> : <>
      {row && <><p>Mã chiến dịch <strong>{row.short_code || row.code}</strong>{" "}
        <button type="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(row.short_code || row.code);
            setNote("Đã sao chép mã chiến dịch.");
          } catch {
            setNote("Hãy chọn mã chiến dịch và sao chép thủ công.");
          }
        }}>Sao chép mã</button> · {effectiveState(row)}</p>
        <div className="psc-tabs"><button aria-pressed={view === "settings"} disabled={busy} onClick={() => navigate("settings", row)}>Cấu hình</button>
          <button aria-pressed={view === "students"} disabled={busy} onClick={() => run(async () => {
            setStudents(await api.students(row.code)); setView("students");
          })}>Mã học sinh</button>
          <button aria-pressed={view === "results"} disabled={busy} onClick={() => run(async () => {
            setResults(await api.results(row.code)); setView("results");
          })}>Kết quả đã chia sẻ</button>
          <button disabled={busy} onClick={changeStatus}>{row.status === "PUBLISHED" ? "Khóa chiến dịch" : row.status === "LOCKED" ? "Mở lại chiến dịch" : "Phát hành"}</button>
        </div></>}
      {view === "settings" ? <Settings key={[row?.code, row?.revision, generation].join("-")} {...{row, forms, busy, save}} />
        : view === "results" ? <section><h3>Kết quả đã chia sẻ</h3>
          {results.length ? <div className="psc-scroll"><table><thead><tr><th>Mã học sinh</th><th>Trường nhận</th><th>Phiên bản</th><th>Điểm tổng</th><th>Mức sàng lọc</th><th>Thời điểm gửi</th></tr></thead>
            <tbody>{results.map(r => <tr key={r.student_code}><td>{r.student_code}</td><td>{r.shared_school}</td><td>{r.form}</td><td>{r.score ?? "—"}</td>
              <td>{r.classification === "BELOW" ? "Dưới ngưỡng" : r.classification === "AT_OR_ABOVE" ? "Từ ngưỡng trở lên" : "—"}</td>
              <td>{new Date(r.sent_at).toLocaleString("vi-VN")}</td></tr>)}</tbody></table></div> : <p>Chưa có kết quả được chia sẻ còn thời hạn xem.</p>}
          </section>
        : <Roster key={generation} rows={students} busy={busy}
            importCodes={codes => rosterAction(async () => {
              if (!codes.length || codes.length > 1000) throw new RangeError("Mỗi lần nhập từ 1 đến 1.000 mã.");
              const result = await api.add(row.code, codes);
              return `Đã thêm ${result.added} mã, bỏ qua ${result.skipped} mã trùng.`;
            })}
            change={s => rosterAction(async () => {
              await api.availability(row.code, { studentCode: s.student_code, enabled: !s.enabled, revision: s.revision }); return "Đã cập nhật mã học sinh.";
            })}
            unlink={(s, reason) => rosterAction(async () => {
              await api.unlink(row.code, { studentCode: s.student_code, previousChild: s.child_id, reason, revision: s.revision }); return "Đã gỡ liên kết.";
            })} />}
    </>}
  </main>;
}
