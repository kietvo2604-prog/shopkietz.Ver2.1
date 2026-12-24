const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

export function parseGiftTimestampMs(
  raw: string | null | undefined,
  assumeVNIfTzMissing = true
): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  if (hasTz) {
    const ms = Date.parse(trimmed);
    return Number.isNaN(ms) ? null : ms;
  }

  const normalized = trimmed.replace(" ", "T");
  const iso = assumeVNIfTzMissing ? `${normalized}+07:00` : `${normalized}Z`;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

export function formatGiftHourVN(raw: string | null | undefined): string {
  const ms = parseGiftTimestampMs(raw, true);
  if (ms === null) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ms));
}

export function formatGiftDateTimeVN(raw: string | null | undefined): string {
  const ms = parseGiftTimestampMs(raw, true);
  if (ms === null) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(ms));
}

export function toVnDateTimeLocalInput(raw: string | null | undefined): string {
  const ms = parseGiftTimestampMs(raw, true);
  if (ms === null) return "";
  const vnDate = new Date(ms + VN_OFFSET_MS);
  const yyyy = vnDate.getUTCFullYear();
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(vnDate.getUTCDate()).padStart(2, "0");
  const hh = String(vnDate.getUTCHours()).padStart(2, "0");
  const min = String(vnDate.getUTCMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function fromVnDateTimeLocalInput(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const normalized = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);
  const ms = Date.parse(hasTz ? normalized : `${normalized}+07:00`);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

export function getVNHourBucketStartMs(nowMs = Date.now()): number {
  const vnDate = new Date(nowMs + VN_OFFSET_MS);
  return (
    Date.UTC(
      vnDate.getUTCFullYear(),
      vnDate.getUTCMonth(),
      vnDate.getUTCDate(),
      vnDate.getUTCHours(),
      0,
      0,
      0
    ) - VN_OFFSET_MS
  );
}

export function getVNNextDayStartMs(nowMs = Date.now()): number {
  const vnDate = new Date(nowMs + VN_OFFSET_MS);
  return (
    Date.UTC(
      vnDate.getUTCFullYear(),
      vnDate.getUTCMonth(),
      vnDate.getUTCDate() + 1,
      0,
      0,
      0,
      0
    ) - VN_OFFSET_MS
  );
}
