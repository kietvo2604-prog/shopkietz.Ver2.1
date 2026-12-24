const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function parseGiftTimestampMs(
  raw: string | null | undefined,
  assumeVNIfTzMissing = true
): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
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
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ms));
}

export function formatGiftDateTimeVN(raw: string | null | undefined): string {
  const ms = parseGiftTimestampMs(raw, true);
  if (ms === null) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(ms));
}

export function getVNHourBucketStartMs(nowMs = Date.now()): number {
  const vnDate = new Date(nowMs + VN_OFFSET_MS);
  vnDate.setUTCMinutes(0, 0, 0);
  return vnDate.getTime() - VN_OFFSET_MS;
}

export function getVNNextDayStartMs(nowMs = Date.now()): number {
  const vnDate = new Date(nowMs + VN_OFFSET_MS);
  vnDate.setUTCHours(24, 0, 0, 0);
  return vnDate.getTime() - VN_OFFSET_MS;
}
