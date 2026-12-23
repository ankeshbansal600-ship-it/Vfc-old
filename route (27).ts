import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { getCurrentCustomer, requireAdmin } from "@/lib/auth";
import {
  IMAGE_MIMES,
  MAX_AVATAR_BYTES,
  MAX_IMAGE_BYTES,
  MAX_VERIFICATION_BYTES,
  MAX_VIDEO_BYTES,
  PRIVATE_VERIFICATION_DIR,
  PUBLIC_UPLOAD_DIR,
  VIDEO_MIMES,
} from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const purpose = String(formData.get("purpose") || "public");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    const mime = file.type.toLowerCase();

    if (purpose === "public") {
      const auth = await requireAdmin(["owner", "manager"]);
      if (!auth.authorized) {
        return NextResponse.json({ error: auth.error }, { status: auth.status });
      }

      const isImage = mime in IMAGE_MIMES;
      const isVideo = mime in VIDEO_MIMES;
      if (!isImage && !isVideo) {
        return NextResponse.json(
          { error: "Unsupported file format. Allowed: JPG, PNG, WEBP, GIF, MP4, WEBM." },
          { status: 400 }
        );
      }

      const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
      if (file.size > maxBytes) {
        return NextResponse.json(
          {
            error: isVideo
              ? "Video exceeds 30MB limit."
              : "Image exceeds 8MB limit.",
          },
          { status: 400 }
        );
      }

      const ext = isImage ? IMAGE_MIMES[mime] : VIDEO_MIMES[mime];
      const safeName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;
      await fs.mkdir(PUBLIC_UPLOAD_DIR, { recursive: true });
      const buffer = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(path.join(PUBLIC_UPLOAD_DIR, safeName), buffer);

      return NextResponse.json({
        url: `/api/media/${safeName}`,
        mediaType: isVideo ? "video" : "image",
        size: file.size,
      });
    }

    if (purpose === "avatar") {
      const customer = await getCurrentCustomer();
      if (!customer) {
        return NextResponse.json({ error: "Please log in to upload profile picture." }, { status: 401 });
      }
      if (!(mime in IMAGE_MIMES)) {
        return NextResponse.json(
          { error: "Profile picture must be JPG, PNG, or WEBP." },
          { status: 400 }
        );
      }
      if (file.size > MAX_AVATAR_BYTES) {
        return NextResponse.json({ error: "Profile photo exceeds 5MB limit." }, { status: 400 });
      }

      const ext = IMAGE_MIMES[mime];
      const safeName = `avatar-${customer.id}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
      await fs.mkdir(PUBLIC_UPLOAD_DIR, { recursive: true });
      const buffer = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(path.join(PUBLIC_UPLOAD_DIR, safeName), buffer);

      return NextResponse.json({
        url: `/api/media/${safeName}`,
      });
    }

    if (purpose === "verification") {
      if (!(mime in IMAGE_MIMES)) {
        return NextResponse.json(
          { error: "Verification photo must be a valid image (JPG, PNG, WEBP)." },
          { status: 400 }
        );
      }
      if (file.size > MAX_VERIFICATION_BYTES) {
        return NextResponse.json(
          { error: "Verification photo exceeds 5MB limit." },
          { status: 400 }
        );
      }

      const ext = IMAGE_MIMES[mime];
      const safeKey = `verif-${Date.now()}-${crypto.randomBytes(12).toString("hex")}${ext}`;
      await fs.mkdir(PRIVATE_VERIFICATION_DIR, { recursive: true });
      const buffer = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(path.join(PRIVATE_VERIFICATION_DIR, safeKey), buffer);

      return NextResponse.json({
        verificationPhotoKey: safeKey,
      });
    }

    return NextResponse.json({ error: "Invalid upload purpose." }, { status: 400 });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Failed to process file upload." }, { status: 500 });
  }
}
