import { useMemo, useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ArrowDown, ArrowUp, Download, HelpCircle, Minus, Search } from "lucide-react";
import type { Delta } from "@/lib/analytics.server";

export function tk(n: number) {
  return `৳${Math.round(n).toLocaleString("en-US")}`;
}

export function MetricHint({ hint }: { hint: string }) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label="What this means" className="text-muted-foreground/60 hover:text-foreground">
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-[220px] text-xs leading-snug">{hint}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function DeltaPill({ d, invert }: { d?: Delta | null; invert?: boolean }) {
  if (!d || d.pct === null) return null;
  const up = d.pct > 0;
  const good = invert ? !up : up;
  if (Math.abs(d.pct) < 0.5) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
        <Minus className="h-3 w-3" /> flat
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${good ? "text-emerald-600" : "text-destructive"}`}
    >
      {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {Math.abs(Math.round(d.pct))}%
    </span>
  );
}

export function Kpi({
  label,
  value,
  hint,
  delta,
  invert,
  onClick,
}: {
  label: string;
  value: string;
  hint: string;
  delta?: Delta | null;
  invert?: boolean;
  onClick?: () => void;
}) {
  return (
    <Card
      onClick={onClick}
      className={`p-4 flex flex-col gap-1.5 ${onClick ? "cursor-pointer hover:border-primary/40 transition-colors" : ""}`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">{label}</span>
        <MetricHint hint={hint} />
      </div>
      <div className="text-2xl font-black tabular-nums leading-none">{value}</div>
      <div className="flex items-center gap-2">
        <DeltaPill d={delta} invert={invert} />
        {delta && delta.pct !== null ? (
          <span className="text-[10px] text-muted-foreground">vs previous period</span>
        ) : null}
      </div>
    </Card>
  );
}

export function Panel({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="font-bold leading-tight truncate">{title}</h3>
          {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground py-6 text-center">{children}</p>;
}

export type Column<T> = {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  value?: (row: T) => string | number;
  numeric?: boolean;
};

export function DataTable<T extends Record<string, any>>({
  rows,
  columns,
  searchKeys,
  filename,
  initialSort,
  pageSize = 12,
  onRowClick,
}: {
  rows: T[];
  columns: Column<T>[];
  searchKeys: (keyof T)[];
  filename: string;
  initialSort?: { key: string; dir: "asc" | "desc" };
  pageSize?: number;
  onRowClick?: (row: T) => void;
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState(initialSort ?? null);
  const [limit, setLimit] = useState(pageSize);

  const val = (row: T, key: string) => {
    const col = columns.find((c) => c.key === key);
    return col?.value ? col.value(row) : (row[key] ?? "");
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let out = rows;
    if (needle)
      out = rows.filter((r) => searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(needle)));
    if (sort) {
      out = [...out].sort((a, b) => {
        const av = val(a, sort.key);
        const bv = val(b, sort.key);
        if (typeof av === "number" && typeof bv === "number") return sort.dir === "asc" ? av - bv : bv - av;
        return sort.dir === "asc"
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      });
    }
    return out;
  }, [rows, q, sort, columns, searchKeys]);

  function exportCsv() {
    const head = columns.map((c) => `"${c.label}"`).join(",");
    const body = filtered
      .map((r) => columns.map((c) => `"${String(val(r, c.key)).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([`${head}\n${body}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <div className="relative min-w-0">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="pl-8 h-9" />
        </div>
        <Button variant="outline" size="sm" className="shrink-0" onClick={exportCsv}>
          <Download className="h-4 w-4 mr-1.5" /> CSV
        </Button>
      </div>

      <div className="overflow-x-auto fancy-scroll rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/60">
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  onClick={() =>
                    setSort((s) =>
                      s?.key === c.key ? { key: c.key, dir: s.dir === "asc" ? "desc" : "asc" } : { key: c.key, dir: "desc" },
                    )
                  }
                  className={`px-3 py-2 font-semibold whitespace-nowrap cursor-pointer select-none ${c.numeric ? "text-right" : "text-left"}`}
                >
                  {c.label}
                  {sort?.key === c.key ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, limit).map((r, i) => (
              <tr
                key={r.id ?? i}
                onClick={() => onRowClick?.(r)}
                className={`border-t ${i % 2 ? "bg-muted/20" : ""} ${onRowClick ? "cursor-pointer hover:bg-primary/5" : ""}`}
              >
                {columns.map((c) => (
                  <td key={c.key} className={`px-3 py-2 ${c.numeric ? "text-right tabular-nums" : ""}`}>
                    {c.render ? c.render(r) : String(r[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-center text-muted-foreground">
                  Nothing here for this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > limit && (
        <div className="text-center">
          <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + pageSize)}>
            Show more ({filtered.length - limit} left)
          </Button>
        </div>
      )}
    </div>
  );
}

export function HealthBadge({ status, children }: { status: "good" | "warn" | "bad"; children: ReactNode }) {
  const cls =
    status === "good"
      ? "bg-emerald-500/15 text-emerald-700 border-emerald-500/30"
      : status === "warn"
        ? "bg-mango/20 text-cocoa border-mango/40"
        : "bg-destructive/10 text-destructive border-destructive/30";
  return <Badge variant="outline" className={`${cls} font-bold`}>{children}</Badge>;
}
