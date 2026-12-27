const labels = {
  PROFILE: "Hồ sơ và thang đo",
  CONTENT: "Nội dung và tài liệu",
  OPERATIONS: "Hoạt động và phân bổ câu hỏi",
};
export default function ExpertDuties({ staff, save, busy }) {
  return (
    <details className="ex-duties">
      <summary>Phân quyền quản trị ({staff.length})</summary>
      <p>
        Chọn nhiệm vụ cho từng quản trị viên. Bỏ tất cả lựa chọn để thu hồi
        quyền trong mục Chuyên gia.
      </p>
      {staff.length === 0 && <p>Chưa có quản trị viên có thể phân công.</p>}
      {staff.map((person) => (
        <form
          key={person.id + ":" + person.revision}
          onSubmit={(e) => {
            e.preventDefault();
            const duties = new FormData(e.currentTarget).getAll("duty");
            if (
              window.confirm(
                "Cập nhật nhiệm vụ của " + person.display_name + "?",
              )
            )
              save("/admin/experts/staff/" + person.id, {
                revision: person.revision,
                duties,
              });
          }}
        >
          <fieldset disabled={busy}>
            <legend>{person.display_name}</legend>
            <small>{person.id}</small>
            {Object.entries(labels).map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  name="duty"
                  value={key}
                  defaultChecked={person.assigned.split(",").includes(key)}
                />
                {label}
              </label>
            ))}
            <button className="primary" type="submit">
              Lưu phân quyền
            </button>
          </fieldset>
        </form>
      ))}
    </details>
  );
}
