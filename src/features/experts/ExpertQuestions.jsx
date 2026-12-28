import { useState } from "react";
import { AlertTriangle, RefreshCw, MessagesSquare } from "lucide-react";
import { fold } from "./search";
import { labels, status } from "./expertLabels";
import { Fields } from "./ExpertFields";

const pending = (q) => ["FIRST", "SECOND"].includes(q.stage);
const risk = (q) =>
  ["Có", "Chưa rõ"].includes(q.follow_up?.safety || q.form?.safety);
const title = (q) => q.form?.sign || "Câu hỏi";
function Reply({ q, save, busy }) {
  const round = q.stage === "FIRST" ? 1 : 2;
  return (
    <section className="xp-card xp-answer">
      <h2>Soạn phản hồi lượt {round}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const draft = e.nativeEvent.submitter?.value === "draft";
          const form = Object.fromEntries(new FormData(e.currentTarget));
          if (
            !draft &&
            !window.confirm("Gửi phản hồi lượt " + round + " cho gia đình?")
          )
            return;
          save("/v1/experts/inbox/" + q.id, {
            revision: q.revision,
            form,
            draft,
          });
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Nội dung tư vấn
            <textarea
              required
              name="text"
              maxLength={4000}
              defaultValue={q.draft?.text}
              placeholder="Nhập phản hồi dành cho gia đình..."
            />
          </label>
          <label>
            Hướng tiếp theo
            <input
              required
              name="direction"
              maxLength={4000}
              defaultValue={q.draft?.direction}
              placeholder="Nhập hướng trao đổi hoặc hỗ trợ tiếp theo"
            />
          </label>
          {round === 1 && (
            <label>
              Câu hỏi cần làm rõ (nếu có)
              <input
                name="clarify"
                maxLength={4000}
                defaultValue={q.draft?.clarify}
              />
            </label>
          )}
          <div className="xp-controls">
            <button className="xp-outline" value="draft" formNoValidate>
              Lưu nháp
            </button>
            <button className="primary">Gửi phản hồi lượt {round}</button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
function QuestionDetail({ q, save, busy }) {
  const form = q.form || {};
  const replies = Number(!!q.first_reply) + Number(!!q.second_reply);
  const details = [
    "age",
    "relation",
    "topic",
    "secondary",
    "sign",
    "context",
    "source",
    "start",
    "frequency",
    "trend",
    "impact",
    "attempt",
    "result",
    "need",
    "safety",
  ];
  return (
    <div className="xp-question-detail" data-record={q.id}>
      <section className="xp-card xp-question-body">
        <small className="xp-muted">
          Mã câu hỏi · {q.id.slice(0, 8)}
          {q.created &&
            " · " +
              new Date(q.created).toLocaleString("vi-VN", {
                timeZone: "Asia/Ho_Chi_Minh",
              })}
        </small>
        <h2>{title(q)}</h2>
        <div className="xp-badges">
          <span className="xp-pill">{status[q.stage] || q.stage}</span>
          <span className="xp-pill">{replies}/2 phản hồi đã gửi</span>
        </div>
        {risk(q) && (
          <div className="xp-alert">
            <AlertTriangle size={19} />
            <strong>Cần rà soát thông tin an toàn</strong>
          </div>
        )}
        <h3>Câu hỏi ban đầu</h3>
        <p className="xp-story">{form.story || "Chưa có nội dung."}</p>
        <dl className="xp-facts">
          {details
            .filter((k) => form[k])
            .map((k) => (
              <div key={k}>
                <dt>{labels[k]}</dt>
                <dd>{form[k]}</dd>
              </div>
            ))}
        </dl>
      </section>
      {[
        [q.first_reply, "Phản hồi lượt 1"],
        [q.follow_up, "Thông tin gia đình bổ sung"],
        [q.second_reply, "Phản hồi lượt 2"],
      ]
        .filter(([value]) => value)
        .map(([value, name]) => (
          <section key={name} className="xp-card xp-question-body">
            <h2>{name}</h2>
            <Fields form={value} />
          </section>
        ))}
      {pending(q) && (
        <Reply key={q.id + ":" + q.revision} q={q} save={save} busy={busy} />
      )}
    </div>
  );
}
export default function ExpertQuestions({
  items,
  target,
  save,
  busy,
  refresh,
}) {
  const [stage, setStage] = useState("");
  const [topic, setTopic] = useState("");
  const [query, setQuery] = useState("");
  const [selected, select] = useState(target || "");
  const rows = items || [];
  const visible = rows.filter(
    (q) =>
      (!stage || q.stage === stage) &&
      (!topic || q.form?.topic === topic) &&
      fold([title(q), q.form?.story, q.form?.topic].join(" ")).includes(
        fold(query),
      ),
  );
  const current = visible.find((q) => q.id === selected) || visible[0];
  return (
    <div className="xp xp-questions">
      <div className="xp-page-head">
        <div>
          <h1>Hỏi đáp chuyên gia</h1>
          <p>Câu hỏi từ gia đình chưa có đợt đồng hành.</p>
        </div>
        <button className="xp-outline" onClick={refresh} disabled={busy}>
          <RefreshCw size={16} /> Làm mới
        </button>
      </div>
      {items === null ? (
        <div className="xp-card" role="alert">
          Không tải được hộp thư. Hãy bấm Làm mới.
        </div>
      ) : (
        <div className="xp-question-layout">
          <aside className="xp-card xp-queue">
            <h2>Hàng chờ</h2>
            <div className="xp-badges">
              <span className="xp-pill">
                {rows.filter(pending).length} chờ trả lời
              </span>
              <span className="xp-pill" data-tone="amber">
                {rows.filter((q) => pending(q) && risk(q)).length} cần rà soát
                an toàn
              </span>
            </div>
            <label>
              Trạng thái
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                <option value="">Tất cả</option>
                {[...new Set(rows.map((q) => q.stage))].map((k) => (
                  <option key={k} value={k}>
                    {status[k] || k}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Chủ đề
              <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="">Tất cả</option>
                {[
                  ...new Set(rows.map((q) => q.form?.topic).filter(Boolean)),
                ].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <input
              type="search"
              aria-label="Tìm câu hỏi"
              placeholder="Tìm câu hỏi…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="xp-question-list">
              {visible.map((q) => (
                <button
                  key={q.id}
                  aria-pressed={q.id === current?.id}
                  onClick={() => select(q.id)}
                >
                  <strong>{title(q)}</strong>
                  <span>
                    {[q.form?.age, q.form?.relation, q.form?.topic]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <small>
                    {status[q.stage] || q.stage}
                    {risk(q) ? " · Cần rà soát an toàn" : ""}
                  </small>
                </button>
              ))}
            </div>
            {!visible.length && <p>Chưa có câu hỏi phù hợp.</p>}
          </aside>
          {current ? (
            <QuestionDetail
              key={current.id}
              q={current}
              save={save}
              busy={busy}
            />
          ) : (
            <section className="xp-card xp-empty">
              <MessagesSquare size={32} />
              <h2>Chưa có câu hỏi để xem</h2>
              <p>
                {rows.length
                  ? "Thử thay đổi bộ lọc."
                  : "Câu hỏi được phân bổ sẽ xuất hiện tại đây."}
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
