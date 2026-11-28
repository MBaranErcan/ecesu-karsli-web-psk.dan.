-- =============================================================================
-- 0004_appointment_age_range.sql — Yaş aralığı kısıtını 0..120 olarak günceller
-- Mevcut veritabanında çalıştırılabilir (idempotent).
-- =============================================================================

alter table public.appointment_requests
  drop constraint if exists appointment_requests_age_check;

alter table public.appointment_requests
  add constraint appointment_requests_age_check
  check (age is null or (age between 0 and 120));
