import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import type { PasswordChangeInput } from "@/lib/validations/auth";
import type { ProfileUpdateInput } from "@/lib/validations/user";

/**
 * Хэрэглэгч ӨӨРИЙН нууц үгээ солих.
 *
 * `userId` нь ЗӨВХӨН session-ээс ирнэ. Одоогийн нууц үгийг заавал шалгана —
 * ингэснээр хэн нэгэн эзэнгүй үлдсэн session-ээр нууц үгийг солиод
 * бүрмөсөн эзэмшиж авах боломжгүй болно.
 */
export async function changeOwnPassword(
  userId: string,
  input: PasswordChangeInput,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true, status: true },
  });

  if (!user || user.status !== "ACTIVE") {
    throw new Error("Бүртгэл олдсонгүй.");
  }

  const isValid = await verifyPassword(
    input.currentPassword,
    user.passwordHash,
  );

  if (!isValid) {
    throw new Error("Одоогийн нууц үг буруу байна.");
  }

  const passwordHash = await hashPassword(input.newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    // Нууц үг СОЛИГДСОН гэдгийг л тэмдэглэнэ — hash-ыг хэзээ ч бичихгүй
    await writeAuditLog(
      {
        userId: user.id,
        action: "PASSWORD_CHANGED",
        entityType: "User",
        entityId: user.id,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/**
 * Нэвтрэлт яагаад амжилтгүй болсныг тодруулна.
 *
 * АЮУЛГҮЙ БАЙДАЛ: тодорхой шалтгааныг ЗӨВХӨН нууц үг зөв байсан үед буцаана.
 * Ингэснээр гаднаас имэйл бүртгэлтэй эсэхийг таамаглах боломж нэмэгдэхгүй —
 * нууц үгийг мэдэхгүй хүн үргэлж ерөнхий мессеж л авна.
 *
 * `null` буцвал энгийн "имэйл/нууц үг буруу" тохиолдол.
 */
export async function describeLoginBlock(
  email: string,
  password: string,
): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: {
      passwordHash: true,
      status: true,
      role: true,
      shop: { select: { status: true, rejectReason: true } },
      driver: { select: { status: true } },
    },
  });

  if (!user) return null;

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) return null;

  if (user.role === "SHOP") {
    if (user.shop?.status === "PENDING") {
      return "Таны бүртгэл админы баталгаажуулалт хүлээж байна.";
    }
    if (user.shop?.status === "REJECTED") {
      return user.shop.rejectReason
        ? `Бүртгэл татгалзагдсан: ${user.shop.rejectReason}`
        : "Таны бүртгэлийг админ татгалзсан байна.";
    }
    if (user.shop?.status === "INACTIVE") {
      return "Таны дэлгүүр идэвхгүй болсон байна. Админд хандана уу.";
    }
  }

  if (user.role === "DRIVER" && user.driver?.status === "INACTIVE") {
    return "Таны жолоочийн бүртгэл идэвхгүй байна. Админд хандана уу.";
  }

  if (user.status !== "ACTIVE") {
    return "Таны бүртгэл идэвхгүй байна. Админд хандана уу.";
  }

  return null;
}

// ─────────────────────────────────────────────────────────────
// ӨӨРИЙН ПРОФАЙЛ
// ─────────────────────────────────────────────────────────────

/** Нэвтэрсэн хэрэглэгчийн профайл (бүх role-д нийтлэг). */
export async function getOwnProfile(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      imageUrl: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });
}

export type OwnProfile = NonNullable<Awaited<ReturnType<typeof getOwnProfile>>>;

/**
 * Хэрэглэгч ӨӨРИЙН нэр, утас, имэйлээ засах.
 *
 * `userId` нь ЗӨВХӨН session-ээс ирнэ. `role` болон `status`-ыг энд
 * өөрчлөхгүй — хэрэглэгч өөрийгөө админ болгох боломжгүй байх ёстой.
 */
export async function updateOwnProfile(
  userId: string,
  input: ProfileUpdateInput,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const current = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, driver: { select: { id: true } } },
    });

    if (!current) throw new Error("Бүртгэл олдсонгүй.");

    if (input.email !== current.email) {
      const taken = await tx.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      });
      if (taken) throw new Error("Энэ имэйл хаягаар бүртгэл үүссэн байна.");
    }

    await tx.user.update({
      where: { id: current.id },
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone || null,
      },
    });

    // Жолоочийн нэр/утас Driver дээр давхар байдаг тул ижилтгэнэ
    if (current.driver) {
      await tx.driver.update({
        where: { id: current.driver.id },
        data: {
          name: input.name,
          ...(input.phone ? { phone: input.phone } : {}),
        },
      });
    }

    await writeAuditLog(
      {
        userId: current.id,
        action: "USER_UPDATED",
        entityType: "User",
        entityId: current.id,
        metadata: { name: input.name, email: input.email, self: true },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/** Профайлын зургийг шинэчлэх (Cloudinary-д байршуулсны дараа). */
export async function updateOwnAvatar(
  userId: string,
  imageUrl: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const result = await tx.user.updateMany({
      where: { id: userId },
      data: { imageUrl },
    });

    if (result.count === 0) throw new Error("Бүртгэл олдсонгүй.");

    await writeAuditLog(
      {
        userId,
        action: "USER_UPDATED",
        entityType: "User",
        entityId: userId,
        metadata: { imageUrl, self: true },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}
