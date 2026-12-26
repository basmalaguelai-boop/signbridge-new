import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listSignEntries } from "@/lib/recognition-fns";
import { CATEGORIES } from "@/lib/asl/vocabulary";

const STATUS_STYLE = {
  validated: "border-sign/40 bg-sign/10 text-sign",
  experimental: "border-amber-500/40 bg-amber-500/10 text-amber-700",
  unsupported: "border-border bg-muted text-muted-foreground",
};

const STATUS_LABEL = {
  validated: "validated",
  experimental: "experimental",
  unsupported: "no data",
};

// The knowledge base, browsed by category and status. Every filter is a query
// on the server, so the page never loads the whole vocabulary to show one slice.
export default function KnowledgeBrowser() {
  const fetchEntries = useServerFn(listSignEntries);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      const items = await fetchEntries({
        data: {
          q: q.trim() || undefined,
          category: category || undefined,
          status: status || undefined,
        },
      });
      if (!cancelled) {
        setEntries(items);
        setLoading(false);
      }
    }, q ? 300 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, category, status, fetchEntries]);

  return (
    <section className="rounded-3xl border border-border bg-card">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <p className="eyebrow">Knowledge base</p>
          <h2 className="mt-1 font-heading text-lg text-foreground">Vocabulary coverage</h2>
        </div>
        <p className="text-xs text-muted-foreground">A listed gloss is vocabulary the app knows about, not a sign it can read.</p>
      </div>

      <div className="flex flex-wrap gap-2 px-5 py-4">
        <input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search a gloss…"
          aria-label="Search a gloss"
          className="h-9 w-44 rounded-xl border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/60"
        />
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Filter by category"
          className="h-9 rounded-xl border border-border bg-background px-2 text-sm text-foreground"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filter by status"
          className="h-9 rounded-xl border border-border bg-background px-2 text-sm text-foreground"
        >
          <option value="">Any status</option>
          <option value="validated">Validated</option>
          <option value="experimental">Experimental</option>
          <option value="unsupported">No data</option>
        </select>
      </div>

      <div className="max-h-[420px] overflow-y-auto border-t border-border">
        {loading && <p className="px-5 py-6 text-sm text-muted-foreground">Reading the knowledge base…</p>}
        {!loading && entries.length === 0 && (
          <p className="px-5 py-6 text-sm text-muted-foreground">No gloss matches that filter.</p>
        )}
        <ul className="divide-y divide-border">
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5">
              <span className="w-40 font-mono text-[13px] font-semibold text-foreground">{entry.gloss}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${STATUS_STYLE[entry.status]}`}>
                {STATUS_LABEL[entry.status]}
              </span>
              <span className="text-[11px] text-muted-foreground">{entry.category} · {entry.difficulty}</span>
              {entry.note && <span className="w-full text-[11px] leading-relaxed text-muted-foreground/85">{entry.note}</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}