export interface AppointmentFormValues {
  fullName: string;
  age: string;
  phone: string;
  email: string;
  meetingPreference: string;
  reason: string;
  message: string;
  consent: boolean;
}

export interface AppointmentFormState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: AppointmentFormValues;
  attempt?: number;
}

export const initialAppointmentState: AppointmentFormState = { status: "idle" };
