import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migration болон CLI үйлдлүүд нь Neon-ы ШУУД холболтоор (pooler-гүй) явна.
// Апп өөрөө pooled холболт (DATABASE_URL) ашиглана — src/lib/prisma/client.ts
const cliDatabaseUrl = process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"];

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: cliDatabaseUrl,
  },
});
