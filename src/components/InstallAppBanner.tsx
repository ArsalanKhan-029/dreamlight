import { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Check if already in standalone mode (installed)
    const isRunningStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(isRunningStandalone);

    // Detect iOS
    const ua = window.navigator.userAgent;
    const isIosDevice = /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIOS(isIosDevice);

    // Check if previously dismissed in this session
    const isDismissed = sessionStorage.getItem("dreamlight_pwa_dismissed") === "true";
    if (isDismissed) setDismissed(true);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleCustomInstallTrigger = () => {
      setDismissed(false);
      if (isIosDevice) {
        setShowIOSModal(true);
      } else if (deferredPrompt) {
        void deferredPrompt.prompt();
      } else {
        // Fallback for browsers that don't support beforeinstallprompt or desktop
        alert("To install Dreamlight App, open your browser menu (⋮ or Share) and tap 'Install App' or 'Add to Home Screen'.");
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("open-install-pwa", handleCustomInstallTrigger);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("open-install-pwa", handleCustomInstallTrigger);
    };
  }, []);

  if (isStandalone || dismissed) return null;
  // If not iOS and no install prompt event yet, wait
  if (!deferredPrompt && !isIOS) return null;

  async function handleInstallClick() {
    if (isIOS) {
      setShowIOSModal(true);
      return;
    }
    if (!deferredPrompt) return;

    await deferredPrompt.prompt();
    const choiceResult = await deferredPrompt.userChoice;
    if (choiceResult.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }

  function handleDismiss() {
    setDismissed(true);
    sessionStorage.setItem("dreamlight_pwa_dismissed", "true");
  }

  return (
    <>
      {/* Bottom Mobile Sticky Banner */}
      <aside
        aria-label="Install application banner"
        className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md animate-fade-in-up rounded-2xl border border-gold/40 bg-night-soft/95 p-3.5 shadow-2xl backdrop-blur-md sm:bottom-6 sm:left-auto sm:right-6"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-gold/15 text-gold">
            <Smartphone size={22} />
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="truncate text-xs font-semibold text-cream sm:text-sm">
              Install Dreamlight App
            </h3>
            <p className="truncate text-[11px] text-cream/70">
              Add to Home Screen for 1-tap fast booking
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gold px-3 py-1.5 text-xs font-bold text-night shadow-md transition hover:bg-gold-light active:scale-95"
            >
              <Download size={13} /> Install
            </button>
            <button
              onClick={handleDismiss}
              aria-label="Dismiss install banner"
              className="rounded-lg p-1.5 text-cream/50 transition hover:bg-cream/10 hover:text-cream"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* iOS Install Instruction Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-night/80 p-4 backdrop-blur-sm sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="w-full max-w-sm rounded-3xl border border-gold/30 bg-night-soft p-5 text-center shadow-2xl"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-gold/40 bg-gold/15 text-gold">
              <Smartphone size={24} />
            </div>

            <h3 id="ios-install-title" className="mt-3 font-display text-xl text-cream">
              Install on iPhone / iPad
            </h3>
            <p className="mt-1 text-xs text-muted">
              Follow these simple steps to add Dreamlight to your home screen:
            </p>

            <div className="mt-4 space-y-2.5 text-left text-xs text-cream/90">
              <div className="flex items-center gap-3 rounded-xl border border-cream/10 bg-surface/60 p-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gold/20 font-bold text-gold">
                  1
                </span>
                <span>
                  Tap the <strong className="text-gold">Share</strong> button{" "}
                  <Share size={13} className="inline text-gold" /> at the bottom of Safari.
                </span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-cream/10 bg-surface/60 p-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gold/20 font-bold text-gold">
                  2
                </span>
                <span>
                  Scroll down and tap <strong className="text-gold">&quot;Add to Home Screen&quot;</strong>.
                </span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-cream/10 bg-surface/60 p-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gold/20 font-bold text-gold">
                  3
                </span>
                <span>
                  Tap <strong className="text-gold">&quot;Add&quot;</strong> in the top right corner.
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowIOSModal(false)}
              className="btn-gold mt-5 w-full !py-2.5 text-xs"
            >
              Got it!
            </button>
          </div>
        </div>
      )}
    </>
  );
}
