import path from "node:path";

/**
 * Media storage configuration.
 *
 * By default files are stored on the local filesystem under `.data/`.
 * For serverless deployments (Vercel, Netlify) mount a persistent volume
 * (e.g. `/var/task/storage`) and point these environment variables at it so
 * uploaded product photos, banner videos and private verification photos
 * survive deployments and restarts.
 *
 *   VFC_UPLOAD_DIR=/var/task/storage/uploads
 *   VFC_PRIVATE_UPLOAD_DIR=/var/task/storage/private-verifications
 */
export const PUBLIC_UPLOAD_DIR = path.resolve(
  process.env.VFC_UPLOAD_DIR || path.join(process.cwd(), ".data", "uploads")
);

export const PRIVATE_VERIFICATION_DIR = path.resolve(
  process.env.VFC_PRIVATE_UPLOAD_DIR ||
    path.join(process.cwd(), ".data", "private-verifications")
);

export const IMAGE_MIMES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export const VIDEO_MIMES: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
};

export const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8MB
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_VERIFICATION_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024; // 30MB
