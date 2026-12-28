import { AdminHome, People, Assignments } from "./AdminDesk";
import ExpertDuties from "./ExpertDuties";
import Materials from "./Materials";

import ScaleLicenses from "./ScaleLicenses";
import CaseWorkspace from "./CaseWorkspace";
import ExpertPanel from "./ExpertPanel";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "@/shared/services/http/axiosClient";
import "./experts.css";
import { useSearchParams } from "react-router-dom";
import Library from "../library/Library";
import { WorkspaceBar, FocusRecord } from "./WorkspaceBar";
import "./desk.css";
import "./admin.css";
import ExpertDetail from "./ExpertDetail";
import ExpertProfile from "./ExpertProfile";
import ExpertQuestions from "./ExpertQuestions";
import "./expertWorkspace.css";

const root = "/v1/experts",
  adminPath = "/admin/experts";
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
  const [params, setParams] = useSearchParams();
  const [reload, setReload] = useState(0),
    [data, setData] = useState(null),
    [busy, setBusy] = useState(false);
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
                    form: { name: p.public_name, title: p.title },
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
      window.dispatchEvent(new Event("expert-activity"));
      return true;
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
  const personId = tab === "people" ? params.get("target") : null;
  const materialId = admin && tab === "materials" ? params.get("target") : null;
  const person = personId ? available.find((p) => p.id === personId) : null;
  function go(next, target, pending = false) {
    setParams({
      tab: next,
      ...(target ? { target } : {}),
      ...(pending ? { pending: "1" } : {}),
    });
    window.scrollTo(0, 0);
  }
  return (
    <div className={admin ? "desk admin-desk" : "desk expert-workspace"}>
      <WorkspaceBar
        admin={admin}
        allowed={allowed}
        tab={tab}
        go={go}
        count={
          items.filter((i) => ["FIRST", "SECOND"].includes(i.stage)).length
        }
      />
      <div
        className="experts"
        key={
          tab +
          ":" +
          (tab === "people" || (admin && tab === "materials")
            ? ""
            : params.get("target") || "") +
          ":" +
          params.has("pending")
        }
      >
        <FocusRecord
          target={
            personId || materialId || tab === "work" || tab === "questions"
              ? null
              : params.get("target")
          }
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
        ) : tab === "people" ? (
          <>
            <div hidden={!!personId}>
              <People
                rows={available}
                profile={profile}
                pending={params.has("pending")}
                onDetail={(id) => go("people", id, params.has("pending"))}
              />
            </div>
            {personId && (
              <ExpertDetail
                key={personId + ":" + person?.revision}
                p={person}
                profile={profile}
                operations={operations}
                save={save}
                busy={busy}
                back={() => go("people", null, params.has("pending"))}
              />
            )}
          </>
        ) : tab === "assign" ? (
          <>
            <Assignments
              profiles={profiles}
              items={items}
              save={save}
              busy={busy}
              refresh={() => setReload((x) => x + 1)}
            />
            {content && (
              <section className="community-block">
                <h2>Duyệt Tình huống gỡ rối</h2>
                <ExpertPanel admin />
              </section>
            )}
          </>
        ) : tab === "work" ? (
          <CaseWorkspace
            target={params.get("target")}
            onInvites={() => go("invites")}
            onQuestions={() => go("questions")}
          />
        ) : tab === "community" || tab === "invites" ? (
          <ExpertPanel admin={admin} />
        ) : tab === "materials" ? (
          <>
            <Materials
              standalone
              admin={admin}
              refreshKey={reload}
              target={params.get("target")}
              pendingOnly={params.has("pending")}
              onDetail={(id) => go("materials", id, params.has("pending"))}
              onBack={() => go("materials", null, params.has("pending"))}
            />
            {admin && content && !operations && !materialId && (
              <section className="community-block">
                <h2>Duyệt Tình huống gỡ rối</h2>
                <ExpertPanel admin />
              </section>
            )}
          </>
        ) : tab === "articles" ? null : tab === "questions" ? (
          <ExpertQuestions
            items={data.items}
            target={params.get("target")}
            save={save}
            busy={busy}
            refresh={() => setReload((x) => x + 1)}
          />
        ) : (
          <ExpertProfile
            p={profiles[0]}
            key={profiles[0]?.revision}
            save={save}
            busy={busy}
            working={working}
          />
        )}
      </div>
      {tab === "articles" && <Library />}
    </div>
  );
}
