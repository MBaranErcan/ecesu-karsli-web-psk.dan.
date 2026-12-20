"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  FieldError,
  FieldHint,
  Input,
  Label,
  RadioCard,
  Select,
  Textarea,
} from "@/components/ui/Field";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { submitAppointment } from "./actions";
import { initialAppointmentState, type AppointmentFormValues } from "./state";
import { ANALYTICS_EVENTS, trackEvent } from "@/lib/analytics";
import { SLOT_SELECT_EVENT, type SelectedSlotDetail } from "@/components/shared/TimezoneCalendar";
import { APPOINTMENT_REASONS, MEETING_PREFERENCES } from "./schema";

const DRAFT_STORAGE_KEY = "appointment-form-draft-v1";
const SLOT_LINE_MARKER = /^\[(?:Takvim|Calendar|Kalender)\][^\n]*\n?/i;

function isDraftEmpty(draft: AppointmentFormValues): boolean {
  return (
    !draft.fullName &&
    !draft.age &&
    !draft.phone &&
    !draft.email &&
    !draft.meetingPreference &&
    !draft.reason &&
    !draft.message &&
    !draft.consent
  );
}

function readDraft(): AppointmentFormValues | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Record<keyof AppointmentFormValues, unknown>>;
    if (!parsed || typeof parsed !== "object") return null;

    const draft: AppointmentFormValues = {
      fullName: typeof parsed.fullName === "string" ? parsed.fullName : "",
      age: typeof parsed.age === "string" ? parsed.age : "",
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      email: typeof parsed.email === "string" ? parsed.email : "",
      meetingPreference: typeof parsed.meetingPreference === "string" ? parsed.meetingPreference : "",
      reason: typeof parsed.reason === "string" ? parsed.reason : "",
      message: typeof parsed.message === "string" ? parsed.message : "",
      consent: parsed.consent === true,
    };
    return isDraftEmpty(draft) ? null : draft;
  } catch {
    return null;
  }
}

function writeDraft(draft: AppointmentFormValues): void {
  try {
    if (isDraftEmpty(draft)) {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      return;
    }
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Depolama erişimi kısıtlı ortamlarda sessizce devam et.
  }
}

function clearDraft(): void {
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Depolama erişimi kısıtlı ortamlarda sessizce devam et.
  }
}

function applyDraftToForm(form: HTMLFormElement, draft: AppointmentFormValues): void {
  const setControlValue = (name: string, value: string) => {
    const control = form.elements.namedItem(name);
    if (
      control instanceof HTMLInputElement ||
      control instanceof HTMLTextAreaElement ||
      control instanceof HTMLSelectElement
    ) {
      control.value = value;
    }
  };

  setControlValue("fullName", draft.fullName);
  setControlValue("age", draft.age);
  setControlValue("phone", draft.phone ? formatPhoneInput(draft.phone) : "");
  setControlValue("email", draft.email);
  setControlValue("message", draft.message);

  if (
    !draft.reason ||
    (APPOINTMENT_REASONS as readonly string[]).includes(draft.reason)
  ) {
    setControlValue("reason", draft.reason);
  }

  const radios = form.querySelectorAll<HTMLInputElement>('input[name="meetingPreference"]');
  radios.forEach((radio) => {
    radio.checked = radio.value === draft.meetingPreference;
  });

  const consent = form.querySelector<HTMLInputElement>('input[name="consent"]');
  if (consent) {
    consent.checked = draft.consent;
  }
}

interface AppointmentFormProps {
  locale: Locale;
  dict: Dictionary;
  kvkkHref: string;
  homeHref: string;
}

