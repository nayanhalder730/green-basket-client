"use client";

import { useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { LoaderCircle, Send } from "lucide-react";
import { contactApi } from "@/lib/api";
import type { ContactMessagePayload } from "@/lib/contact-types";

type FieldName = keyof ContactMessagePayload;
type FormErrors = Partial<Record<FieldName, string>>;

const EMPTY_FORM: ContactMessagePayload = {
  name: "",
  email: "",
  subject: "",
  message: "",
};

function validate(values: ContactMessagePayload): FormErrors {
  const errors: FormErrors = {};
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (values.name.length < 2 || values.name.length > 100) {
    errors.name = "Name must contain 2 to 100 characters.";
  }
  if (values.email.length > 254 || !emailPattern.test(values.email)) {
    errors.email = "Enter a valid email address.";
  }
  if (values.subject.length < 3 || values.subject.length > 120) {
    errors.subject = "Subject must contain 3 to 120 characters.";
  }
  if (values.message.length < 10 || values.message.length > 4000) {
    errors.message = "Message must contain 10 to 4000 characters.";
  }
  return errors;
}

export function ContactMessageForm() {
  const [values, setValues] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const submitLock = useRef(false);

  function setField(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSuccess(null);
    setFailure(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || isSubmitting) return;

    const payload = {
      name: values.name.trim(),
      email: values.email.trim().toLowerCase(),
      subject: values.subject.trim(),
      message: values.message.trim(),
    };
    const nextErrors = validate(payload);
    setErrors(nextErrors);
    setSuccess(null);
    setFailure(null);
    if (Object.keys(nextErrors).length > 0) return;

    submitLock.current = true;
    setIsSubmitting(true);
    try {
      await contactApi.submit(payload);
      setValues(EMPTY_FORM);
      setErrors({});
      setSuccess("Your message has been saved.");
    } catch (error) {
      setFailure(
        error instanceof Error
          ? error.message
          : "We could not save your message. Please try again."
      );
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="border border-[#d6ddd1] bg-white p-5 sm:p-8">
      <div className="flex items-start gap-4 border-b border-[#e3e8df] pb-5">
        <span className="flex size-10 shrink-0 items-center justify-center bg-[#e8ebdf] text-[#31573d]">
          <Send aria-hidden="true" className="size-[18px]" />
        </span>
        <div>
          <h2 className="font-serif text-2xl text-[#1b3c2a]">Send us a message</h2>
          <p className="mt-1 text-sm leading-6 text-[#68766a]">
            Submit a message for storage in GreenBasket’s contact records.
          </p>
        </div>
      </div>

      <form
        className="mt-6 grid gap-5"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        aria-busy={isSubmitting}
      >
        {success ? (
          <p role="status" className="border-l-2 border-[#648366] bg-[#f2f4ed] px-4 py-3 text-sm leading-6 text-[#31573d]">
            {success}
          </p>
        ) : null}
        {failure ? (
          <p role="alert" className="border-l-2 border-[#a86249] bg-[#fff4ef] px-4 py-3 text-sm leading-6 text-[#754534]">
            {failure}
          </p>
        ) : null}

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" id="contact-name" error={errors.name}>
            <input
              id="contact-name"
              name="name"
              type="text"
              autoComplete="name"
              minLength={2}
              maxLength={100}
              required
              value={values.name}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "contact-name-error" : undefined}
              onChange={(event) => setField("name", event.target.value)}
              className={fieldClass}
            />
          </Field>
          <Field label="Email" id="contact-email" error={errors.email}>
            <input
              id="contact-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              value={values.email}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "contact-email-error" : undefined}
              onChange={(event) => setField("email", event.target.value)}
              className={fieldClass}
            />
          </Field>
        </div>
        <Field label="Subject" id="contact-subject" error={errors.subject}>
          <input
            id="contact-subject"
            name="subject"
            type="text"
            minLength={3}
            maxLength={120}
            required
            value={values.subject}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.subject)}
            aria-describedby={errors.subject ? "contact-subject-error" : undefined}
            onChange={(event) => setField("subject", event.target.value)}
            className={fieldClass}
          />
        </Field>
        <Field label="Message" id="contact-message" error={errors.message}>
          <textarea
            id="contact-message"
            name="message"
            rows={5}
            minLength={10}
            maxLength={4000}
            required
            value={values.message}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? "contact-message-error" : undefined}
            onChange={(event) => setField("message", event.target.value)}
            className={`${fieldClass} min-h-32 resize-y py-3`}
          />
        </Field>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-sm bg-[#1d4934] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#153a29] disabled:cursor-wait disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47724f]"
        >
          {isSubmitting ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Send aria-hidden="true" className="size-4" />}
          {isSubmitting ? "Saving your message…" : "Send message"}
        </button>
      </form>
    </div>
  );
}

const fieldClass =
  "mt-1.5 min-h-11 w-full border border-[#d2dbcf] bg-[#fafaf7] px-3 text-sm text-[#344b38] outline-none placeholder:text-[#8a978a] disabled:cursor-not-allowed disabled:opacity-75 focus-visible:border-[#648366] focus-visible:ring-2 focus-visible:ring-[#648366]/20";

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[#354a3a]">
        {label}
        {children}
      </label>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-[#9b4a35]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
