const WIB_ZONE = "Asia/Jakarta";

export function wibDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: WIB_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function wibTime(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "--.--";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function todayInWib(now = new Date()): Date {
  const date = wibDate(now);
  return date ? new Date(`${date}T00:00:00+07:00`) : new Date(NaN);
}
