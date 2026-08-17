"use server";

import { revalidatePath } from "next/cache";
import { assertDriver } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma/client";
import { writeAuditLog } from "@/lib/services/audit";
import { ACTIVE_DELIVERY_STATUSES } from "@/lib/services/order-status";
import { type FormState, toActionError } from "@/lib/utils/form";
import { DRIVER_STATUS_LABEL } from "@/lib/utils/labels";
import { driverStatusSelfSchema } from "@/lib/validations/delivery";

/**
 * Жолооч өөрийн ажиллах төлвөө солино.
 *
 * INACTIVE-г ЭНД зөвшөөрөхгүй — түүнийг зөвхөн админ тавина.
 * Мөн дуусаагүй хүргэлттэй үедээ OFFLINE болох боломжгүй.
 */
export async function updateOwnStatusAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, driverId } = await assertDriver();

    const parsed = driverStatusSelfSchema.safeParse({
      status: formData.get("status"),
    });

    if (!parsed.success) {
      return { ok: false, error: "Төлөв буруу байна." };
    }

    if (parsed.data.status === "OFFLINE") {
      const activeCount = await prisma.delivery.count({
        where: { driverId, status: { in: ACTIVE_DELIVERY_STATUSES } },
      });

      if (activeCount > 0) {
        return {
          ok: false,
          error: "Дуусаагүй хүргэлттэй тул офлайн болох боломжгүй.",
        };
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.driver.update({
        where: { id: driverId },
        data: { status: parsed.data.status },
      });

      await writeAuditLog(
        {
          userId: session.user.id,
          action: "DRIVER_UPDATED",
          entityType: "Driver",
          entityId: driverId,
          metadata: { status: parsed.data.status, self: true },
        },
        tx,
      );
    });

    revalidatePath("/driver/profile");
    revalidatePath("/driver/dashboard");

    return {
      ok: true,
      message: `Төлөв "${DRIVER_STATUS_LABEL[parsed.data.status]}" боллоо.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}
