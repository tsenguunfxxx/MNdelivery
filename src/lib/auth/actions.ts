"use server";

import { signOut } from "@/auth";

/** Системээс гарах. */
export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
