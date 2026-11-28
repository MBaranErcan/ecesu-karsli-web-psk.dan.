/**
 * Ortam değişkenleri tek noktadan okunur.
 * Supabase yapılandırılmadığında site, kod içindeki başlangıç içerikleriyle
 * çalışmaya devam eder; bu sayede kurulum öncesinde de önizleme alınabilir.
 */

function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const isVercel = Boolean(process.env.VERCEL);
  const isLocalhost = configured
    ? /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configured)
    : false;

  if (configured && !(isVercel && isLocalhost)) {
    return configured.replace(/\/$/, "");
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  }

  return isVercel ? "https://www.ecesukarsli.com" : "http://localhost:3000";
}

export const env = {
  supabaseUrl: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "").trim(),
  supabaseAnonKey: (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    ""
  ).trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim(),
  siteUrl: resolveSiteUrl(),
  storageBucket: process.env.SUPABASE_STORAGE_BUCKET ?? "media",
  analyticsEnabled: process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true",
  analyticsDomain: process.env.NEXT_PUBLIC_ANALYTICS_DOMAIN ?? "",
  analyticsScriptSrc: process.env.NEXT_PUBLIC_ANALYTICS_SRC ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  notificationEmailTo: process.env.NOTIFICATION_EMAIL_TO ?? "",
  notificationEmailFrom:
    process.env.NOTIFICATION_EMAIL_FROM ?? "Randevu Bildirimi <onboarding@resend.dev>",
  callMeBotPhone: process.env.CALLMEBOT_PHONE ?? "",
  callMeBotApiKey: process.env.CALLMEBOT_API_KEY ?? "",
  whatsappCloudAccessToken: process.env.WHATSAPP_CLOUD_ACCESS_TOKEN ?? "",
  whatsappCloudPhoneNumberId: process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID ?? "",
  whatsappCloudTo: process.env.WHATSAPP_CLOUD_TO ?? "",
  whatsappCloudTemplateName: process.env.WHATSAPP_CLOUD_TEMPLATE_NAME ?? "",
  whatsappCloudTemplateLang: process.env.WHATSAPP_CLOUD_TEMPLATE_LANG ?? "tr",
};

/** Public (anon) Supabase istemcisi kurulabilir mi? */
export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);

/** Sunucu tarafı yazma işlemleri için service role anahtarı var mı? */
export const isServiceRoleConfigured = Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
