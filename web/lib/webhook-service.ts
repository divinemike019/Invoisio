import { apiClient, extractApiErrorMessage } from '@/lib/api-client';

// ---------------------------------------------------------------------------
// Types that mirror the backend response shapes
// ---------------------------------------------------------------------------

export interface WebhookSecretMetadata {
  /** Whether a signing secret has been set. */
  hasSecret: boolean;
  /** Last-4/first-4 masked version, e.g. "abcd...wxyz". Null when unset. */
  maskedSecret: string | null;
  /** Full byte length of the stored secret. Null when unset. */
  secretLength: number | null;
}

export interface WebhookSecretRotationResult {
  /**
   * The new raw secret — shown once and never retrievable again.
   * The caller must copy it immediately.
   */
  secret: string;
  metadata: WebhookSecretMetadata;
}

export interface TestWebhookResult {
  success: boolean;
  statusCode: number | null;
  message: string;
  /** Truncated signature preview for visual confirmation. */
  signatureHeader: string;
}

export interface WebhookDelivery {
  id: string;
  invoiceId: string;
  url: string;
  status: 'pending' | 'success' | 'failed';
  attempts: number;
  lastAttemptAt: string | null;
  nextAttemptAt: string | null;
  createdAt: string;
}

export interface WebhookDeliveryHealth {
  deliveries: WebhookDelivery[];
  summary: {
    total: number;
    succeeded: number;
    pending: number;
    failed: number;
  };
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export const WebhookService = {
  /**
   * GET /webhooks/secret
   * Returns masked secret metadata for the current merchant.
   * The raw secret is never included.
   */
  async getSecretMetadata(): Promise<WebhookSecretMetadata> {
    try {
      const response = await apiClient.get<WebhookSecretMetadata>('/webhooks/secret');
      return response.data;
    } catch (error) {
      throw new Error(extractApiErrorMessage(error));
    }
  },

  /**
   * POST /webhooks/secret/rotate
   * Generates a new signing secret. The raw secret is returned **once**.
   * Restricted to merchant owners and admins.
   */
  async rotateSecret(): Promise<WebhookSecretRotationResult> {
    try {
      const response = await apiClient.post<WebhookSecretRotationResult>(
        '/webhooks/secret/rotate',
      );
      return response.data;
    } catch (error) {
      throw new Error(extractApiErrorMessage(error));
    }
  },

  /**
   * POST /webhooks/test
   * Fires a synthetic `invoice.paid` test event to the merchant's configured
   * webhook URL. Bypasses the delivery queue so the result is immediate.
   */
  async sendTest(): Promise<TestWebhookResult> {
    try {
      const response = await apiClient.post<TestWebhookResult>('/webhooks/test');
      return response.data;
    } catch (error) {
      throw new Error(extractApiErrorMessage(error));
    }
  },

  /**
   * GET /webhooks/deliveries?limit=N
   * Returns recent delivery attempts and a health summary for the current user.
   */
  async listDeliveries(limit = 20): Promise<WebhookDeliveryHealth> {
    try {
      const response = await apiClient.get<WebhookDeliveryHealth>(
        '/webhooks/deliveries',
        { params: { limit } },
      );
      return response.data;
    } catch (error) {
      throw new Error(extractApiErrorMessage(error));
    }
  },
};
