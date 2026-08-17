import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { dashboardPathForRole } from "@/lib/auth/guards";

/** Үндсэн хуудас — хэрэглэгчийн role-оос хамаарч холбогдох самбар руу шилжүүлнэ. */
export default async function HomePage() {
  const session = await auth();

  if (!session?.user) redirect("/login");
  redirect(dashboardPathForRole(session.user.role));
}
