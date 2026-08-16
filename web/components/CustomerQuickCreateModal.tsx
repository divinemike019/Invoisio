"use client";

import { useState, useEffect, useRef } from "react";
import { CustomerService, Customer } from "@/lib/customer-service";
import { extractApiErrorMessage } from "@/lib/api-client";

interface CustomerQuickCreateModalProps {
  /** Pre-fill the name field (e.g., from whatever the user typed in search) */
  initialName?: string;
  /** Called when a customer was successfully created or an existing duplicate is selected */
  onCustomerReady: (customer: Customer) => void;
  /** Called when the modal is dismissed without a result */
  onClose: () => void;
}

/**
 * Modal overlay for quick customer creation.
 *
 * - Validates name (required) and email (valid format when provided).
 * - On 409 Conflict from the API it fetches matching customers and lets the
 *   merchant pick the existing record instead of abandoning the form.
 * - Dismissable via Escape key or the × button.
 */
export function CustomerQuickCreateModal({
  initialName = "",
  onCustomerReady,
  onClose,
}: CustomerQuickCreateModalProps) {
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  /** Duplicate customers surfaced after a 409 conflict response */
  const [duplicates, setDuplicates] = useState<Customer[]>([]);

  const nameRef = useRef<HTMLInputElement>(null);

  // Auto-focus name field on mount
  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  // Close on Escape
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  // Trap focus inside the modal (basic: prevent scroll-behind)
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  function validateEmail(value: string): boolean {
    if (!value.trim()) return true; // optional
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);
    setServerError(null);
    setDuplicates([]);

    try {
      const customer = await CustomerService.create({
        name: name.trim(),
        email: email.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onCustomerReady(customer);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;

      if (status === 409 && email.trim()) {
        // Try to surface existing matching customers for the user to choose
        try {
          const existing = await CustomerService.search(email.trim(), 5);
          if (existing.length > 0) {
            setDuplicates(existing);
            setServerError(
              "A customer with this email already exists. Select them below or use a different email.",
            );
          } else {
            setServerError(
              "A customer with this email already exists for this account.",
            );
          }
        } catch {
          setServerError(
            "A customer with this email already exists for this account.",
          );
        }
      } else {
        setServerError(extractApiErrorMessage(err));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-create-title"
      onClick={(e) => {
        // Close when clicking the backdrop (not the panel)
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Panel */}
      <div className="w-full max-w-md rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2
            id="quick-create-title"
            className="text-base font-semibold text-gray-900"
          >
            New Customer
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
          >
            <svg
              className="h-5 w-5"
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

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="px-6 py-5 space-y-4">
          {/* Name */}
          <div>
            <label
              htmlFor="qc-name"
              className="block text-sm font-medium text-gray-700"
            >
              Name <span className="text-red-500">*</span>
            </label>
            <input
              ref={nameRef}
              id="qc-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(null);
              }}
              placeholder="Customer or company name"
              aria-describedby={nameError ? "qc-name-error" : undefined}
              aria-invalid={!!nameError}
              className={`mt-1 block w-full rounded-md border px-3 py-2 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                nameError
                  ? "border-red-400 focus:ring-red-400"
                  : "border-gray-300"
              }`}
            />
            {nameError && (
              <p
                id="qc-name-error"
                role="alert"
                className="mt-1 text-xs text-red-600"
              >
                {nameError}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="qc-email"
              className="block text-sm font-medium text-gray-700"
            >
              Email{" "}
              <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <input
              id="qc-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
                if (duplicates.length) setDuplicates([]);
                if (serverError) setServerError(null);
              }}
              placeholder="customer@example.com"
              aria-describedby={emailError ? "qc-email-error" : undefined}
              aria-invalid={!!emailError}
              className={`mt-1 block w-full rounded-md border px-3 py-2 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                emailError
                  ? "border-red-400 focus:ring-red-400"
                  : "border-gray-300"
              }`}
            />
            {emailError && (
              <p
                id="qc-email-error"
                role="alert"
                className="mt-1 text-xs text-red-600"
              >
                {emailError}
              </p>
            )}
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="qc-notes"
              className="block text-sm font-medium text-gray-700"
            >
              Notes{" "}
              <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <textarea
              id="qc-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any useful context about this customer…"
              rows={2}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Server / duplicate error */}
          {serverError && (
            <div
              role="alert"
              className="rounded-md bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800"
            >
              {serverError}
            </div>
          )}

          {/* Duplicate suggestions */}
          {duplicates.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">
                Use an existing customer instead:
              </p>
              <ul className="space-y-1">
                {duplicates.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onCustomerReady(c)}
                      className="w-full rounded-md border border-gray-200 bg-gray-50 px-4 py-2.5 text-left text-sm hover:bg-blue-50 hover:border-blue-300 transition-colors"
                    >
                      <span className="font-medium text-gray-900">{c.name}</span>
                      {c.email && (
                        <span className="ml-2 text-gray-500">{c.email}</span>
                      )}
                      {c.notes && (
                        <span className="block mt-0.5 text-xs text-gray-400 truncate">
                          {c.notes}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="flex-1 rounded-md bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300 transition-colors"
            >
              {isSubmitting ? "Saving…" : "Save Customer"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
