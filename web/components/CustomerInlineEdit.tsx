"use client";

import { useState } from "react";
import { CustomerService, Customer } from "@/lib/customer-service";
import { extractApiErrorMessage } from "@/lib/api-client";

interface CustomerInlineEditProps {
  customer: Customer;
  /** Called when edits are saved successfully, receives the updated customer */
  onSaved: (updated: Customer) => void;
  /** Called when the user cancels editing or collapses the panel */
  onCancel: () => void;
}

/**
 * Lightweight, collapsible inline edit panel for an already-selected customer.
 *
 * Rendered beneath the customer selection badge so the merchant can quickly
 * correct a name, email, or note without leaving the form or opening a full
 * customer management screen.
 *
 * - Email uniqueness conflicts (409) are surfaced inline.
 * - All fields are optional except name (required).
 * - "Cancel" resets fields back to the original values.
 */
export function CustomerInlineEdit({
  customer,
  onSaved,
  onCancel,
}: CustomerInlineEditProps) {
  const [name, setName] = useState(customer.name);
  const [email, setEmail] = useState(customer.email ?? "");
  const [notes, setNotes] = useState(customer.notes ?? "");

  const [isSaving, setIsSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const isDirty =
    name.trim() !== customer.name ||
    (email.trim() || null) !== customer.email ||
    (notes.trim() || null) !== customer.notes;

  function validateEmail(value: string): boolean {
    if (!value.trim()) return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  function validateForm(): boolean {
    let ok = true;
    if (!name.trim()) {
      setNameError("Name is required");
      ok = false;
    } else {
      setNameError(null);
    }
    if (!validateEmail(email)) {
      setEmailError("Enter a valid email address");
      ok = false;
    } else {
      setEmailError(null);
    }
    return ok;
  }

  function handleReset() {
    setName(customer.name);
    setEmail(customer.email ?? "");
    setNotes(customer.notes ?? "");
    setNameError(null);
    setEmailError(null);
    setServerError(null);
    onCancel();
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSaving(true);
    setServerError(null);

    try {
      const updated = await CustomerService.update(customer.id, {
        name: name.trim(),
        email: email.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onSaved(updated);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      if (status === 409) {
        setServerError(
          "Another customer already uses this email address. Please use a different email.",
        );
      } else {
        setServerError(extractApiErrorMessage(err));
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mt-2 rounded-lg border border-blue-200 bg-blue-50/40 px-4 py-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
          Edit Customer
        </p>
        <button
          type="button"
          onClick={handleReset}
          aria-label="Close inline editor"
          className="rounded p-0.5 text-gray-400 hover:bg-blue-100 hover:text-gray-600 transition-colors"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <form onSubmit={handleSave} noValidate className="space-y-3">
        {/* Name */}
        <div>
          <label
            htmlFor="ie-name"
            className="block text-xs font-medium text-gray-700"
          >
            Name <span className="text-red-500">*</span>
          </label>
          <input
            id="ie-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
            }}
            aria-invalid={!!nameError}
            aria-describedby={nameError ? "ie-name-error" : undefined}
            className={`mt-0.5 block w-full rounded-md border px-3 py-1.5 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              nameError ? "border-red-400" : "border-gray-300"
            }`}
          />
          {nameError && (
            <p
              id="ie-name-error"
              role="alert"
              className="mt-0.5 text-xs text-red-600"
            >
              {nameError}
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="ie-email"
            className="block text-xs font-medium text-gray-700"
          >
            Email{" "}
            <span className="font-normal text-gray-400">(optional)</span>
          </label>
          <input
            id="ie-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(null);
              if (serverError) setServerError(null);
            }}
            placeholder="customer@example.com"
            aria-invalid={!!emailError}
            aria-describedby={emailError ? "ie-email-error" : undefined}
            className={`mt-0.5 block w-full rounded-md border px-3 py-1.5 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              emailError ? "border-red-400" : "border-gray-300"
            }`}
          />
          {emailError && (
            <p
              id="ie-email-error"
              role="alert"
              className="mt-0.5 text-xs text-red-600"
            >
              {emailError}
            </p>
          )}
        </div>

        {/* Notes */}
        <div>
          <label
            htmlFor="ie-notes"
            className="block text-xs font-medium text-gray-700"
          >
            Notes{" "}
            <span className="font-normal text-gray-400">(optional)</span>
          </label>
          <textarea
            id="ie-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="mt-0.5 block w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {serverError && (
          <p role="alert" className="text-xs text-red-600">
            {serverError}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            disabled={isSaving || !isDirty || !name.trim()}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300 transition-colors"
          >
            {isSaving ? "Saving…" : "Save Changes"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
