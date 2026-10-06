/**
 * Synthesizes an audio chime using Web Audio API without needing external sound files.
 */
export function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Chime Note 1: E5 (659.25Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0.3, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Chime Note 2: B5 (987.77Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(987.77, now + 0.12);
    gain2.gain.setValueAtTime(0.35, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.65);
  } catch (err) {
    console.warn("Audio chime could not play:", err);
  }
}

/**
 * Requests device notification permission from browser/OS.
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!("Notification" in window)) {
    return "denied";
  }
  if (Notification.permission === "granted") {
    return "granted";
  }
  const perm = await Notification.requestPermission();
  return perm;
}

/**
 * Sends a native device push notification + audio chime alert.
 */
export async function sendAdminNotification(
  title: string,
  options?: NotificationOptions
): Promise<void> {
  playChime();

  if (!("Notification" in window) || Notification.permission !== "granted") {
    return;
  }

  const defaultOptions: NotificationOptions = {
    icon: "/pwa-192x192.png",
    badge: "/favicon.svg",
    tag: "dreamlight-admin-alert",
    ...options,
  };

  try {
    // Try via active service worker registration first
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && "showNotification" in reg) {
        await reg.showNotification(title, defaultOptions);
        return;
      }
    }
    // Fallback to standard web notification
    new Notification(title, defaultOptions);
  } catch (err) {
    console.warn("Could not dispatch device notification:", err);
  }
}
