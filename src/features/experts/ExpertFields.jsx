import { labels } from "./expertLabels";
export function Fields({ form }) {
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