function formatPhoneInput(raw: string): string {
  const trimmed = raw.trimStart();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "").slice(0, 15);

  if (!digits) return hasPlus ? "+" : "";

  if (hasPlus) {
    // Türkiye uluslararası biçimi: +90 5XX XXX XX XX
    if (digits.startsWith("90")) {
      const local = digits.slice(2, 12);
      const parts = [
        local.slice(0, 3),
        local.slice(3, 6),
        local.slice(6, 8),
        local.slice(8, 10),
      ].filter(Boolean);
      return parts.length ? `+90 ${parts.join(" ")}` : "+90";
    }
    return `+${trimmed
      .slice(1)
      .replace(/[^\d\s()-]/g, "")
      .replace(/\s{2,}/g, " ")}`;
  }

  // Türkiye yerel biçimi: 05XX XXX XX XX (00 ile başlayan uluslararası ön ek hariç)
  if (digits.startsWith("0") && !digits.startsWith("00")) {
    const local = digits.slice(0, 11);
    const parts = [
      local.slice(0, 4),
      local.slice(4, 7),
      local.slice(7, 9),
      local.slice(9, 11),
    ].filter(Boolean);
    return parts.join(" ");
  }

  // Başında 0 olmadan girilen 10 haneli mobil numara: 5XX XXX XX XX
  if (digits.startsWith("5")) {
    const local = digits.slice(0, 10);
    const parts = [
      local.slice(0, 3),
      local.slice(3, 6),
      local.slice(6, 8),
      local.slice(8, 10),
    ].filter(Boolean);
    return parts.join(" ");
  }

  return trimmed.replace(/[^\d\s().-]/g, "").replace(/\s{2,}/g, " ");
}

function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
      {pending ? pendingLabel : label}
    </Button>
  );
}

