import { createClient } from "@supabase/supabase-js";

const pickHeader = (value: string | string[] | undefined): string => {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first.trim() : "";
};

const getClientIp = (req: any): string => {
  // Nếu domain shopkietz.store đang bật proxy Cloudflare (mây cam) trước Vercel,
  // có thể thêm dòng: pickHeader(req.headers["cf-connecting-ip"]) || ở đầu.
  const vercelFwd = pickHeader(req.headers["x-vercel-forwarded-for"]).split(",")[0].trim();
  const realIp = pickHeader(req.headers["x-real-ip"]);
  const forwarded = pickHeader(req.headers["x-forwarded-for"]).split(",")[0].trim();
  return vercelFwd || realIp || forwarded || "";
};

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "METHOD_NOT_ALLOWED" });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({
      ok: false,
      error: "SERVER_MISCONFIGURED",
      message: "Thiếu biến môi trường SUPABASE_SERVICE_ROLE_KEY trên Vercel.",
    });
  }

  let body: any = {};
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ ok: false, error: "INVALID_JSON", message: "Dữ liệu không hợp lệ." });
  }

  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const displayName = String(body.displayName || body.display_name || "").trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ ok: false, error: "INVALID_EMAIL", message: "Email không hợp lệ." });
  }
  if (password.length < 6) {
    return res.status(400).json({ ok: false, error: "WEAK_PASSWORD", message: "Mật khẩu phải từ 6 ký tự trở lên." });
  }

  const rawIp = getClientIp(req);
  if (!rawIp) {
    return res.status(400).json({ ok: false, error: "INVALID_IP", message: "Không xác định được IP." });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Giữ chỗ IP nguyên tử (chống gửi song song nhiều request cùng lúc)
  const { data: reserve, error: reserveErr } = await supabaseAdmin.rpc("reserve_signup_ip", {
    p_raw_ip: rawIp,
    p_email: email,
  });

  if (reserveErr || !reserve) {
    return res.status(500).json({
      ok: false,
      error: "IP_CHECK_FAILED",
      message: "Không kiểm tra được giới hạn IP lúc này.",
    });
  }

  if (!reserve.ok) {
    if (reserve.error === "IP_SIGNUP_LIMIT") {
      const hours = Math.max(1, Math.ceil(Number(reserve.retry_after_seconds || 0) / 3600));
      return res.status(429).json({
        ok: false,
        error: "IP_SIGNUP_LIMIT",
        message: `Mạng IP của bạn đã tạo đủ ${reserve.limit} tài khoản trong ${reserve.window_hours} giờ qua. Vui lòng thử lại sau khoảng ${hours} giờ.`,
      });
    }
    return res.status(400).json({ ok: false, error: reserve.error, message: "Không xác định được IP hợp lệ." });
  }

  const logId = reserve.log_id as string;

  // 2. Tạo tài khoản thông qua Service Role
  const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: displayName ? { display_name: displayName } : undefined,
  });

  if (createErr || !created?.user) {
    // Hoàn lại lượt IP nếu đăng ký thất bại (vd trùng email)
    await supabaseAdmin.rpc("release_signup_ip", { p_log_id: logId });
    const msg = createErr?.message || "";
    const alreadyExists = /already|registered|exists/i.test(msg);
    return res.status(alreadyExists ? 409 : 400).json({
      ok: false,
      error: alreadyExists ? "EMAIL_EXISTS" : "SIGNUP_FAILED",
      message: alreadyExists ? "Email này đã được đăng ký." : msg || "Đăng ký thất bại.",
    });
  }

  await supabaseAdmin.rpc("attach_signup_user", {
    p_log_id: logId,
    p_user_id: created.user.id,
  });

  return res.status(201).json({ ok: true, user_id: created.user.id });
}
