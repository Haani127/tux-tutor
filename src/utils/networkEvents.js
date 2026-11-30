/**
 * Tiny, UI-agnostic event bus for API request outcomes.
 *
 * The API client publishes here; the global network monitor subscribes and
 * decides whether a toast is warranted. Keeping this layer free of React and
 * toast imports means the client can be unit tested with `node --test`.
 */

const subscribers = new Set();

export function subscribeNetworkEvents(listener) {
    if (typeof listener !== 'function') return () => {};
    subscribers.add(listener);
    return () => subscribers.delete(listener);
}

export function publishNetworkEvent(event) {
    for (const listener of [...subscribers]) {
        try {
            listener(event);
        } catch {
            // A broken listener must never break an in-flight API request.
        }
    }
}
