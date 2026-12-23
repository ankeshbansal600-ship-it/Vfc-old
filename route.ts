import { NextRequest, NextResponse } from "next/server";
import { db, adminUsers } from "@/db";
import { count, desc, eq } from "drizzle-orm";
import {
  createAdminSession,
  destroyAdminSession,
  getCurrentAdmin,
  hashPassword,
  requireAdmin,
  verifyPassword,
} from "@/lib/auth";
import { ensureStoreInitialized } from "@/lib/bootstrap";

export async function GET() {
  try {
    await ensureStoreInitialized();
    const [{ value: adminCount }] = await db
      .select({ value: count() })
      .from(adminUsers);

    const admin = await getCurrentAdmin();
    let staffList: {
      id: number;
      name: string;
      username: string;
      mobile: string | null;
      email: string | null;
      role: string;
      isActive: boolean;
      lastLoginAt: Date | null;
      createdAt: Date;
    }[] = [];

    if (admin && admin.role === "owner") {
      staffList = await db
        .select({
          id: adminUsers.id,
          name: adminUsers.name,
          username: adminUsers.username,
          mobile: adminUsers.mobile,
          email: adminUsers.email,
          role: adminUsers.role,
          isActive: adminUsers.isActive,
          lastLoginAt: adminUsers.lastLoginAt,
          createdAt: adminUsers.createdAt,
        })
        .from(adminUsers)
        .orderBy(desc(adminUsers.id));
    }

    return NextResponse.json({
      needsInitialSetup: adminCount === 0,
      admin,
      staffList,
    });
  } catch (err) {
    console.error("GET /api/admin/auth error:", err);
    return NextResponse.json({ error: "Failed to check admin auth." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureStoreInitialized();
    const body = await req.json();
    const action = String(body.action || "login");

    if (action === "setup") {
      const [{ value: adminCount }] = await db
        .select({ value: count() })
        .from(adminUsers);

      if (adminCount > 0) {
        return NextResponse.json(
          { error: "Owner setup is already completed. Please sign in with your admin credentials." },
          { status: 403 }
        );
      }

      const name = String(body.name || "").trim();
      const username = String(body.username || "").trim().toLowerCase();
      const mobile = body.mobile ? String(body.mobile).trim() : null;
      const emailInput = body.email ? String(body.email).trim().toLowerCase() : null;
      const password = String(body.password || "");

      if (name.length < 2 || username.length < 3 || password.length < 6) {
        return NextResponse.json(
          {
            error:
              "Please enter owner name, admin email/username (min 3 chars), and strong password (min 6 chars).",
          },
          { status: 400 }
        );
      }

      const [owner] = await db
        .insert(adminUsers)
        .values({
          name,
          username,
          mobile,
          email: emailInput || (username.includes("@") ? username : null),
          passwordHash: hashPassword(password),
          role: "owner",
          soundNotifications: true,
          lastLoginAt: new Date(),
        })
        .returning();

      const sessionToken = await createAdminSession(owner.id);

      return NextResponse.json({
        ok: true,
        sessionToken,
        admin: {
          id: owner.id,
          name: owner.name,
          username: owner.username,
          mobile: owner.mobile,
          email: owner.email,
          role: owner.role,
          soundNotifications: owner.soundNotifications,
        },
      });
    }

    if (action === "login") {
      const username = String(body.username || "").trim().toLowerCase();
      const password = String(body.password || "");

      if (!username || !password) {
        return NextResponse.json(
          { error: "Please enter username/email and password." },
          { status: 400 }
        );
      }

      const [found] = await db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.username, username))
        .limit(1);

      if (!found || !found.isActive || !verifyPassword(password, found.passwordHash)) {
        return NextResponse.json(
          { error: "Invalid admin credentials or inactive account." },
          { status: 401 }
        );
      }

      await db
        .update(adminUsers)
        .set({ lastLoginAt: new Date() })
        .where(eq(adminUsers.id, found.id));

      const sessionToken = await createAdminSession(found.id);

      return NextResponse.json({
        ok: true,
        sessionToken,
        admin: {
          id: found.id,
          name: found.name,
          username: found.username,
          mobile: found.mobile,
          email: found.email,
          role: found.role,
          soundNotifications: found.soundNotifications,
        },
      });
    }

    if (action === "create_staff") {
      const auth = await requireAdmin(["owner"]);
      if (!auth.authorized) {
        return NextResponse.json({ error: auth.error }, { status: auth.status });
      }

      const name = String(body.name || "").trim();
      const username = String(body.username || "").trim().toLowerCase();
      const mobile = body.mobile ? String(body.mobile).trim() : null;
      const emailInput = body.email ? String(body.email).trim().toLowerCase() : null;
      const password = String(body.password || "");
      const role = ["manager", "staff"].includes(body.role) ? body.role : "staff";

      if (name.length < 2 || username.length < 3 || password.length < 6) {
        return NextResponse.json(
          { error: "Name, unique username, and password (min 6 chars) are required." },
          { status: 400 }
        );
      }

      const [created] = await db
        .insert(adminUsers)
        .values({
          name,
          username,
          mobile,
          email: emailInput || (username.includes("@") ? username : null),
          passwordHash: hashPassword(password),
          role,
        })
        .returning();

      return NextResponse.json({
        ok: true,
        staff: {
          id: created.id,
          name: created.name,
          username: created.username,
          role: created.role,
          isActive: created.isActive,
        },
      });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/admin/auth error:", err);
    return NextResponse.json({ error: "Admin authentication action failed." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(["owner", "manager", "staff"]);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    if (typeof body.soundNotifications === "boolean") {
      await db
        .update(adminUsers)
        .set({ soundNotifications: body.soundNotifications })
        .where(eq(adminUsers.id, auth.admin.id));
      return NextResponse.json({ ok: true, soundNotifications: body.soundNotifications });
    }

    if (body.action === "change_password") {
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      const [me] = await db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.id, auth.admin.id))
        .limit(1);

      if (!me || !verifyPassword(currentPassword, me.passwordHash)) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
      }

      await db
        .update(adminUsers)
        .set({ passwordHash: hashPassword(newPassword) })
        .where(eq(adminUsers.id, auth.admin.id));

      return NextResponse.json({ ok: true });
    }

    if (body.action === "set_email") {
      const emailInput = String(body.email || "").trim().toLowerCase();
      if (!emailInput || !emailInput.includes("@")) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        );
      }
      await db
        .update(adminUsers)
        .set({ email: emailInput })
        .where(eq(adminUsers.id, auth.admin.id));
      return NextResponse.json({ ok: true, email: emailInput });
    }

    if (body.action === "toggle_staff" && auth.admin.role === "owner") {
      const targetId = Number(body.staffId);
      if (targetId === auth.admin.id) {
        return NextResponse.json({ error: "Cannot deactivate your own owner account." }, { status: 400 });
      }
      await db
        .update(adminUsers)
        .set({ isActive: Boolean(body.isActive) })
        .where(eq(adminUsers.id, targetId));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported update." }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/admin/auth error:", err);
    return NextResponse.json({ error: "Failed to update admin settings." }, { status: 500 });
  }
}

export async function DELETE() {
  await destroyAdminSession();
  return NextResponse.json({ ok: true });
}
