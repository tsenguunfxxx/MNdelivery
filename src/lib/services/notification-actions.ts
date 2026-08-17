"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth/guards";
import { markAllNotificationsRead } from "@/lib/services/notification";
import { type FormState, toActionError } from "@/lib/utils/form";

/** Нэвтэрсэн хэрэглэгчийн бүх мэдэгдлийг уншсан болгох. */
export async function markNotificationsReadAction(): Promise<FormState> {
  try {
    const session = await requireAuth();

    await markAllNotificationsRead(session.user.id);

    // Хонх нь layout дотор тул бүх хуудсыг сэргээнэ
    revalidatePath("/", "layout");

    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}
