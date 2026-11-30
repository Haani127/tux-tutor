/**
 * Centralized Halo Toast helper for Tux Tutor.
 *
 * Halo Toast (official Cult UI component) exposes three rim variants:
 *   - "default"     → informational / confirmation feedback
 *   - "success"     → successful operations
 *   - "destructive" → errors and failed operations
 *
 * Loading feedback is provided by Sonner's own API (the official Halo Toast
 * source documents `toast.custom` / `toast.promise` usage). `notify.loading`
 * renders the Halo surface with an indefinite duration; dismiss it with the
 * returned id via `notify.dismiss(id)` once the operation settles.
 */
import { toast as sonnerToast } from 'sonner';
import { showPolishedToast } from '../components/ui/halo-toast';

function push(variant, politeness) {
  return (title, description, options = {}) =>
    showPolishedToast({
      title,
      description,
      politeness,
      rimVariant: variant,
      ...options,
    });
}

export const notify = {
  /** Success rim — saved settings, completed operations, achievements. */
  success: push('success', 'status'),

  /** Error rim with assertive ARIA — failed requests and validation errors. */
  error: push('destructive', 'alert'),

  /** Default gradient rim — neutral information and confirmations. */
  info: push('default', 'status'),

  /**
   * Ongoing operation: Halo surface with no auto-dismiss. Call
   * `notify.dismiss(id)` (or pass the same `id` to success/error) when done.
   */
  loading: (title, description, options = {}) =>
    showPolishedToast({
      title,
      description,
      politeness: 'status',
      rimVariant: 'default',
      closeButton: false,
      duration: Infinity,
      ...options,
    }),

  /** Dismiss one toast by id, or every toast when no id is supplied. */
  dismiss: (id) => (id == null ? sonnerToast.dismiss() : sonnerToast.dismiss(id)),
};

export default notify;
