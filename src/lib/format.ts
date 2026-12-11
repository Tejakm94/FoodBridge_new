const TZ = "Asia/Kolkata";

export function fmtDateTime(v: string | Date | null | undefined) {
  if (!v) return "—";
  return new Date(v).toLocaleString("en-IN", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function fmtRelative(v: string | Date) {
  const diff = new Date(v).getTime() - Date.now();
  const mins = Math.round(Math.abs(diff) / 60000);
  const text =
    mins < 60 ? `${mins} min` : mins < 60 * 48 ? `${Math.round(mins / 60)} h` : `${Math.round(mins / 1440)} days`;
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

export function fmtNum(n: number | null | undefined) {
  return new Intl.NumberFormat("en-IN").format(Number(n ?? 0));
}

/** Value for <input type="datetime-local"> in India time. */
export function toLocalInput(d: Date) {
  const ist = new Date(d.getTime() + 5.5 * 3600_000);
  return ist.toISOString().slice(0, 16);
}

/** Parse <input type="datetime-local"> (entered in India time) to a Date. */
export function fromLocalInput(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return null;
  const d = new Date(`${s.slice(0, 16)}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Current time in ms. Server pages render once per request, so this is safe to call while rendering. */
export function nowMs() {
  return Date.now();
}
