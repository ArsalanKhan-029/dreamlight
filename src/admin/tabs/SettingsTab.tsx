import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Film,
  Globe,
  Loader2,
  Phone,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../../lib/data";
import { useToast } from "../../context/ToastContext";
import { useSettings } from "../../context/SettingsContext";

const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

const CONTACT_FIELDS: { key: string; label: string; hint: string; type?: string; placeholder?: string }[] = [
  {
    key: "call_number",
    label: "Call-to-book number",
    hint: "Used by the “Call to Book” button. Format: +919381451194",
    type: "tel",
    placeholder: "+919381451194",
  },
  {
    key: "whatsapp_number",
    label: "WhatsApp number",
    hint: "Used by the floating WhatsApp button and customer notifications. e.g. 919381451194",
    placeholder: "919381451194",
  },
  {
    key: "instagram_url",
    label: "Instagram URL",
    hint: "Full profile link, e.g. https://www.instagram.com/yourhandle",
    type: "url",
    placeholder: "https://www.instagram.com/dreamlightpravitetheater/",
  },
  {
    key: "maps_url",
    label: "Google Maps link",
    hint: "Share link for the Location button and booking directions.",
    type: "url",
    placeholder: "https://www.google.com/maps/search/?api=1&query=...",
  },
];

function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  return m ? m[1] : null;
}

