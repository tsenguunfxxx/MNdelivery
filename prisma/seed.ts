import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

/**
 * Анхны өгөгдөл.
 *
 * ЖИЧ: Энэ бол PRODUCTION-Д АЖИЛЛАХАД ШААРДЛАГАТАЙ суурь өгөгдөл (админ бүртгэл,
 * хүргэлтийн үнийн дүрэм) + хөгжүүлэлтэд туршихад хэрэгтэй жишээ дэлгүүр/жолооч.
 * `upsert` ашигласан тул дахин ажиллуулахад давхардал үүсэхгүй.
 */

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL / DIRECT_URL тохируулаагүй байна.");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const SALT_ROUNDS = 12;
const hash = (plain: string) => bcrypt.hash(plain, SALT_ROUNDS);

async function main() {
  console.log("Seed эхэлж байна...");

  // ── 1. Хүргэлтийн үнийн үндсэн дүрэм ────────────────────────
  const defaultPricing = await prisma.deliveryPricing.findFirst({
    where: { scope: "DEFAULT", name: "Улаанбаатар — үндсэн тариф" },
  });

  if (!defaultPricing) {
    await prisma.deliveryPricing.create({
      data: {
        name: "Улаанбаатар — үндсэн тариф",
        scope: "DEFAULT",
        baseFee: 5_000, // хэрэглэгчээс авах
        driverFee: 1_000, // жолоочид ногдох → компанид 4,000₮
        priority: 100,
        isActive: true,
      },
    });
    console.log("  ✓ Үндсэн хүргэлтийн тариф: 5,000₮ (жолооч 1,000₮)");
  }

  // ── 2. Админ ────────────────────────────────────────────────
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@delivery.mn")
    .toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: "ADMIN", status: "ACTIVE" },
    create: {
      name: "Системийн админ",
      email: adminEmail,
      phone: "99001122",
      passwordHash: await hash(adminPassword),
      role: "ADMIN",
    },
  });
  console.log(`  ✓ Админ: ${adminEmail}`);

  // ── 3. Жишээ дэлгүүр + хэрэглэгч + бүтээгдэхүүн ─────────────
  const shopSeeds = [
    {
      name: "Fashion Store",
      phone: "77001122",
      email: "shop@fashion.mn",
      address: "Сүхбаатар дүүрэг, 1-р хороо",
      user: { name: "Fashion Store админ", email: "fashion@delivery.mn" },
      products: [
        { name: "Nike Air Force 1", sku: "NIKE-AF1", price: 250_000, stock: 15 },
        { name: "T-shirt", sku: "TSHIRT-01", price: 50_000, stock: 40 },
        { name: "Adidas Hoodie", sku: "ADI-HOOD", price: 180_000, stock: 8 },
        { name: "Цүнх", sku: "BAG-01", price: 95_000, stock: 3 },
      ],
    },
    {
      name: "Tech Market",
      phone: "77003344",
      email: "shop@techmarket.mn",
      address: "Хан-Уул дүүрэг, 3-р хороо",
      user: { name: "Tech Market админ", email: "tech@delivery.mn" },
      products: [
        { name: "Утасны цэнэглэгч", sku: "CHRG-20W", price: 45_000, stock: 60 },
        { name: "Bluetooth чихэвч", sku: "BT-EAR", price: 120_000, stock: 12 },
        { name: "Power bank 10000mAh", sku: "PB-10K", price: 85_000, stock: 4 },
      ],
    },
  ];

  for (const seed of shopSeeds) {
    let shop = await prisma.shop.findFirst({ where: { name: seed.name } });

    if (!shop) {
      shop = await prisma.shop.create({
        data: {
          name: seed.name,
          phone: seed.phone,
          email: seed.email,
          address: seed.address,
          status: "ACTIVE",
        },
      });
    }

    await prisma.user.upsert({
      where: { email: seed.user.email },
      update: { shopId: shop.id, role: "SHOP", status: "ACTIVE" },
      create: {
        name: seed.user.name,
        email: seed.user.email,
        phone: seed.phone,
        passwordHash: await hash("Shop@12345"),
        role: "SHOP",
        shopId: shop.id,
      },
    });

    for (const product of seed.products) {
      await prisma.product.upsert({
        where: { shopId_sku: { shopId: shop.id, sku: product.sku } },
        update: {},
        create: { ...product, shopId: shop.id, status: "ACTIVE" },
      });
    }

    console.log(
      `  ✓ Дэлгүүр: ${seed.name} (${seed.user.email}) — ${seed.products.length} бараа`,
    );
  }

  // ── 4. Жишээ жолооч ─────────────────────────────────────────
  const driverSeeds = [
    {
      name: "Болд",
      email: "bold@delivery.mn",
      phone: "99112233",
      vehicleType: "MOTORCYCLE" as const,
      vehicleNumber: "1234 УБА",
    },
    {
      name: "Тэмүүлэн",
      email: "temuulen@delivery.mn",
      phone: "99223344",
      vehicleType: "CAR" as const,
      vehicleNumber: "5678 УБВ",
    },
  ];

  for (const seed of driverSeeds) {
    const user = await prisma.user.upsert({
      where: { email: seed.email },
      update: { role: "DRIVER", status: "ACTIVE" },
      create: {
        name: seed.name,
        email: seed.email,
        phone: seed.phone,
        passwordHash: await hash("Driver@12345"),
        role: "DRIVER",
      },
    });

    await prisma.driver.upsert({
      where: { userId: user.id },
      update: { name: seed.name, phone: seed.phone },
      create: {
        userId: user.id,
        name: seed.name,
        phone: seed.phone,
        vehicleType: seed.vehicleType,
        vehicleNumber: seed.vehicleNumber,
        status: "AVAILABLE",
      },
    });

    console.log(`  ✓ Жолооч: ${seed.name} (${seed.email})`);
  }

  console.log("\nSeed амжилттай дууслаа.");
  console.log("─────────────────────────────────────────");
  console.log(`ADMIN   ${adminEmail} / ${adminPassword}`);
  console.log("SHOP    fashion@delivery.mn / Shop@12345");
  console.log("SHOP    tech@delivery.mn / Shop@12345");
  console.log("DRIVER  bold@delivery.mn / Driver@12345");
  console.log("DRIVER  temuulen@delivery.mn / Driver@12345");
  console.log("─────────────────────────────────────────");
}

main()
  .catch((error) => {
    console.error("Seed амжилтгүй боллоо:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
