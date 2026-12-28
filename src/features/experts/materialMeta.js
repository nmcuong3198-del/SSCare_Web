export const materialFormats = {
  video: "Video YouTube",
  pdf: "PDF",
  breath: "Bài thở tương tác",
};
export const materialStates = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  MORE: "Yêu cầu sửa",
  REJECTED: "Từ chối",
  RETIRE: "Ngừng chọn mới",
  REVOKED: "Đã thu hồi",
};
export const materialKind = (r) =>
  r.video || r.format === "YouTube" ? "video" : "pdf";
export const materialState = (r) =>
  r.retired_at && r.state === "APPROVED" ? "RETIRE" : r.state;
export function materialVersion(r) {
  if (r.kind === "breath") {
    const version = /-v(\d+)$/.exec(r.id)?.[1];
    return version ? "v" + version + ".0" : "—";
  }
  return r.version != null ? "v" + r.version + ".0" : "—";
}
