-- =============================================================================
-- 0005_analytics.sql — Gizlilik dostu, çerezsiz ve reklam odaklı site istatistikleri
-- Supabase SQL Editor'de çalıştırın.
--
-- Gizlilik ilkeleri:
--   * IP adresi, çerez veya kişisel veri (ad, telefon, e-posta, ham UA) saklanmaz.
--   * Yalnızca tarayıcı sekmesine özel rastgele anonim oturum kimliği, sayfa yolu,
--     kaynak/kampanya bilgisi, cihaz türü ve Vercel header'larından gelen şehir/ülke tutulur.
--   * Anonim okuma ve yazma RLS ile tamamen kapalıdır; kayıtlar yalnızca sunucudaki
--     /api/track endpoint'inden service role ile bot ve rate-limit kontrolü sonrası yazılır.
-- =============================================================================

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event_type text not null check (char_length(event_type) between 1 and 64),
  session_id text not null check (char_length(session_id) between 8 and 64),
  path text not null check (char_length(path) between 1 and 300),
  locale text check (locale is null or locale in ('tr', 'en', 'de')),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 120),
  channel text not null default 'direct' check (char_length(channel) between 1 and 40),
  is_ad boolean not null default false,
  utm_source text check (utm_source is null or char_length(utm_source) <= 100),
  utm_medium text check (utm_medium is null or char_length(utm_medium) <= 100),
  utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 120),
  utm_content text check (utm_content is null or char_length(utm_content) <= 120),
  device text not null default 'desktop' check (device in ('mobile', 'tablet', 'desktop')),
  country text check (country is null or char_length(country) <= 8),
  city text check (city is null or char_length(city) <= 100)
);

comment on table public.analytics_events is
  'Anonim sayfa görüntüleme, tıklama ve reklam kampanyası dönüşüm olayları. Kişisel veri içermez.';

-- Tarih aralığı sorguları için ana indeks
create index if not exists analytics_events_created_at_idx
  on public.analytics_events (created_at desc);

-- Olay türüne göre filtreli tarih sorguları (equality kolon önce, range kolon sonra)
create index if not exists analytics_events_type_created_idx
  on public.analytics_events (event_type, created_at desc);

-- Sadece reklam trafiği filtresi için kısmi indeks
create index if not exists analytics_events_ad_created_idx
  on public.analytics_events (created_at desc)
  where is_ad = true;

-- ---------------------------------------------------------------------- RLS

alter table public.analytics_events enable row level security;

drop policy if exists "analytics_events admin read" on public.analytics_events;
create policy "analytics_events admin read"
  on public.analytics_events for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists "analytics_events admin delete" on public.analytics_events;
create policy "analytics_events admin delete"
  on public.analytics_events for delete
  to authenticated
  using ((select public.is_admin()));
