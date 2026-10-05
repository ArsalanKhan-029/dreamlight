import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Move, Volume2, VolumeX, X } from "lucide-react";
import { useContact } from "../context/SettingsContext";

const CLOSED_KEY = "dl_video_closed"; // sessionStorage — remembered for the session only

interface Pos {
  left: number;
  top: number;
}

function defaultPos(): Pos {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const panelW = w < 640 ? Math.min(260, w - 90) : 300;
  const panelH = w < 640 ? 160 : 190;
  // Sit above the contact row on mobile, to the left of it on desktop.
  const right = w < 640 ? 12 : 76;
  const bottom = w < 640 ? 68 : 20;
  return {
    left: Math.max(8, w - right - panelW),
    top: Math.max(8, h - bottom - panelH),
  };
}

/** Extracts a YouTube ID from common URL shapes; returns null for direct files. */
function youtubeId(url: string): string | null {
  const m =
    url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/) ?? null;
  return m ? m[1] : null;
}

export default function FloatingVideo() {
  const { video } = useContact();
  const [closed, setClosed] = useState(() => sessionStorage.getItem(CLOSED_KEY) === "1");
  const [minimized, setMinimized] = useState(false);
  const [muted, setMuted] = useState(true);
  const [pos, setPos] = useState<Pos | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ offsetX: number; offsetY: number } | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const ytId = useMemo(() => (video ? youtubeId(video) : null), [video]);
  const isYouTube = Boolean(ytId);
  const embedUrl = useMemo(() => {
    if (!video) return "";
    if (ytId)
      return `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=1&playsinline=1&enablejsapi=1&rel=0`;
    return video;
  }, [video, ytId]);

  useEffect(() => {
    if (!pos) setPos(defaultPos());
    const onResize = () => setPos(defaultPos()); // keep on-screen on resize
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [pos]);

  useEffect(() => {
    if (!video) setClosed(true);
    else if (sessionStorage.getItem(CLOSED_KEY) !== "1") setClosed(false);
  }, [video]);

  if (!video || closed || !pos) return null;

  const startDrag = (e: React.PointerEvent) => {
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    try {
      (e.target as Element).setPointerCapture?.(e.pointerId);
    } catch {
      /* pointer may not be capturable (e.g. synthetic events) — dragging still works */
    }
    dragRef.current = { offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top };
  };
  const onDrag = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const w = panelRef.current?.offsetWidth ?? 300;
    const h = panelRef.current?.offsetHeight ?? 190;
    const left = Math.min(Math.max(4, e.clientX - dragRef.current.offsetX), window.innerWidth - w - 4);
    const top = Math.min(Math.max(4, e.clientY - dragRef.current.offsetY), window.innerHeight - h - 4);
    setPos({ left, top });
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  const close = () => {
    setClosed(true);
    sessionStorage.setItem(CLOSED_KEY, "1");
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (isYouTube) {
      // YouTube requires the enablejsapi postMessage protocol for runtime mute control.
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: next ? "muteVideo" : "unMuteVideo", args: "" }),
        "*"
      );
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "playVideo", args: "" }),
        "*"
      );
    } else if (videoRef.current) {
      videoRef.current.muted = next;
      if (!next) void videoRef.current.play();
    }
  };

  return (
    <div
      ref={panelRef}
      style={{ left: pos.left, top: pos.top }}
      className="fixed z-50 w-[260px] overflow-hidden rounded-2xl border border-cream/20 bg-night shadow-2xl sm:w-[300px]"
      role="dialog"
      aria-label="Theatre preview video"
    >
      {/* Title bar — also the drag handle */}
      <div
        className="flex cursor-grab items-center justify-between gap-1 border-b border-cream/10 bg-night-soft px-2 py-1.5 active:cursor-grabbing"
        onPointerDown={startDrag}
        onPointerMove={onDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-gold">
          <Move size={11} /> Dreamlight TV
        </span>
        <span className="flex items-center gap-1">
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={toggleMute}
            aria-label={muted ? "Unmute video" : "Mute video"}
            className="rounded p-1 text-cream/70 transition hover:text-gold"
          >
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setMinimized((m) => !m)}
            aria-label={minimized ? "Restore video" : "Minimize video"}
            className="rounded p-1 text-cream/70 transition hover:text-gold"
          >
            {minimized ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={close}
            aria-label="Close video"
            className="rounded p-1 text-cream/70 transition hover:text-rose"
          >
            <X size={13} />
          </button>
        </span>
      </div>

      {!minimized && (
        <div className="relative aspect-video w-full bg-black">
          {isYouTube ? (
            <iframe
              key={embedUrl}
              ref={iframeRef}
              src={embedUrl}
              title="Dreamlight preview video"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <video
              key={embedUrl}
              ref={videoRef}
              src={embedUrl}
              autoPlay
              loop
              playsInline
              muted={muted}
              controls
              className="absolute inset-0 h-full w-full"
            />
          )}
        </div>
      )}
    </div>
  );
}
