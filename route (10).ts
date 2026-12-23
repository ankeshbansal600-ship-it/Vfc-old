import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { requireAdmin } from "@/lib/auth";
import { EXT_TO_MIME, PRIVATE_VERIFICATION_DIR } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const queryToken = req.nextUrl.searchParams.get("token");
  const auth = await requireAdmin(["owner", "manager", "staff"], queryToken);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { filename } = await context.params;
    const sanitized = path.basename(filename);
    if (sanitized !== filename || filename.includes("..")) {
      return new NextResponse("Invalid key", { status: 400 });
    }

    const filePath = path.join(PRIVATE_VERIFICATION_DIR, sanitized);
    const data = await fs.readFile(filePath);
    const ext = path.extname(sanitized).toLowerCase();
    const contentType = EXT_TO_MIME[ext] || "image/jpeg";

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new NextResponse("Verification photo not found", { status: 404 });
  }
}