export function AppointmentForm({ locale, dict, kvkkHref, homeHref }: AppointmentFormProps) {
  const [state, formAction] = useActionState(submitAppointment, initialAppointmentState);
  const [started, setStarted] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const startedAtRef = useRef<HTMLInputElement>(null);
  const initialTimestampRef = useRef<string>("0");
  const successRef = useRef<HTMLDivElement>(null);
  const copy = dict.appointment;

  // Formun açılma anını gizli alana yazar; sunucudaki bot kontrolü formun
  // insan hızında doldurulup doldurulmadığını buradan anlar. defaultValue da
  // güncellendiği için doğrulama hatası sonrası form sıfırlansa bile zaman damgası korunur.
  useEffect(() => {
    if (initialTimestampRef.current === "0") {
      initialTimestampRef.current = String(Date.now());
    }
    if (startedAtRef.current) {
      startedAtRef.current.defaultValue = initialTimestampRef.current;
      startedAtRef.current.value = initialTimestampRef.current;
    }
  });

  // Kullanıcı aydınlatma metnine veya başka sayfalara geçip döndüğünde taslağı geri yükler.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const draft = readDraft();
    if (draft) {
      applyDraftToForm(form, draft);
    }
  }, []);

  // Saat dilimi takviminden bir aralık seçildiğinde online seçeneğini işaretler ve saat bilgisini mesaja ekler.
  useEffect(() => {
    const handleSlotSelect = (event: Event) => {
      const form = formRef.current;
      if (!form) return;
      const detail = (event as CustomEvent<SelectedSlotDetail>).detail;
      if (!detail?.note) return;

      const onlineRadio = form.querySelector<HTMLInputElement>(
        'input[name="meetingPreference"][value="online"]',
      );
      if (onlineRadio) {
        onlineRadio.checked = true;
      }

      const messageField = form.elements.namedItem("message");
      if (messageField instanceof HTMLTextAreaElement) {
        const cleaned = messageField.value.replace(SLOT_LINE_MARKER, "").trimStart();
        messageField.value = cleaned ? `${detail.note}\n${cleaned}` : detail.note;
      }

      const data = new FormData(form);
      const readStr = (key: string) => {
        const value = data.get(key);
        return typeof value === "string" ? value : "";
      };
      writeDraft({
        fullName: readStr("fullName"),
        age: readStr("age"),
        phone: readStr("phone"),
        email: readStr("email"),
        meetingPreference: readStr("meetingPreference"),
        reason: readStr("reason"),
        message: readStr("message"),
        consent: data.get("consent") === "on",
      });
    };

    window.addEventListener(SLOT_SELECT_EVENT, handleSlotSelect);
    return () => window.removeEventListener(SLOT_SELECT_EVENT, handleSlotSelect);
  }, []);

  useEffect(() => {
    if (state.status === "success") {
      clearDraft();
      successRef.current?.focus();
      trackEvent(ANALYTICS_EVENTS.formSubmitted);
    } else if (state.status === "error" && state.values) {
      writeDraft(state.values);
    }
  }, [state.status, state.values]);

  // Yalnızca "form doldurulmaya başlandı" bilgisi gönderilir; alan içerikleri asla.
  const handleFirstInput = () => {
    if (started) return;
    setStarted(true);
    trackEvent(ANALYTICS_EVENTS.formStart);
  };

  const syncDraftFromForm = () => {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const readStr = (key: string) => {
      const value = data.get(key);
      return typeof value === "string" ? value : "";
    };
    writeDraft({
      fullName: readStr("fullName"),
      age: readStr("age"),
      phone: readStr("phone"),
      email: readStr("email"),
      meetingPreference: readStr("meetingPreference"),
      reason: readStr("reason"),
      message: readStr("message"),
      consent: data.get("consent") === "on",
    });
  };

  const handleFormActivity = () => {
    handleFirstInput();
    syncDraftFromForm();
  };

  const handlePhoneChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const raw = input.value;
    const cursor = input.selectionStart ?? raw.length;
    const digitsBeforeCursor = raw.slice(0, cursor).replace(/\D/g, "").length;
    const hasPlusBeforeCursor = raw.slice(0, cursor).includes("+");

    const formatted = formatPhoneInput(raw);
    if (formatted === raw) return;

    input.value = formatted;

    let seenDigits = 0;
    let nextPos = formatted.length;
    for (let i = 0; i < formatted.length; i++) {
      if (/\d/.test(formatted[i])) seenDigits += 1;
      if (
        seenDigits >= digitsBeforeCursor &&
        (digitsBeforeCursor > 0 || !hasPlusBeforeCursor || formatted[i] === "+")
      ) {
        nextPos = i + 1;
        break;
      }
    }
    if (digitsBeforeCursor === 0 && !hasPlusBeforeCursor) nextPos = 0;
    input.setSelectionRange(nextPos, nextPos);
  };

  if (state.status === "success") {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        className="rounded-3xl border border-ice-200 bg-ice-50 p-8 text-center sm:p-12"
      >
        <p aria-hidden="true" className="text-3xl">
          ✓
        </p>
        <h2 className="mt-4 font-serif text-2xl text-ink-900">{copy.successTitle}</h2>
        <p className="mx-auto mt-3 max-w-md text-[1rem] leading-relaxed text-ink-600">
          {copy.successBody}
        </p>
        <div className="mt-7">
          <ButtonLink href={homeHref} variant="secondary">
            {copy.successCta}
          </ButtonLink>
        </div>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};
  const values = state.values;

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      onInput={handleFormActivity}
      onChange={handleFormActivity}
      className="space-y-7"
    >
      <input type="hidden" name="locale" value={locale} />
      <input ref={startedAtRef} type="hidden" name="startedAt" defaultValue="0" />

      {/* Bot koruması: gerçek kullanıcılara görünmez, ekran okuyuculardan gizli */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {state.status === "error" && state.message ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-800">{copy.errorTitle}</p>
          <p className="mt-1 text-sm text-red-700">{state.message}</p>
        </div>
      ) : null}

      <div key={state.attempt ?? 0} className="space-y-7">
        <p className="text-xs text-ink-500">
          <span aria-hidden="true" className="text-red-600">
            *
          </span>{" "}
          {copy.requiredNote}
        </p>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="fullName" required>
              {copy.fullName}
            </Label>
            <Input
              id="fullName"
              name="fullName"
              defaultValue={values?.fullName ?? ""}
              autoComplete="name"
              required
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? "fullName-error" : undefined}
              className="mt-2"
            />
            <FieldError id="fullName-error">{errors.fullName}</FieldError>
          </div>

          <div>
            <Label htmlFor="age" required>
              {copy.age}
            </Label>
            <Input
              id="age"
              name="age"
              type="number"
              inputMode="numeric"
              min={0}
              max={120}
              defaultValue={values?.age ?? ""}
              required
              aria-invalid={Boolean(errors.age)}
              aria-describedby={errors.age ? "age-error" : undefined}
              className="mt-2"
            />
            <FieldError id="age-error">{errors.age}</FieldError>
          </div>

          <div>
            <Label htmlFor="phone" required>
              {copy.phone}
            </Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              placeholder={copy.phonePlaceholder}
              defaultValue={values?.phone ? formatPhoneInput(values.phone) : ""}
              onChange={handlePhoneChange}
              autoComplete="tel"
              required
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "phone-hint phone-error" : "phone-hint"}
              className="mt-2"
            />
            <FieldHint id="phone-hint">{copy.phoneHint}</FieldHint>
            <FieldError id="phone-error">{errors.phone}</FieldError>
          </div>

          <div>
            <Label htmlFor="email" hint={dict.common.optional}>
              {copy.email}
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={values?.email ?? ""}
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
              className="mt-2"
            />
            <FieldError id="email-error">{errors.email}</FieldError>
          </div>
        </div>

        <fieldset
          aria-invalid={Boolean(errors.meetingPreference)}
          aria-describedby={errors.meetingPreference ? "meetingPreference-error" : undefined}
        >
          <legend className="text-sm font-medium text-ink-800">
            {copy.preference}
            <span aria-hidden="true" className="ml-0.5 text-red-600">
              *
            </span>
          </legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {MEETING_PREFERENCES.map((value) => (
              <RadioCard
                key={value}
                name="meetingPreference"
                value={value}
                label={copy.preferenceOptions[value]}
                defaultChecked={values?.meetingPreference === value}
              />
            ))}
          </div>
          <FieldError id="meetingPreference-error">{errors.meetingPreference}</FieldError>
        </fieldset>

        <div>
          <Label htmlFor="reason" required>
            {copy.reason}
          </Label>
          <Select
            id="reason"
            name="reason"
            defaultValue={values?.reason ?? ""}
            required
            aria-invalid={Boolean(errors.reason)}
            aria-describedby={errors.reason ? "reason-error" : undefined}
            className="mt-2"
          >
            <option value="" disabled>
              —
            </option>
            {APPOINTMENT_REASONS.map((value) => (
              <option key={value} value={value}>
                {copy.reasonOptions[value]}
              </option>
            ))}
          </Select>
          <FieldError id="reason-error">{errors.reason}</FieldError>
        </div>

        <div>
          <Label htmlFor="message" hint={dict.common.optional}>
            {copy.message}
          </Label>
          <Textarea
            id="message"
            name="message"
            defaultValue={values?.message ?? ""}
            maxLength={1500}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? "message-hint message-error" : "message-hint"}
            className="mt-2"
          />
          <FieldHint id="message-hint">{copy.messageHint}</FieldHint>
          <FieldError id="message-error">{errors.message}</FieldError>
        </div>

        <div className="rounded-2xl bg-ink-50 p-5">
          <label className="flex cursor-pointer items-start gap-3 text-[0.95rem] leading-relaxed text-ink-700">
            <input
              type="checkbox"
              name="consent"
              defaultChecked={Boolean(values?.consent)}
              required
              aria-invalid={Boolean(errors.consent)}
              aria-describedby={errors.consent ? "consent-error" : undefined}
              className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-ice-700)]"
            />
            <span>
              {copy.consent}
              <span aria-hidden="true" className="ml-0.5 text-red-600">
                *
              </span>{" "}
              <Link href={kvkkHref} className="text-ice-700 underline underline-offset-4">
                {copy.consentLinkText}
              </Link>
            </span>
          </label>
          <FieldError id="consent-error">{errors.consent}</FieldError>
          <p className="mt-4 text-xs leading-relaxed text-ink-500">{copy.privacyNote}</p>
        </div>
      </div>

      <SubmitButton label={copy.submit} pendingLabel={copy.submitting} />
    </form>
  );
}