export default function SettingsTab() {
  const { push } = useToast();
  const { refresh: refreshGlobalSettings } = useSettings();

  const [values, setValues] = useState<Record<string, string> | null>(null);
  const [savingContact, setSavingContact] = useState(false);

  // Floating video management states
  const [videoTab, setVideoTab] = useState<"upload" | "external">("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [externalUrlInput, setExternalUrlInput] = useState("");
  const [savingExternal, setSavingExternal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [deletionError, setDeletionError] = useState<string | null>(null);
  const [retryingDelete, setRetryingDelete] = useState(false);

  // Confirmation modal state for permanent video removal or replacement
  const [confirmAction, setConfirmAction] = useState<
    | { type: "replace_with_upload"; file: File }
    | { type: "replace_with_external"; url: string }
    | { type: "remove_video" }
    | null
  >(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api
      .getSettings()
      .then((s) => {
        setValues(s);
        if (s.video_url && !s.video_storage_path) {
          setExternalUrlInput(s.video_url);
          setVideoTab("external");
        }
      })
      .catch((e) => {
        push(String(e), "error");
        setValues({});
      });
  }, [push]);

  const currentVideoUrl = values?.video_url?.trim() || "";
  const currentStoragePath = values?.video_storage_path?.trim() || "";
  const isUploadedVideo = Boolean(currentStoragePath);
  const currentYtId = useMemo(() => (currentVideoUrl ? youtubeId(currentVideoUrl) : null), [currentVideoUrl]);

  // Handle local file selection with strict validation
  function handleFileSelect(file: File | null) {
    setSelectedFile(null);
    setFileError(null);
    if (!file) return;

    const isMp4 = file.name.toLowerCase().endsWith(".mp4") || file.type === "video/mp4";
    if (!isMp4) {
      setFileError("Only .mp4 video files are accepted. Please select a valid MP4 file.");
      push("Invalid file: Only .mp4 files are supported.", "error");
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      setFileError(`File size (${mb} MB) exceeds the maximum allowed limit of 50 MB.`);
      push(`File too large (${mb} MB). Max allowed size is 50 MB.`, "error");
      return;
    }

    setSelectedFile(file);
  }

  // Pre-upload trigger: checks if confirmation is needed
  function triggerUpload() {
    if (!selectedFile) return;
    if (currentStoragePath) {
      setConfirmAction({ type: "replace_with_upload", file: selectedFile });
    } else {
      void executeUpload(selectedFile);
    }
  }

  // Executes actual upload adhering to exact replacement order:
  // 1. Upload new file -> 2. Save settings -> 3. Delete previous storage file
  async function executeUpload(file: File) {
    setIsUploading(true);
    setUploadProgress(0);
    setDeletionError(null);

    const oldPath = currentStoragePath;

    try {
      // 1. Upload new file and verify success
      const upRes = await api.uploadVideo(file, (p) => setUploadProgress(p));
      if (upRes.error || !upRes.url || !upRes.path) {
        setIsUploading(false);
        setUploadProgress(null);
        return push(`Upload failed: ${upRes.error || "Unknown error"}`, "error");
      }

      // 2. Save new video_url and video_storage_path to site_settings
      const setUrlRes = await api.setSetting("video_url", upRes.url);
      const setPathRes = await api.setSetting("video_storage_path", upRes.path);

      if (setUrlRes.error || setPathRes.error) {
        setIsUploading(false);
        setUploadProgress(null);
        return push("Failed to update video settings.", "error");
      }

      // Update local state and global settings context immediately
      setValues((prev) => ({
        ...(prev ?? {}),
        video_url: upRes.url!,
        video_storage_path: upRes.path!,
      }));
      void refreshGlobalSettings();

      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      // 3. Permanently delete previous file from storage (if existed)
      if (oldPath) {
        const delRes = await api.deleteStoredVideo(oldPath);
        if (delRes.error) {
          console.error("Failed to delete previous video file from storage:", oldPath, delRes.error);
          setDeletionError(oldPath);
          push(
            `New video is live! However, failed to delete previous file (${oldPath}) from storage: ${delRes.error}`,
            "error"
          );
        } else {
          push("New video uploaded & published! Previous file permanently deleted.", "success");
        }
      } else {
        push("Video uploaded and published to Floating Video window!", "success");
      }
    } catch (err) {
      console.error("Upload error:", err);
      push(err instanceof Error ? err.message : "Failed to upload video.", "error");
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  }

  // Pre-save external URL trigger: checks if confirmation is needed
  function triggerSaveExternal() {
    const url = externalUrlInput.trim();
    if (!url) return push("Please enter a valid YouTube or video URL.", "error");
    if (currentStoragePath) {
      setConfirmAction({ type: "replace_with_external", url });
    } else {
      void executeSaveExternal(url);
    }
  }

  // Executes saving external URL and cleans up old uploaded file
  async function executeSaveExternal(url: string) {
    setSavingExternal(true);
    setDeletionError(null);
    const oldPath = currentStoragePath;

    try {
      // 1. Save new external URL and clear video_storage_path
      const setUrlRes = await api.setSetting("video_url", url);
      const setPathRes = await api.setSetting("video_storage_path", "");

      if (setUrlRes.error || setPathRes.error) {
        setSavingExternal(false);
        return push("Failed to save external video link.", "error");
      }

      setValues((prev) => ({
        ...(prev ?? {}),
        video_url: url,
        video_storage_path: "",
      }));
      void refreshGlobalSettings();

      // 2. Permanently delete old storage file if one existed
      if (oldPath) {
        const delRes = await api.deleteStoredVideo(oldPath);
        if (delRes.error) {
          console.error("Failed to delete previous video from storage:", oldPath, delRes.error);
          setDeletionError(oldPath);
          push(
            `External video saved, but could not delete previous file (${oldPath}) from storage: ${delRes.error}`,
            "error"
          );
        } else {
          push("External video link saved! Previous file permanently deleted from storage.", "success");
        }
      } else {
        push("External video link updated.", "success");
      }
    } catch (err) {
      console.error("Error saving external video:", err);
      push("Failed to update video link.", "error");
    } finally {
      setSavingExternal(false);
    }
  }

  // Trigger Remove Video confirmation
  function triggerRemoveVideo() {
    if (!currentVideoUrl && !currentStoragePath) return;
    if (currentStoragePath) {
      setConfirmAction({ type: "remove_video" });
    } else {
      void executeRemoveVideo();
    }
  }

  // Executes removal of video and deletes stored file
  async function executeRemoveVideo() {
    const oldPath = currentStoragePath;
    setDeletionError(null);

    const setUrlRes = await api.setSetting("video_url", "");
    const setPathRes = await api.setSetting("video_storage_path", "");

    if (setUrlRes.error || setPathRes.error) {
      return push("Failed to remove video.", "error");
    }

    setValues((prev) => ({
      ...(prev ?? {}),
      video_url: "",
      video_storage_path: "",
    }));
    setExternalUrlInput("");
    void refreshGlobalSettings();

    if (oldPath) {
      const delRes = await api.deleteStoredVideo(oldPath);
      if (delRes.error) {
        console.error("Failed to delete video file from storage:", oldPath, delRes.error);
        setDeletionError(oldPath);
        push(
          `Video removed from site, but failed to delete file from storage: ${delRes.error}. Click retry below.`,
          "error"
        );
      } else {
        push("Video removed and file permanently deleted from storage.", "success");
      }
    } else {
      push("Video removed from floating window.", "success");
    }
  }

  // Retry deleting an orphaned file if previous delete failed
  async function retryDeleteOldFile() {
    if (!deletionError) return;
    setRetryingDelete(true);
    const res = await api.deleteStoredVideo(deletionError);
    setRetryingDelete(false);
    if (res.error) {
      push(`Retry failed: ${res.error}`, "error");
    } else {
      setDeletionError(null);
      push("Orphaned file successfully deleted from storage.", "success");
    }
  }

  // Copy public link to clipboard
  function copyLink(url: string) {
    if (!url) return;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      push("Video link copied to clipboard!", "success");
      setTimeout(() => setCopied(false), 2000);
    });
  }

  // Save General Contact & Social settings
  async function saveContactSettings() {
    if (!values) return;
    setSavingContact(true);
    for (const f of CONTACT_FIELDS) {
      const res = await api.setSetting(f.key, values[f.key] ?? "");
      if (res.error) {
        setSavingContact(false);
        return push(`${f.label}: ${res.error}`, "error");
      }
    }
    setSavingContact(false);
    void refreshGlobalSettings();
    push("Contact and social settings saved.", "success");
  }

  if (!values) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-stone-400">
        <Loader2 size={15} className="animate-spin" /> Loading settings…
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* ───────────────────────────────────────────────────────────── */}
      {/* Floating Video Management Section */}
      {/* ───────────────────────────────────────────────────────────── */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Film size={18} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-stone-800">Floating Video</h2>
              <p className="text-xs text-stone-400">
                Manage the floating preview player displayed on the public site
              </p>
            </div>
          </div>
          {currentVideoUrl ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live on Website
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-500">
              Hidden (No video set)
            </span>
          )}
        </div>

        {/* Failed deletion warning banner & retry */}
        {deletionError && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <div className="flex items-start gap-2">
              <AlertTriangle size={15} className="mt-0.5 shrink-0 text-red-600" />
              <div>
                <p className="font-medium">Orphaned file cleanup needed</p>
                <p className="text-[11px] text-red-700">
                  Storage file <code className="bg-red-100 px-1 py-0.5 rounded font-mono">{deletionError}</code> could
                  not be removed automatically.
                </p>
              </div>
            </div>
            <button
              onClick={retryDeleteOldFile}
              disabled={retryingDelete}
              className="flex items-center gap-1 shrink-0 rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
            >
              {retryingDelete ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
              Retry Delete
            </button>
          </div>
        )}

        {/* Current Active Video Details & Live Preview */}
        {currentVideoUrl && (
          <div className="mt-5 rounded-xl border border-stone-200 bg-stone-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-stone-700">Current Video:</span>
                <span className="rounded bg-stone-200 px-2 py-0.5 text-[10px] font-medium text-stone-700">
                  {isUploadedVideo ? "Supabase MP4 Upload" : currentYtId ? "YouTube Link" : "External MP4 Link"}
                </span>
              </div>
              <button
                onClick={triggerRemoveVideo}
                className="flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 hover:underline"
              >
                <Trash2 size={13} /> Remove video
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Preview Player */}
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-stone-300 bg-black shadow-inner">
                {currentYtId ? (
                  <iframe
                    src={`https://www.youtube.com/embed/${currentYtId}?mute=1&playsinline=1`}
                    title="Active floating video preview"
                    className="absolute inset-0 h-full w-full"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={currentVideoUrl}
                    controls
                    playsInline
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                )}
              </div>

              {/* URL and Copy Link */}
              <div className="flex flex-col justify-between space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-stone-500 mb-1">
                    Public Video URL
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={currentVideoUrl}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-700 font-mono focus:outline-none"
                    />
                    <button
                      onClick={() => copyLink(currentVideoUrl)}
                      className="flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 shrink-0"
                      title="Copy public link"
                    >
                      {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      {copied ? "Copied!" : "Copy link"}
                    </button>
                  </div>
                </div>

                {isUploadedVideo && (
                  <div className="rounded-lg bg-amber-50/60 border border-amber-200/60 p-2.5 text-[11px] text-amber-900">
                    <p className="font-medium flex items-center gap-1">
                      <Film size={12} className="text-amber-700" /> Stored in Supabase Bucket:
                    </p>
                    <p className="font-mono text-[10px] text-amber-800 break-all mt-0.5">
                      videos/{currentStoragePath}
                    </p>
                  </div>
                )}

                <p className="text-[11px] text-stone-400">
                  Replacing or removing this video will automatically delete the old stored file from the bucket.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Mode Selector Tabs */}
        <div className="mt-5">
          <div className="flex border-b border-stone-200">
            <button
              onClick={() => setVideoTab("upload")}
              className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-medium transition ${
                videoTab === "upload"
                  ? "border-amber-600 text-amber-800 bg-amber-50/30"
                  : "border-transparent text-stone-500 hover:text-stone-700"
              }`}
            >
              <Upload size={13} /> Option A: Upload MP4 Video (Max 50 MB)
            </button>
            <button
              onClick={() => setVideoTab("external")}
              className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-medium transition ${
                videoTab === "external"
                  ? "border-amber-600 text-amber-800 bg-amber-50/30"
                  : "border-transparent text-stone-500 hover:text-stone-700"
              }`}
            >
              <Globe size={13} /> Option B: Paste External Video Link
            </button>
          </div>

          {/* Option A: Upload .MP4 file */}
          {videoTab === "upload" && (
            <div className="mt-4 space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files?.[0]) handleFileSelect(e.dataTransfer.files[0]);
                }}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition ${
                  fileError
                    ? "border-red-300 bg-red-50/30"
                    : selectedFile
                    ? "border-amber-400 bg-amber-50/30"
                    : "border-stone-300 hover:border-amber-500 hover:bg-stone-50"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,.mp4"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                />
                <Upload size={24} className={selectedFile ? "text-amber-600" : "text-stone-400"} />
                <p className="mt-2 text-xs font-medium text-stone-700">
                  {selectedFile ? selectedFile.name : "Click to select or drag & drop an MP4 file"}
                </p>
                <p className="mt-1 text-[11px] text-stone-400">
                  Accepted format: <strong className="text-stone-600">.mp4</strong> only · Maximum size:{" "}
                  <strong className="text-stone-600">50 MB</strong>
                </p>
                {selectedFile && (
                  <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                    Size: {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                )}
              </div>

              {fileError && (
                <div className="flex items-center gap-1.5 text-xs text-red-600">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{fileError}</span>
                </div>
              )}

              {/* Progress Bar during upload */}
              {isUploading && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-amber-900">
                    <span className="flex items-center gap-1.5">
                      <Loader2 size={13} className="animate-spin text-amber-600" />
                      Uploading video to Supabase Storage…
                    </span>
                    <span>{uploadProgress ?? 0}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-amber-200/60">
                    <div
                      className="h-full bg-amber-600 transition-all duration-200 rounded-full"
                      style={{ width: `${uploadProgress ?? 0}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  onClick={triggerUpload}
                  disabled={!selectedFile || isUploading || Boolean(fileError)}
                  className="flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-50"
                >
                  {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  {currentVideoUrl ? "Upload & Replace Current Video" : "Upload & Publish Video"}
                </button>
                {selectedFile && !isUploading && (
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      setFileError(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="text-xs text-stone-400 hover:text-stone-600"
                  >
                    Clear selection
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Option B: External Video Link */}
          {videoTab === "external" && (
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600" htmlFor="external-url-input">
                  YouTube or Direct .mp4 URL
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="external-url-input"
                    type="url"
                    value={externalUrlInput}
                    onChange={(e) => setExternalUrlInput(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=… or https://…/video.mp4"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-xs focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    onClick={triggerSaveExternal}
                    disabled={!externalUrlInput.trim() || savingExternal}
                    className="flex items-center gap-1.5 shrink-0 rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-50"
                  >
                    {savingExternal ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                    Save Link
                  </button>
                </div>
                <span className="mt-1 block text-[11px] text-stone-400">
                  Supports YouTube standard URLs, Shorts, youtu.be, and direct HTTPS .mp4 links.
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* General Contact & Social Settings Section */}
      {/* ───────────────────────────────────────────────────────────── */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2.5 border-b border-stone-100 pb-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-100 text-stone-700">
            <Phone size={18} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-stone-800">Contact &amp; Location Settings</h2>
            <p className="text-xs text-stone-400">
              Update phone numbers, social media links, and Google Maps destination
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {CONTACT_FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="mb-1 block text-xs font-medium text-stone-600">{f.label}</span>
              <input
                type={f.type ?? "text"}
                value={values[f.key] ?? ""}
                placeholder={f.placeholder}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-xs focus:border-amber-500 focus:outline-none"
              />
              <span className="mt-1 block text-[11px] text-stone-400">{f.hint}</span>
            </label>
          ))}
        </div>

        <button
          onClick={saveContactSettings}
          disabled={savingContact}
          className="mt-6 flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-50"
        >
          {savingContact ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
          Save Contact Settings
        </button>
      </section>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Permanent Deletion Confirmation Modal */}
      {/* ───────────────────────────────────────────────────────────── */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <AlertTriangle size={20} />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-stone-900">
                  {confirmAction.type === "remove_video"
                    ? "Permanently Remove Video?"
                    : "Permanently Replace Video?"}
                </h3>
                <p className="mt-2 text-xs text-stone-600 leading-relaxed">
                  The current video will be <strong>permanently deleted from storage</strong> and cannot be recovered.
                </p>
                {currentStoragePath && (
                  <p className="mt-2 rounded bg-stone-100 p-2 font-mono text-[10px] text-stone-600 break-all">
                    Storage path: videos/{currentStoragePath}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                onClick={() => setConfirmAction(null)}
                className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const action = confirmAction;
                  setConfirmAction(null);
                  if (action.type === "replace_with_upload") {
                    void executeUpload(action.file);
                  } else if (action.type === "replace_with_external") {
                    void executeSaveExternal(action.url);
                  } else if (action.type === "remove_video") {
                    void executeRemoveVideo();
                  }
                }}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700"
              >
                Confirm &amp; Delete Old File
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
