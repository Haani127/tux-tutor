/**
 * Global network status UI — online/offline detection + server availability.
 *
 * Uses the application's existing Halo Toast system (src/utils/toast.js), so
 * no second notification library is introduced. Stable toast IDs replace an
 * existing notice instead of stacking duplicates, and transitions are
 * deduplicated so a burst of failing requests produces one notification.
 */

import notify from './toast';
import { ErrorType, NETWORK_STATUS_MESSAGES } from './networkErrors';
import { subscribeNetworkEvents } from './networkEvents';

const OFFLINE_TOAST_ID = 'network-offline';
const SERVER_TOAST_ID = 'network-server-unavailable';
const RESTORED_TOAST_ID = 'network-restored';
const SERVER_NOTICE_COOLDOWN_MS = 30_000;
const RESTORED_NOTICE_COOLDOWN_MS = 10_000;

const listeners = new Set();

let status = {
    online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
    server: 'unknown', // 'unknown' | 'available' | 'unavailable'
};

let offlineNoticeShown = false;
let serverNoticeShown = false;
let lastServerNoticeAt = 0;
let lastRestoredNoticeAt = 0;

function update(patch) {
    status = { ...status, ...patch };
    for (const listener of listeners) {
        try {
            listener(status);
        } catch {
            // Never let a consumer break global network handling.
        }
    }
}

export function getNetworkStatus() {
    return { ...status };
}

export function subscribeNetworkStatus(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    listener(status);
    return () => listeners.delete(listener);
}

function showOfflineNotice() {
    if (offlineNoticeShown) return;
    offlineNoticeShown = true;
    notify.info(NETWORK_STATUS_MESSAGES.OFFLINE, '', {
        id: OFFLINE_TOAST_ID,
        duration: Infinity,
        closeButton: false,
    });
}

function showServerNotice() {
    const now = Date.now();
    if (serverNoticeShown || now - lastServerNoticeAt < SERVER_NOTICE_COOLDOWN_MS) return;
    serverNoticeShown = true;
    lastServerNoticeAt = now;
    notify.error(NETWORK_STATUS_MESSAGES.SERVER_UNAVAILABLE, '', {
        id: SERVER_TOAST_ID,
        duration: 5000,
    });
}

function showRestoredNotice() {
    const now = Date.now();
    if (now - lastRestoredNoticeAt < RESTORED_NOTICE_COOLDOWN_MS) return;
    lastRestoredNoticeAt = now;
    notify.success(NETWORK_STATUS_MESSAGES.RESTORED, '', {
        id: RESTORED_TOAST_ID,
        duration: 3500,
    });
}

function handleOnlineChange(online) {
    if (status.online === online) return;
    update({ online });

    if (!online) {
        showOfflineNotice();
        return;
    }

    notify.dismiss(OFFLINE_TOAST_ID);
    if (offlineNoticeShown) {
        offlineNoticeShown = false;
        showRestoredNotice();
    }

    if (status.server === 'unavailable') {
        update({ server: 'available' });
        notify.dismiss(SERVER_TOAST_ID);
        if (serverNoticeShown) {
            serverNoticeShown = false;
            showRestoredNotice();
        }
    }
}

function handleRequestEvent(event) {
    if (event.kind === 'request_success') {
        if (status.server === 'unavailable' && serverNoticeShown) {
            notify.dismiss(SERVER_TOAST_ID);
            serverNoticeShown = false;
            showRestoredNotice();
        }
        if (status.server !== 'available') update({ server: 'available' });
        return;
    }

    if (event.type === ErrorType.OFFLINE) {
        showOfflineNotice();
        return;
    }

    const serverDown = event.type === ErrorType.SERVER_UNAVAILABLE
        || event.status === 502
        || event.status === 503
        || event.status === 504;

    if (serverDown) {
        if (status.server !== 'unavailable') update({ server: 'unavailable' });
        showServerNotice();
    }
    // Timeouts are treated as a slow connection, not a server outage: the
    // inline form message handles them and the session stays untouched.
}

function handleBrowserOffline() {
    handleOnlineChange(false);
}

function handleBrowserOnline() {
    handleOnlineChange(true);
}

/**
 * Attach browser connectivity listeners once. Returns a cleanup function so
 * React StrictMode's dev double-mount cannot leave duplicate listeners.
 */
export function startNetworkMonitor() {
    if (typeof window !== 'undefined') {
        window.addEventListener('offline', handleBrowserOffline);
        window.addEventListener('online', handleBrowserOnline);
    }
    const unsubscribe = subscribeNetworkEvents(handleRequestEvent);

    return () => {
        if (typeof window !== 'undefined') {
            window.removeEventListener('offline', handleBrowserOffline);
            window.removeEventListener('online', handleBrowserOnline);
        }
        unsubscribe();
    };
}
