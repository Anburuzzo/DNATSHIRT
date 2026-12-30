"use client";
import { useEffect, useState } from "react";
import { httpsCallable, type Functions } from "firebase/functions";
import { collection, limit, onSnapshot, orderBy, query, type Firestore } from "firebase/firestore";

type Member = {
  uid: string; staffId: string; name: string; email: string;
  sessions?: { login: string; logout: string | null }[];
  activity?: { history: { at: string; action: string; target: string; detail?: string }[] };
};
type Entry = { at: string; who: string; area: string; action: string; detail: string };
const format = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" });

export default function StaffActivity({ db, functions, ownerUid }: {
  db: Firestore; functions: Functions; ownerUid: string;
}) {
  const [attempt, reload] = useState(0);
  const [members, setMembers] = useState<Member[]>();
  const [changes, setChanges] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [search, filter] = useState("");
  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;
    setMembers(undefined); setChanges([]); setError("");
    httpsCallable<{action: string}, Member[]>(functions, "staffManagement")({ action: "list" }).then(({ data }) => {
      if (!active) return;
      setMembers(data);
      const names = new Map(data.map(m => [m.uid, m.staffId + " " + (m.name || m.email)]));
      stop = onSnapshot(query(collection(db, "auditLogs"), orderBy("at", "desc"), limit(200)),
        { includeMetadataChanges: true }, snap => {
          if (!active) return;
          if (snap.metadata.fromCache) { setChanges([]); return; }
          setChanges(snap.docs.flatMap(d => {
            const x = d.data();
            if (!Array.isArray(x.details) || !x.at?.toDate || !x.area) return [];
            return [{ at: x.at.toDate().toISOString(), area: x.area, action: x.action,
              who: x.actor === ownerUid ? "Owner" : names.get(x.actor) || "Unattributed · " + x.source,
              detail: "#" + x.target + " · " + (x.details.join(", ") || "Other fields") }];
          }));
        }, () => { setChanges([]); setError("Change history unavailable. Check owner permissions."); });
    }).catch(() => { if (active) setError("Unable to load staff. Check owner access and deployment."); });
    return () => { active = false; stop?.(); };
  }, [db, functions, ownerUid, attempt]);

  const rows: Entry[] = [...changes];
  for (const member of members || []) {
    const who = member.staffId + " " + (member.name || member.email);
    for (const session of member.sessions || []) {
      rows.push({ who, at: session.login, area: "Session", action: "Login",
        detail: session.logout ? "" : "No logout recorded" });
      if (session.logout) rows.push({ who, at: session.logout, area: "Session",
        action: "Logout requested", detail: "Login " + format.format(new Date(session.login)) });
    }
    for (const item of member.activity?.history || []) {
      const access = item.detail === "Changed by owner";
      rows.push({ who: access ? "Owner" : who, at: item.at, area: access ? "Access" : "Staff",
        action: item.action, detail: access ? who : [item.detail, item.target].filter(Boolean).join(" · ") });
    }
  }
  const filtered = rows.filter(row => Object.values(row).join(" ").toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b) => Date.parse(b.at) - Date.parse(a.at));
  return <section aria-label="Staff activity" style={{ padding: 20, background: "#fff", color: "#10192f", borderRadius: 16 }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <h2>Staff activity</h2>
      <button type="button" onClick={() => reload(n => n + 1)}>Refresh</button>
    </div>
    <p>Up to 30 sessions and 30 actions per person in 30 days · Latest 200 change records · IST</p>
    <input aria-label="Filter activity" placeholder="Name, staff ID, action or field" value={search}
      onChange={e => filter(e.target.value)} style={{ width: "100%", padding: 10, border: "1px solid #ccd3de", borderRadius: 10 }} />
    {error && <p role="alert">{error}</p>}
    {!members && !error && <p>Loading activity…</p>}
    {members && !filtered.length && <p>No matching events.</p>}
    <div style={{ overflowX: "auto" }}><table style={{ width: "100%", textAlign: "left", borderSpacing: "12px" }}>
      <thead><tr>{["Time", "Person", "Area", "Action", "Details"].map(x => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{filtered.map((r,i) => <tr key={i}>
        <td>{format.format(new Date(r.at))}</td><td>{r.who}</td><td>{r.area}</td><td>{r.action}</td><td>{r.detail}</td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}
