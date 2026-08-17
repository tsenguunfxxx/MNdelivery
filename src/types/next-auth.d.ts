import type { UserRole, UserStatus } from "@/generated/prisma/enums";
import type { DefaultSession } from "next-auth";

/**
 * Auth.js session-ыг манай role системд тохируулан өргөтгөнө.
 * shopId / driverId нь login үед DB-ээс уншиж JWT-д тавигдана.
 */
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      status: UserStatus;
      shopId: string | null;
      driverId: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    role: UserRole;
    status: UserStatus;
    shopId: string | null;
    driverId: string | null;
  }
}

// `next-auth/jwt` нь @auth/core/jwt-ийг дамжуулан экспортлодог тул
// augmentation-ыг эх модульд нь хийнэ.
declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: UserRole;
    status: UserStatus;
    shopId: string | null;
    driverId: string | null;
  }
}

export {};
