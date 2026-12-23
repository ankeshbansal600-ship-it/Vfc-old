"use client";

import React, { useRef, useState, useEffect } from "react";
import { Camera, RefreshCw, Trash2, ShieldCheck, CheckCircle2, Upload } from "lucide-react";

interface PhotoVerificationCaptureProps {
  required?: boolean;
  verificationPhotoKey: string | null;
  onVerifiedChange: (key: string | null) => void;
}

export function PhotoVerificationCapture({
  required = false,
  verificationPhotoKey,
  onVerifiedChange,
}: PhotoVerificationCaptureProps) {
  const [permissionAsked, setPermissionAsked] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const requestAndOpenCamera = async () => {
    setErrorMsg(null);
    setPermissionAsked(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg(
          "Camera API is not supported on this browser. You can optionally select a photo manually below."
        );
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setErrorMsg(
        "Camera permission was declined or no camera was detected. You may continue without it or upload manually."
      );
    }
  };

  const uploadBlob = async (blob: Blob, filename: string) => {
    setUploading(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", new File([blob], filename, { type: blob.type || "image/jpeg" }));
      fd.append("purpose", "verification");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }
      onVerifiedChange(data.verificationPhotoKey);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload photo.");
      onVerifiedChange(null);
    } finally {
      setUploading(false);
    }
  };

  const captureSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setPreviewDataUrl(dataUrl);
    stopCamera();

    canvas.toBlob(
      (blob) => {
        if (blob) {
          uploadBlob(blob, "checkout-verification.jpg");
        }
      },
      "image/jpeg",
      0.85
    );
  };

  const handleFallbackFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPreviewDataUrl(String(reader.result));
    reader.readAsDataURL(file);
    uploadBlob(file, file.name);
  };

  const handleRemove = () => {
    stopCamera();
    setPreviewDataUrl(null);
    onVerifiedChange(null);
    setErrorMsg(null);
  };

  return (
    <div className="rounded-2xl border border-orange-200 dark:border-stone-800 bg-orange-50/50 dark:bg-stone-900/60 p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm font-bold text-stone-900 dark:text-white">
              Customer Photo Verification
            </h4>
            <span className="rounded-full bg-stone-200 dark:bg-stone-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone-700 dark:text-stone-300">
              {required ? "Required" : "Optional"}
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            Helps VFC prioritize genuine orders and prevent prank COD deliveries. Camera opens{" "}
            <strong>only after your explicit permission</strong> and your photo is encrypted & visible{" "}
            <strong>exclusively inside authorized Admin Order Details</strong>.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-3 rounded-xl bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
          {errorMsg}
        </div>
      )}

      {!cameraOpen && !previewDataUrl && (
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={requestAndOpenCamera}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition cursor-pointer"
          >
            <Camera className="h-4 w-4" />
            Allow Camera & Capture Photo
          </button>

          {permissionAsked && (
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 cursor-pointer hover:bg-stone-50">
              <Upload className="h-3.5 w-3.5" />
              Select Photo Instead
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFallbackFile}
                className="hidden"
              />
            </label>
          )}
        </div>
      )}

      {cameraOpen && (
        <div className="mt-3 space-y-2.5">
          <div className="relative overflow-hidden rounded-xl bg-black aspect-video max-w-sm">
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={captureSnapshot}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              Capture Now
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-200 dark:bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-700 dark:text-stone-300 cursor-pointer"
            >
              Cancel Camera
            </button>
          </div>
        </div>
      )}

      {previewDataUrl && (
        <div className="mt-3 flex items-center gap-3 flex-wrap">
          <div className="relative h-20 w-24 overflow-hidden rounded-xl border-2 border-emerald-500 bg-stone-900">
            <img
              src={previewDataUrl}
              alt="Verification preview"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              {uploading
                ? "Encrypting & uploading securely..."
                : verificationPhotoKey
                ? "Verification photo attached privately"
                : "Ready"}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewDataUrl(null);
                  onVerifiedChange(null);
                  requestAndOpenCamera();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-200 dark:bg-stone-800 px-2.5 py-1.5 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-300 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retake
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="inline-flex items-center gap-1 rounded-lg bg-red-100 dark:bg-red-950/60 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
