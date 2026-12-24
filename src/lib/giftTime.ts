export const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

/**
 * Parse chuỗi thời gian về epoch ms.
 * - Nếu chuỗi đã có Z hoặc ±HH:mm / ±HHmm / ±HH -> parse trực tiếp.
 * - Nếu thiếu offset (timestamp without time zone) -> coi là UTC nếu assumeUtc = true, hoặc +07:00 nếu false.
 */
export const parseGiftTimestampMs = (
  iso: string | null | undefined,
  assumeUtc = true
): number | null => {
  if (!iso) return null;
  const trimmed = iso.trim();
  if (!trimmed) return null;

  const hasZone = /(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(trimmed);
  const normalized = hasZone
    ? trimmed
    : trimmed.replace(" ", "T") + (assumeUtc ? "Z" : "+07:00");

  const ts = new Date(normalized).getTime();
  return Number.isNaN(ts) ? null : ts;
};

/**
 * Chuyển timestamp (từ DB/RPC) thành chuỗi YYYY-MM-DDTHH:mm đúng theo giờ VN
 * để đổ vào <input type="datetime-local"> trong Admin.
 */
export const toVnDateTimeLocalInput = (iso: string | null | undefined): string => {
  const ts = parseGiftTimestampMs(iso, true);
  if (ts === null) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: VN_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(ts));

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }

  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
};

/**
 * Chuyển giá trị người dùng nhập trong <input type="datetime-local"> (hiểu là giờ VN)
 * sang ISO UTC để lưu lên Supabase timestamptz.
 */
export const fromVnDateTimeLocalInput = (val: string): string | null => {
  const clean = val.trim();
  if (!clean) return null;

  const match = clean.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (!match) {
    const fallback = new Date(clean);
    return Number.isNaN(fallback.getTime()) ? null : fallback.toISOString();
  }

  const [, y, m, d, hh, mm, ss = "00"] = match;
  // VN là UTC+7 cố định (không DST), trừ 7h để ra đúng UTC
  const utcMs = Date.UTC(
    Number(y),
    Number(m) - 1,
    Number(d),
    Number(hh) - 7,
    Number(mm),
    Number(ss)
  );
  return Number.isNaN(utcMs) ? null : new Date(utcMs).toISOString();
};

export const formatGiftHourVN = (iso: string | null | undefined): string => {
  const ts = parseGiftTimestampMs(iso, true);
  if (ts === null) return "";
  return new Date(ts).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: VN_TIMEZONE,
  });
};

export const formatGiftDateTimeVN = (iso: string | null | undefined): string => {
  const ts = parseGiftTimestampMs(iso, true);
  if (ts === null) return "";
  return new Date(ts).toLocaleString("vi-VN", {
    timeZone: VN_TIMEZONE,
  });
};
