import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { EXT_TO_MIME, PUBLIC_UPLOAD_DIR } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const sanitized = path.basename(filename);
    if (sanitized !== filename || filename.includes("..")) {
      return new NextResponse("Invalid filename", { status: 400 });
    }

    const filePath = path.join(PUBLIC_UPLOAD_DIR, sanitized);
    const data = await fs.readFile(filePath);
    const ext = path.extname(sanitized).toLowerCase();
    const contentType = EXT_TO_MIME[ext] || "application/octet-stream";

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "Accept-Ranges": "bytes",
      },
    });
  } catch {
    return new NextResponse("Media not found", { status: 404 });
  }
}
