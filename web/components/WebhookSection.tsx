'use client';

/**
 * WebhookSection — self-contained settings panel for webhook management.
 *
 * Renders three cards:
 *  1. Signing secret — shows masked metadata and lets owners/admins rotate.
 *  2. Test send — fires a synthetic invoice.paid event immediately.
 *  3. Delivery health — recent delivery history with a pass/fail summary.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  WebhookService,
  type WebhookDelivery,
  type WebhookDeliveryHealth,
  type WebhookSecretMetadata,
} from '@/lib/webhook-service';

// ---------------------------------------------------------------------------
// Shared sub-components (kept local to avoid polluting the global components
// directory with very narrow-use pieces)
// ---------------------------------------------------------------------------

function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}

function Alert({
  kind,
  children,
}: {
  kind: 'error' | 'success' | 'warning' | 'info';
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    error: 'border-red-200 bg-red-50 text-red-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
    info: 'border-blue-200 bg-blue-50 text-blue-900',
  };
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={`mt-3 rounded-md border p-2 text-sm ${styles[kind]}`}
    >
      {children}
    </p>
  );
}

function ActionButton({
  onClick,
  loading,
  disabled,
  variant = 'primary',
  children,
}: {
  onClick: () => void;
  loading: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'danger' | 'secondary';
  children: React.ReactNode;
}) {
  const variants: Record<string, string> = {
    primary:
      'bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-400',
    danger:
      'bg-red-600 text-white hover:bg-red-700 disabled:bg-gray-400',
    secondary:
      'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:text-gray-400',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading || disabled}
      className={`mt-4 inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold shadow-sm transition-colors disabled:cursor-not-allowed ${variants[variant]}`}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          Working…
        </span>
      ) : (
        children
      )}
    </button>
  );
}

// ---------------------------------------------------------------------------
// 1. Signing Secret card
// ---------------------------------------------------------------------------

function SecretCard() {
  const [meta, setMeta] = useState<WebhookSecretMetadata | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // After rotation the raw secret is shown exactly once.
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [rotating, setRotating] = useState(false);
  const [rotateError, setRotateError] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);

  useEffect(() => {
    WebhookService.getSecretMetadata()
      .then(setMeta)
      .catch((err: Error) => setLoadError(err.message));
  }, []);

  const handleRotate = useCallback(async () => {
    if (!confirmRotate) {
      // First click: ask for confirmation.
      setConfirmRotate(true);
      return;
    }
    setRotating(true);
    setRotateError(null);
    setNewSecret(null);
    setConfirmRotate(false);
    try {
      const result = await WebhookService.rotateSecret();
      setMeta(result.metadata);
      setNewSecret(result.secret);
    } catch (err) {
      setRotateError(err instanceof Error ? err.message : 'Rotation failed.');
    } finally {
      setRotating(false);
    }
  }, [confirmRotate]);

  const handleCopy = useCallback(() => {
    if (!newSecret) return;
    navigator.clipboard.writeText(newSecret).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [newSecret]);

  return (
    <Card
      title="Signing secret"
      subtitle="Used to sign webhook payloads with HMAC-SHA256. Verify the x-invoisio-signature header on your server."
    >
      {loadError && <Alert kind="error">{loadError}</Alert>}

      {meta && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          {meta.hasSecret ? (
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                Current secret
              </p>
              <p className="font-mono text-sm text-gray-800">
                {meta.maskedSecret}
                <span className="ml-2 text-xs text-gray-400">
                  ({meta.secretLength} chars)
                </span>
              </p>
            </div>
          ) : (
            <p className="text-sm text-gray-500 italic">
              No secret set — webhook payloads are unsigned.
            </p>
          )}
        </div>
      )}

      {/* Confirmation prompt */}
      {confirmRotate && (
        <Alert kind="warning">
          Rotating will immediately invalidate your current secret. Any existing
          integrations will need to be updated. Click{' '}
          <strong>Rotate secret</strong> again to confirm.
        </Alert>
      )}

      {/* New secret reveal */}
      {newSecret && (
        <div className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 p-4">
          <p className="text-xs font-semibold text-emerald-800 uppercase tracking-wide mb-2">
            New secret — copy it now, it won't be shown again
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded bg-white border border-emerald-200 px-3 py-2 text-xs font-mono text-gray-900 select-all">
              {newSecret}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy secret to clipboard"
              className="shrink-0 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
            >
              {copied ? '✓ Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {rotateError && <Alert kind="error">{rotateError}</Alert>}

      <ActionButton
        onClick={handleRotate}
        loading={rotating}
        variant={confirmRotate ? 'danger' : 'secondary'}
      >
        {confirmRotate ? '⚠ Confirm rotation' : meta?.hasSecret ? 'Rotate secret' : 'Generate secret'}
      </ActionButton>

      {confirmRotate && (
        <button
          type="button"
          onClick={() => setConfirmRotate(false)}
          className="mt-4 ml-3 text-sm text-gray-500 hover:text-gray-700 underline"
        >
          Cancel
        </button>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 2. Test-send card
// ---------------------------------------------------------------------------

function TestSendCard() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    statusCode: number | null;
    message: string;
    signatureHeader: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSend = useCallback(async () => {
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const res = await WebhookService.sendTest();
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test send failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <Card
      title="Test delivery"
      subtitle="Send a synthetic invoice.paid event to your configured webhook URL to verify your endpoint and signature checking."
    >
      <p className="text-sm text-gray-600">
        The test payload includes{' '}
        <code className="rounded bg-gray-100 px-1 py-0.5 text-xs font-mono">
          &quot;test&quot;: true
        </code>{' '}
        so you can distinguish it from real events. It is delivered immediately,
        bypassing the normal queue.
      </p>

      {result && (
        <div
          className={`mt-4 rounded-lg border p-4 ${
            result.success
              ? 'border-emerald-200 bg-emerald-50'
              : 'border-red-200 bg-red-50'
          }`}
        >
          <p
            className={`text-sm font-semibold ${
              result.success ? 'text-emerald-800' : 'text-red-800'
            }`}
          >
            {result.success ? '✓ Success' : '✗ Failed'}
            {result.statusCode != null && (
              <span className="ml-2 font-normal">
                — HTTP {result.statusCode}
              </span>
            )}
          </p>
          <p
            className={`mt-1 text-sm ${
              result.success ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {result.message}
          </p>
          <p className="mt-2 text-xs text-gray-500">
            Signature sent:{' '}
            <code className="font-mono">{result.signatureHeader}</code>
          </p>
        </div>
      )}

      {error && <Alert kind="error">{error}</Alert>}

      <ActionButton onClick={handleSend} loading={loading}>
        Send test webhook
      </ActionButton>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 3. Delivery health card
// ---------------------------------------------------------------------------

const STATUS_STYLES: Record<string, string> = {
  success: 'bg-emerald-100 text-emerald-700',
  pending: 'bg-amber-100 text-amber-700',
  failed: 'bg-red-100 text-red-700',
};

function DeliveryRow({ delivery }: { delivery: WebhookDelivery }) {
  const date = delivery.lastAttemptAt ?? delivery.createdAt;
  const formatted = new Date(date).toLocaleString(undefined, {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  return (
    <tr className="border-t border-gray-100">
      <td className="py-2 pr-4">
        <span
          className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
            STATUS_STYLES[delivery.status] ?? 'bg-gray-100 text-gray-600'
          }`}
        >
          {delivery.status}
        </span>
      </td>
      <td className="py-2 pr-4 font-mono text-xs text-gray-700 truncate max-w-[200px]">
        {delivery.url}
      </td>
      <td className="py-2 pr-4 text-xs text-gray-500 text-right">
        {delivery.attempts} attempt{delivery.attempts !== 1 ? 's' : ''}
      </td>
      <td className="py-2 text-xs text-gray-400 text-right whitespace-nowrap">
        {formatted}
      </td>
    </tr>
  );
}

function DeliveryHealthCard() {
  const [data, setData] = useState<WebhookDeliveryHealth | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await WebhookService.listDeliveries(20);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load deliveries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { summary } = data ?? {};

  return (
    <Card
      title="Delivery health"
      subtitle="Recent webhook delivery attempts. Pending items will be retried automatically with exponential back-off."
    >
      {/* Summary row */}
      {summary && (
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { label: 'Succeeded', value: summary.succeeded, color: 'text-emerald-700' },
            { label: 'Pending', value: summary.pending, color: 'text-amber-700' },
            { label: 'Failed', value: summary.failed, color: 'text-red-700' },
          ].map(({ label, value, color }) => (
            <div
              key={label}
              className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-center"
            >
              <p className={`text-2xl font-bold ${color}`}>{value}</p>
              <p className="mt-0.5 text-xs text-gray-500">{label}</p>
            </div>
          ))}
        </div>
      )}

      {error && <Alert kind="error">{error}</Alert>}

      {/* Delivery table */}
      {data && data.deliveries.length === 0 && !error && (
        <p className="text-sm text-gray-500 italic">
          No deliveries yet. Set a webhook URL in Notifications to start
          receiving events.
        </p>
      )}

      {data && data.deliveries.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-400 uppercase tracking-wide">
                <th className="pb-2 pr-4 font-medium">Status</th>
                <th className="pb-2 pr-4 font-medium">Endpoint</th>
                <th className="pb-2 pr-4 font-medium text-right">Attempts</th>
                <th className="pb-2 font-medium text-right">Last attempt</th>
              </tr>
            </thead>
            <tbody>
              {data.deliveries.map((d) => (
                <DeliveryRow key={d.id} delivery={d} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ActionButton onClick={load} loading={loading} variant="secondary">
        ↺ Refresh
      </ActionButton>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Public export: the combined Webhooks section
// ---------------------------------------------------------------------------

export function WebhookSection() {
  return (
    <div className="flex flex-col gap-6">
      <SecretCard />
      <TestSendCard />
      <DeliveryHealthCard />
    </div>
  );
}
