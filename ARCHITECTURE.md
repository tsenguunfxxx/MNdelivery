# Delivery Management System — Архитектур & Database Design

> Монголд үйл ажиллагаа явуулдаг хүргэлтийн компанид зориулсан, олон Online Shop-той
> хамтарч ажилладаг бүрэн ажиллагаатай систем.
> Бүх UI текст **монгол хэл дээр**, код (model, function, variable) **англиар**.

---

## 1. СИСТЕМИЙН ЕРӨНХИЙ АРХИТЕКТУР

### 1.1 Ерөнхий давхаргууд

```
┌──────────────────────────────────────────────────────────────┐
│  CLIENT (Browser / Mobile browser)                           │
│  Admin: Desktop-first │ Shop: Desktop+Tablet │ Driver: Mobile│
└───────────────┬──────────────────────────────────────────────┘
                │ HTTPS
┌───────────────▼──────────────────────────────────────────────┐
│  NEXT.JS 16 (App Router) — Vercel                            │
│                                                              │
│  ① proxy.ts (Next 16-д middleware → proxy болсон)           │
│     └─ Optimistic session шалгалт, role-based redirect       │
│                                                              │
│  ② React Server Components (page.tsx)                        │
│     └─ Өгөгдлийг ШУУД server дээр уншина (fetch layer байхгүй)│
│                                                              │
│  ③ Server Actions ("use server")                             │
│     └─ Бүх бичих үйлдэл (create/update). Зөвхөн энд mutation │
│                                                              │
│  ④ Route Handlers (/api/...)                                 │
│     └─ Зөвхөн webhook, upload callback, гадаад интеграц      │
└───────────────┬──────────────────────────────────────────────┘
                │
┌───────────────▼──────────────────────────────────────────────┐
│  SERVER-SIDE CORE (src/lib) — БҮХ БИЗНЕС ЛОГИК ЭНД           │
│                                                              │
│  auth/      → Auth.js v5 session, RBAC guard                 │
│  validations/→ Zod schema (input бүрийг шалгана)             │
│  services/  → order, stock, delivery, payment, pricing,      │
│               notification, audit  (Prisma transaction)      │
│  prisma/    → PrismaClient singleton (pg driver adapter)     │
└───────────────┬──────────────────────────────────────────────┘
                │ TCP (pooled)
┌───────────────▼──────────────────────────────────────────────┐
│  NEON POSTGRESQL  (Prisma 7 + @prisma/adapter-pg)            │
└──────────────────────────────────────────────────────────────┘

Гадаад үйлчилгээ (одоо/ирээдүй):
  Cloudinary/UploadThing (зураг) │ QPay │ SMS gateway │ Google Maps
```

### 1.2 Гол архитектур зарчим

| Зарчим | Тайлбар |
|---|---|
| **Server-first** | Өгөгдөл унших нь RSC дотор шууд Prisma. Client component зөвхөн интерактив хэсэгт. |
| **Mutation = Server Action** | Client-ээс шууд Prisma дуудахгүй. Бүх бичилт `"use server"` дотор. |
| **Guard бүр action-ы эхний мөрөнд** | `requireShop()`, `requireDriver()`, `requireAdmin()` — session + role + өмчлөл шалгана. |
| **Scoped query** | Shop query бүрт `where: { shopId }`, Driver query бүрт `where: { driverId }` **сервер талаас** нэмэгдэнэ. Client-ээс ирсэн `shopId`-д хэзээ ч итгэхгүй. |
| **Transaction** | Stock хасах, статус солих, төлбөр баталгаажуулах — бүгд атомик. |
| **Status machine** | Зөвшөөрөгдөөгүй transition-ыг код түвшинд хориглоно. |
| **Audit бүх чухал үйлдэлд** | Ижил transaction дотор AuditLog бичнэ. |
| **Мөнгө = Int (₮)** | Төгрөгт бутархай байхгүй тул `Int`. Float ашиглахгүй (алдаа хуримтлагдана). |

---

## 2. DATABASE ERD

```
                            ┌─────────────┐
                            │    User     │
                            │  role:      │
                            │  ADMIN/SHOP │
                            │  /DRIVER    │
                            └──┬───────┬──┘
                    shopId (FK)│       │userId (1—1)
                 ┌─────────────┘       └──────────────┐
                 │                                    │
          ┌──────▼──────┐                      ┌──────▼──────┐
          │    Shop     │                      │   Driver    │
          │ status      │                      │ status      │
          └──┬───┬───┬──┘                      └──────┬──────┘
             │   │   │                                │
    ┌────────┘   │   └──────────┐                     │
    │            │              │                     │
┌───▼─────┐ ┌────▼─────┐  ┌─────▼─────┐               │
│ Product │ │ Customer │  │   Order   │◄──────────────┼── shopId
│ stock   │ │ phone    │  │orderNumber│               │
│ price   │ └────┬─────┘  │ status    │               │
└───┬─────┘      │        │ subtotal  │               │
    │            │        │deliveryFee│               │
    │      ┌─────▼─────┐  │totalAmount│               │
    │      │  Address  │◄─┤ addressId │               │
    │      │ district  │  └──┬──┬──┬──┘               │
    │      │ khoroo    │     │  │  │                  │
    │      │ lat/lng?  │     │  │  │                  │
    │      └───────────┘     │  │  │                  │
    │                        │  │  └──────────┐       │
    │   ┌────────────────────┘  │             │       │
    │   │                       │             │       │
┌───▼───▼────┐          ┌───────▼──────┐  ┌───▼───────▼──┐
│ OrderItem  │          │   Payment    │  │   Delivery   │
│ quantity   │          │ method?      │  │ status       │
│ unitPrice  │          │ amount       │  │ assignedAt   │
│ pickedUp ☑ │          │ receivedAmt  │  │ acceptedAt   │
└────────────┘          │ status       │  │ pickedUpAt   │
                        └──────────────┘  │ deliveredAt  │
                                          │proofImageUrl?│
┌─────────────────┐  ┌──────────┐         │ driverEarning│
│ DeliveryPricing │  │ AuditLog │         │companyEarning│
│ scope/district  │  │ action   │         └──────────────┘
│ baseFee/driverFee│ │ metadata │
└─────────────────┘  └──────────┘         ┌──────────────┐
                                          │ Notification │
                                          │ userId, type │
                                          └──────────────┘

  САРЫН ТООЦОО (snapshot — тэмдэглэх мөчийн тоог хөлдөөнө)

┌──────────────────────┐              ┌──────────────────────┐
│  DriverSettlement    │              │   ShopSettlement     │
│ driverId ─► Driver   │              │ shopId ─► Shop       │
│ periodYear/Month     │              │ periodYear/Month     │
│ deliveryCount        │              │ orderCount           │
│ cashCollected        │              │ salesAmount          │
│ driverEarning        │              │ deliveryFees         │
│ amountDue            │              │ paidAmount           │
│ paidAmount           │              │ reference            │
│ settledAt/ById       │              │ settledAt/ById       │
│ @@unique(drv,yr,mo)  │              │ @@unique(shop,yr,mo) │
└──────────────────────┘              └──────────────────────┘
```

> `Order.paymentMethod` болон `Payment.method` нь **nullable** — захиалга
> үүсэх үед хэрэглэгч юугаар төлөхийг мэдэхгүй. Жолооч хүргээд төрлөө
> сонгоход л утга орно (§10).

### 2.1 Relationship хүснэгт

| Эх model | Харьцаа | Зорилтот model | Тайлбар |
|---|---|---|---|
| User | N — 1 | Shop | `User.shopId` (SHOP role). Нэг дэлгүүр олон ажилтантай байж болно |
| User | 1 — 1 | Driver | `Driver.userId` unique |
| Shop | 1 — N | Product, Customer, Order | Дэлгүүрийн бүх өгөгдөл |
| Customer | 1 — N | Address, Order | Нэг хэрэглэгч олон хаягтай |
| Order | 1 — N | OrderItem | Захиалгын мөрүүд |
| Order | 1 — 1 | Delivery | Хүргэлт |
| Order | 1 — 1 | Payment | Төлбөр |
| Order | N — 1 | Address | Хүргэх хаяг (snapshot биш, FK) |
| OrderItem | N — 1 | Product | + нэр/үнэ snapshot хадгална |
| Driver | 1 — N | Delivery | Жолоочийн хүргэлтүүд |
| Driver | 1 — N | DriverSettlement | Сарын тооцоо (сард нэг) |
| Shop | 1 — N | ShopSettlement | Сарын шилжүүлэг (сард нэг) |
| User | 1 — N | AuditLog, Notification | |
| User | 1 — N | DriverSettlement, ShopSettlement | `settledById` — хэн тэмдэглэсэн (`SetNull`) |

### 2.2 Snapshot зарчим

Бараа хожим үнээ өөрчилсөн ч **хуучин захиалгын дүн өөрчлөгдөх ёсгүй**. Тиймээс:

- `OrderItem.productName`, `OrderItem.unitPrice`, `OrderItem.subtotal` — үүсэх үеийн утгаар хөлдөнө.
- `Order.deliveryFee` — тухайн үеийн `DeliveryPricing`-оос авсан утга хөлдөнө.
- `Delivery.driverEarning`, `Delivery.companyEarning` — оноох үед хөлдөнө.
- `DriverSettlement` / `ShopSettlement` бүх тоо — тооцоо хаах үед хөлдөнө (§18).

---

## 3. МӨНГӨ, ТООЦООЛОЛ

```
Барааны дүн  subtotal    = Σ (unitPrice × quantity)
Хүргэлтийн   deliveryFee = DeliveryPricing-оос сонгогдоно (hardcode БАЙХГҮЙ)
Нийт         totalAmount = subtotal + deliveryFee

Компанийн орлого = deliveryFee − driverEarning
Жишээ: 5,000₮ − 1,000₮ = 4,000₮
```

`DeliveryPricing` нь **priority-тэй дүрмийн жагсаалт**. Захиалга үүсэхэд:

```
1. scope = SHOP     + shopId таарсан      (priority 300)
2. scope = DISTRICT + district таарсан    (priority 200)
3. scope = DEFAULT                        (priority 100)
   → priority хамгийн өндөр, isActive=true, огноо хүчинтэй нь сонгогдоно
```

Ирээдүйд `minDistanceKm/maxDistanceKm`, `minWeightGram/maxWeightGram` талбарууд аль
хэдийн schema-д байгаа тул **зайгаар / жингээр** үнэ тогтооход migration хэрэггүй.

---

## 4. AUTHENTICATION ARCHITECTURE

### 4.1 Технологи
- **Auth.js v5 (next-auth@5 beta)** — App Router native
- **Credentials provider** (имэйл + нууц үг), `bcryptjs` hash (cost 12)
- **JWT session strategy** — serverless-д DB round-trip багасгана
- Session хугацаа: 8 цаг (`maxAge`), 1 цаг тутам сэргэнэ

### 4.2 Session бүтэц

```ts
session.user = {
  id: string
  name: string
  email: string
  role: "ADMIN" | "SHOP" | "DRIVER"
  shopId: string | null      // SHOP үед л утгатай
  driverId: string | null    // DRIVER үед л утгатай
  status: "ACTIVE" | "INACTIVE"
}
```

`shopId` / `driverId` нь **login үед DB-ээс уншиж JWT-д тавигдана**. Client энэ утгыг
өөрчилж чадахгүй (JWT нь `AUTH_SECRET`-ээр гарын үсэг зурагдсан).
Гэвч сервер тал **дахин шалгана** — JWT хуучирсан байж болно (жишээ: shop идэвхгүй болсон).

### 4.3 Хамгаалалтын 4 давхарга

```
Давхарга 1 │ proxy.ts        │ Optimistic: cookie байгаа эсэх + role prefix
           │                  │ (хурдан redirect. Энэ нь ХАМГААЛАЛТ БИШ)
Давхарга 2 │ Layout guard     │ /admin, /shop, /driver layout бүр requireRole()
           │                  │ → server дээр session уншиж, буруу бол redirect
Давхарга 3 │ Action/Query     │ Server Action бүрийн 1-р мөр: requireShop() гм.
           │                  │ → эрхгүй бол Error("Та энэ захиалгад хандах эрхгүй...")
Давхарга 4 │ Prisma where     │ Query бүрт scope: { shopId } / { driverId }
           │                  │ → ID таамаглаж хандах боломжгүй
```

> Frontend дээрх `if (role === "ADMIN")` нь зөвхөн **UI нуух** зорилготой.
> Аюулгүй байдал бүхэлдээ server талд.

### 4.4 Route хамгаалалт

| Route | Эрх | Login дараах redirect |
|---|---|---|
| `/login` | Нээлттэй | role-оор нь |
| `/admin/**` | ADMIN | `/admin/dashboard` |
| `/shop/**` | SHOP (+ADMIN унших) | `/shop/dashboard` |
| `/driver/**` | DRIVER | `/driver/dashboard` |
| `/api/auth/**` | Нээлттэй | — |

---

## 5. ROLE SYSTEM (RBAC)

| Үйлдэл | ADMIN | SHOP | DRIVER |
|---|:---:|:---:|:---:|
| Дэлгүүр CRUD | ✅ | ❌ | ❌ |
| Жолооч CRUD | ✅ | ❌ | ❌ |
| Бүтээгдэхүүн CRUD | 👁 бүгд | ✅ өөрийн | ❌ |
| Захиалга үүсгэх | ✅ | ✅ өөрийн | ❌ |
| Захиалга харах | 👁 бүгд | 👁 өөрийн | 👁 оноогдсон |
| Жолоочид оноох | ✅ | ❌ | ❌ |
| Хүргэлтийн статус солих | ✅ | ❌ | ✅ өөрийн |
| OTP баталгаажуулах | ❌ | ❌ | ✅ |
| Төлбөр баталгаажуулах | ✅ | ❌ | ✅ өөрийн |
| Тайлан / орлого | ✅ | 👁 өөрийн | 👁 өөрийн тооцоо |
| DeliveryPricing | ✅ | ❌ | ❌ |

**Тусгаарлалтын баталгаа:** нэг Shop нөгөө Shop-ийн юуг ч харахгүй, нэг Driver
нөгөөгийн хүргэлтийг харахгүй — учир нь query бүр session-оос авсан ID-аар шүүгдэнэ.

---

## 6. SECURITY ARCHITECTURE

| Эрсдэл | Хамгаалалт |
|---|---|
| IDOR (өөрийн биш ID оруулах) | Query бүрт `shopId`/`driverId` scope + `updateMany` буцаасан `count === 0` бол алдаа |
| Stock race condition | `$transaction` + conditional `updateMany({ where: { stock: { gte: qty } } })` — атомик |
| Status урвуу/алгасах | `ALLOWED_TRANSITIONS` map — зөвшөөрөөгүй бол Error |
| OTP brute force | 4 оронтой код, bcrypt hash, 5 оролдлого, 60 мин хугацаа |
| Нууц үг | bcrypt cost 12. `passwordHash` хэзээ ч client руу гарахгүй (`select` -ээр хасна) |
| Secret задрах | `DATABASE_URL`, `AUTH_SECRET` зөвхөн server. `NEXT_PUBLIC_` угтвартай юманд нууц зүйл тавихгүй |
| Input | Server Action бүрт **Zod parse**. Client validation зөвхөн UX |
| Төлбөрийн залилан | `receivedAmount === order.totalAmount` шалгана |
| Мөрдөх боломж | AuditLog — хэн, юуг, хэзээ. `/admin/audit` хуудсаар харна |
| Нэвтрэх brute force | 15 минутад 8 оролдлого — имэйл болон IP хоёуланг тоолно (`src/lib/auth/rate-limit.ts`) |
| Дотоод алдаа задрах | `toActionError` нь Prisma/сүлжээний алдааны текстийг client руу гаргахгүй, зөвхөн серверийн log-д үлдээнэ |
| Open redirect | `callbackUrl` нь `/`-ээр эхлэх ёстой ба `//` (протокол харьцангуй гадаад хаяг) хориотой |
| Clickjacking / MIME sniffing | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS (`next.config.ts`) |
| Шүүлтүүрээр өгөгдөл задрах | URL-ийн `shop`/`driver`/`status` параметрийг зөвшөөрөгдсөн жагсаалттай тулгана. SHOP хэрэглэгчийн `shop` параметрийг БҮРЭН үл тоомсорлоно (`allowShopFilter: false`) |
| Zod-ийн англи мессеж задрах | Глобал Монгол error map (`src/lib/validations/locale.ts`) |

### 6.1 Аюулгүй байдлын шалгалтын дүн (Phase 8)

| Шалгасан зүйл | Үр дүн |
|---|---|
| Server action бүр эрхийн шалгалттай эсэх | 24/24 action-ы эхэнд `assertAdmin/assertShop/assertDriver`. Зөвхөн `loginAction` (нээлттэй) болон `logoutAction`/`markNotificationsReadAction` (`requireAuth`) өөр |
| Хуудас бүр хамгаалагдсан эсэх | Бүх `page.tsx` `requireX()` дуудна, эсвэл `requireX()`-тэй layout дотор байрлана |
| Frontend-д нууц утга байгаа эсэх | `NEXT_PUBLIC_` хувьсагч огт байхгүй. Client component дотор `process.env` зөвхөн `NODE_ENV` |
| Cross-tenant тусгаарлалт | Шалгасан: SHOP хэрэглэгч URL-д өөр дэлгүүрийн ID оруулахад өөрийн захиалга л буцав |
| Role-ийн хил | Шалгасан: SHOP хэрэглэгч `/admin/audit` руу орох оролдлого redirect-д баригдав |
| Нэвтрэх хязгаарлалт | Шалгасан: 9 дэх буруу оролдлого дээр монгол мессежээр хоригдов |
| Нууц үг солих | Шалгасан: буруу одоогийн нууц үг татгалзагдана, амжилттай солилт AuditLog-д бичигдэнэ |

> **Supabase RLS ашиглахгүй.** Бүх эрхийн шалгалт нь Auth.js session + Prisma
> query-level authorization дээр суурилна.

> **Rate limit-ийн хязгаарлалт:** одоогийн хэрэгжилт нь процессын санах ойд
> суурилсан тул НЭГ instance дээр л хүчинтэй. Олон instance ажиллуулах үед
> `src/lib/auth/rate-limit.ts`-ийн дотоод хэсгийг Redis/Upstash руу солино.

---

## 7. SHOP WORKFLOW

```
Login (/login)
   ↓
/shop/dashboard  — өнөөдрийн захиалга, үлдэгдэл багатай бараа
   ↓
/shop/products/new  — бараа бүртгэх (нэр, SKU, үнэ, үлдэгдэл, зураг)
   ↓
/shop/inventory  — үлдэгдэл нэмэх/тохируулах (өөрчлөлт бүр AuditLog-д)
   ↓
/shop/orders/new — ЗАХИАЛГА ҮҮСГЭХ
   ├─ Хэрэглэгч: нэр, утас   → утсаар нь Customer upsert
   ├─ Хаяг: дүүрэг, хороо, байр, тоот, нэмэлт
   ├─ Бараа сонгох (хайлт) + тоо ширхэг
   └─ Систем: subtotal + deliveryFee = totalAmount автоматаар
   ↓
[ХҮРГЭЛТЭД ИЛГЭЭХ] дарах
   ↓
TRANSACTION эхэлнэ:
   1. Бүх барааны stock ≥ quantity эсэхийг атомикаар шалгаж хасна
      └─ хүрэхгүй бол бүхэлд нь буцаана: "Барааны үлдэгдэл хүрэлцэхгүй байна."
   2. Customer upsert (shopId + phone unique)
   3. Address үүсгэх
   4. Order үүсгэх (status = PENDING)
   5. OrderItem-ууд үүсгэх (нэр/үнэ snapshot)
   6. Payment үүсгэх (status = PENDING)
   7. AuditLog + Notification (ADMIN-д "Шинэ захиалга")
TRANSACTION дуусна
```

---

## 8. ORDER WORKFLOW (STATUS MACHINE)

```
   PENDING ──assign──► ASSIGNED ──accept──► ACCEPTED ──pickup──► PICKED_UP
      │                    │                    │                    │
      │                    │                    │                 start
      │                    │                    │                    ▼
      │                    │                    │              ON_THE_WAY
      │                    │                    │                    │
      │                    │                    │             [ХҮРГЭСЭН]
      │                    │                    │            (зураг заавал биш)
      │                    │                    │                    ▼
      │                    │                    │               DELIVERED
      │                    │                    │                 │      │
      │                    │                    │          төлбөр │      │ амжилтгүй
      │                    │                    │                 ▼      ▼
      │                    │                    │      PAYMENT_CONFIRMED FAILED
      │                    │                    │                 │        │
      │                    │                    │                 ▼        ▼
      │                    │                    │            COMPLETED  RETURNED
      └────────────────────┴────────────────────┴──► CANCELLED (COMPLETED-с өмнө)
```

**Зөвшөөрөгдсөн шилжилт (`ALLOWED_TRANSITIONS`):**

| Одоогийн | Дараагийн зөвшөөрөгдөх |
|---|---|
| PENDING | ASSIGNED, CANCELLED |
| ASSIGNED | ACCEPTED, PENDING (буцаан оноох), CANCELLED |
| ACCEPTED | PICKED_UP, CANCELLED |
| PICKED_UP | ON_THE_WAY, CANCELLED |
| ON_THE_WAY | DELIVERED, FAILED |
| DELIVERED | PAYMENT_CONFIRMED, FAILED |
| PAYMENT_CONFIRMED | COMPLETED |
| COMPLETED / CANCELLED / RETURNED | — (эцсийн) |
| FAILED | RETURNED, ON_THE_WAY (дахин оролдох) |

**CANCELLED / RETURNED үед stock буцаагдана** (transaction дотор `increment`).

**Монгол нэршил:**
`Хүлээгдэж байна · Жолоочид оноосон · Хүлээн авсан · Бараа хүлээн авсан ·
Хүргэлтэнд гарсан · Хүргэгдсэн · Төлбөр баталгаажсан · Дууссан · Цуцлагдсан ·
Амжилтгүй · Буцаагдсан`

---

## 9. DRIVER WORKFLOW

```
/driver/dashboard (mobile-first, том товч)
   │
   ├─ Өнөөдрийн хүргэлт: 8    Дууссан: 5    Орлого: 8,000₮
   │
   └─ Хүргэлтийн карт #10245
         ↓
   [ЗАХИАЛГА ХҮЛЭЭН АВАХ]     ASSIGNED → ACCEPTED   (acceptedAt)
         ↓
   [БАРАА ХҮЛЭЭН АВАХ]        бараа бүрийг ☑ тэмдэглэнэ
         └─ бүгд ☑ болсны дараа ACCEPTED → PICKED_UP (pickedUpAt)
         ↓
   [ХҮРГЭЛТ ЭХЛҮҮЛЭХ]         PICKED_UP → ON_THE_WAY
         ↓
   [ГАЗРЫН ЗУРАГ НЭЭХ]  (Google Maps deep link)   [ЗАЛГАХ]  (tel:)
         ↓
   [ЗУРАГ АВАХ]               хүргэлтийн баталгаа → Cloudinary (ЗААВАЛ БИШ)
         ↓
   [ХҮРГЭСЭН]                 ON_THE_WAY → DELIVERED (deliveredAt)
         └─ зураггүй ч дуусгана; audit-д `hasProofImage` тэмдэглэгдэнэ
         ↓
   [ТӨЛБӨРИЙН ТӨРӨЛ СОНГОХ]   Бэлэн │ QPay │ Банк │ Урьдчилсан
         └─ CASH бол receivedAmount === totalAmount шалгана
         ↓
   [ТӨЛБӨР БАТАЛГААЖУУЛАХ]    DELIVERED → PAYMENT_CONFIRMED
         ↓
   Автоматаар COMPLETED (completedAt) + жолоочийн тооцоо шинэчлэгдэнэ
```

---

## 10. PAYMENT WORKFLOW

```
paymentMethod:  NULL → CASH │ QPAY │ BANK_TRANSFER │ PREPAID
paymentStatus:  PENDING │ PAID │ FAILED │ REFUNDED

ЗАХИАЛГА ҮҮСЭХЭД: paymentMethod = NULL
   Дэлгүүр хэрэглэгч юугаар төлөхийг МЭДЭХГҮЙ тул сонгохгүй.
   UI дээр "Тодорхойгүй · Жолооч хүргэх үедээ сонгоно" гэж харагдана.

ЖОЛООЧ ХҮРГЭЭД: төрлөө сонгоно
   CASH     → receivedAmount оруулна
                └─ ≠ totalAmount бол "Төлбөрийн дүн буруу байна."
   QPAY     → гүйлгээний утга (reference)
   BANK     → гүйлгээний утга (reference)
   PREPAID  → мөнгө авахгүй, зөвхөн дуусгана

Баталгаажсан үед (нэг transaction дотор):
  Order.paymentMethod = сонгосон төрөл   ← ЭНД тодорхойлогдоно
  Payment.method      = сонгосон төрөл
  Payment.status = PAID, confirmedAt, confirmedById
  Order.paymentStatus = PAID
  Order.status = PAYMENT_CONFIRMED → COMPLETED
  Delivery.completedAt
  AuditLog("PAYMENT_CONFIRMED") + Notification (Shop, Admin)
```

> Админ мөн `/admin/orders/[id]`-ээс гараар баталгаажуулж болно (банкны
> шилжүүлэг гэх мэт) — тэнд ч төрлөө сонгоно.

**Орлогын тооцоо (Admin):**

```sql
Нийт хүргэлтийн орлого = Σ Order.deliveryFee            (COMPLETED)
Жолоочийн тооцоо       = Σ Delivery.driverEarning
Компанийн орлого       = Σ Delivery.companyEarning
Бэлэн / QPay / Банк    = Σ Payment.amount  GROUP BY method
```

---

## 11. FOLDER STRUCTURE

> **Гол дүрэм:** тухайн хуудасны UI-г `page.tsx` дотор нэгтгэж, цэгцтэй бичнэ.
> Зөвхөн **олон хуудсанд дахин ашиглагдах** зүйлийг `src/components`-д гаргана.

```
my-app/
├─ prisma/
│  ├─ schema.prisma          # бүх model
│  ├─ seed.ts                # анхны өгөгдөл
│  └─ migrations/
├─ prisma.config.ts          # Prisma 7 config (DATABASE_URL)
│
├─ src/
│  ├─ proxy.ts               # Next 16: middleware → proxy
│  ├─ auth.ts                # Auth.js гол тохиргоо (Prisma ашиглана)
│  ├─ auth.config.ts         # proxy-д тохирох хөнгөн тохиргоо
│  │
│  ├─ app/
│  │  ├─ layout.tsx
│  │  ├─ page.tsx            # role-оор нь redirect
│  │  ├─ globals.css
│  │  ├─ login/page.tsx
│  │  ├─ api/auth/[...nextauth]/route.ts
│  │  │
│  │  ├─ admin/
│  │  │  ├─ layout.tsx       # requireAdmin() + sidebar
│  │  │  ├─ dashboard/page.tsx
│  │  │  ├─ shops/           ├ page.tsx  ├ actions.ts
│  │  │  ├─ drivers/         ├ page.tsx  ├ actions.ts
│  │  │  ├─ orders/          ├ page.tsx  ├ [id]/page.tsx
│  │  │  ├─ products/page.tsx
│  │  │  ├─ payments/page.tsx
│  │  │  ├─ reports/page.tsx
│  │  │  └─ settings/page.tsx    # DeliveryPricing
│  │  │
│  │  ├─ shop/
│  │  │  ├─ layout.tsx       # requireShop()
│  │  │  ├─ dashboard/page.tsx
│  │  │  ├─ products/        ├ page.tsx ├ new/page.tsx ├ actions.ts
│  │  │  ├─ inventory/page.tsx
│  │  │  ├─ orders/          ├ page.tsx ├ new/page.tsx ├ [id]/page.tsx
│  │  │  └─ customers/page.tsx
│  │  │
│  │  └─ driver/
│  │     ├─ layout.tsx       # requireDriver() + доод navbar
│  │     ├─ dashboard/page.tsx
│  │     ├─ deliveries/      ├ page.tsx ├ [id]/page.tsx ├ actions.ts
│  │     └─ profile/page.tsx
│  │
│  ├─ components/
│  │  ├─ ui/                 # shadcn/ui (button, input, card, ...)
│  │  ├─ dashboard/          # StatCard, Sidebar, TopBar
│  │  ├─ orders/             # OrderStatusBadge
│  │  ├─ products/
│  │  ├─ delivery/
│  │  └─ payments/
│  │
│  ├─ lib/
│  │  ├─ auth/               # guards.ts (requireAdmin/Shop/Driver), password.ts
│  │  ├─ prisma/             # client.ts (singleton + pg adapter)
│  │  ├─ services/           # order, stock, delivery, payment, pricing,
│  │  │                      # notification, audit, otp
│  │  ├─ validations/        # zod schema-ууд
│  │  └─ utils/              # format.ts (₮, огноо), labels.ts (монгол нэр), cn.ts
│  │
│  ├─ types/                 # next-auth.d.ts (session өргөтгөл), domain.ts
│  └─ hooks/
└─ .env
```

---

## 12. ENVIRONMENT VARIABLES

| Хувьсагч | Заавал | Тайлбар |
|---|:---:|---|
| `DATABASE_URL` | ✅ | Neon pooled холболт (`-pooler`, `?sslmode=require`) — app ажиллуулахад |
| `DIRECT_URL` | ✅ | Neon шууд холболт (pooler-гүй) — `prisma migrate` -д |
| `AUTH_SECRET` | ✅ | `npx auth secret` эсвэл `openssl rand -base64 32` |
| `AUTH_URL` | prod | `https://your-app.vercel.app` |
| `AUTH_TRUST_HOST` | prod | `true` (Vercel) |
| `NEXT_PUBLIC_APP_NAME` | ❌ | UI-д харагдах нэр |
| `CLOUDINARY_*` / `UPLOADTHING_TOKEN` | Phase 7 | Зураг хадгалалт |
| `QPAY_*`, `SMS_*`, `GOOGLE_MAPS_API_KEY` | Ирээдүй | Интеграц |

> `.env` нь `.gitignore`-д байна. Нууц утга client bundle-д хэзээ ч орохгүй
> (`NEXT_PUBLIC_` угтваргүй бол Next.js өөрөө хориглоно).

---

## 13. DEVELOPMENT PHASES

| Phase | Агуулга | Төлөв |
|---|---|---|
| **1** | Next.js + Neon + Prisma schema + migration + seed + Auth.js + role + proxy | ✅ |
| **2** | Admin dashboard, Shop CRUD, Driver CRUD | ✅ |
| **3** | Product CRUD, inventory, stock түүх | ✅ |
| **4** | Customer, Address, Order үүсгэх, OrderItem, DeliveryPricing | ✅ |
| **5** | Driver dashboard, assign → accept → pickup → on the way → delivered | ✅ |
| **6** | Payment, орлого, жолоочийн тооцоо | ✅ |
| **7** | Хүргэлт баталгаажуулалт, Notification, Google Maps | ✅ (delivery proof зураг — Cloudinary түлхүүрт `create` эрх хүлээгдэж буй) |
| **8** | Дэвшилтэт шүүлтүүр, audit log хуудас, дэлгүүрийн тохиргоо, loading/error/404, security review, гүйцэтгэл | ✅ |
| **9** | Дэлгүүрийн өөрөө бүртгүүлэх + админы баталгаажуулалт, хэрэглэгчийн удирдлага, өөрийн профайл + аватар, дэлгүүрийн тайлан, барааны зураг | ✅ |
| **10** | Сарын тооцоо (жолооч + дэлгүүр), төлбөрийн төрлийг жолооч сонгох, OTP-г зургаар солих, борлуулалтын CSV тайлан | ✅ |
| **11** | Улс даяарх хүргэлт (21 аймаг, 330 сум), MNDelivery брэнд | ✅ |

---

## 15. ДЭЛГҮҮРИЙН БҮРТГҮҮЛЭХ УРСГАЛ (PHASE 9)

```
/register (нээлттэй)
    ↓  registerShop()
Shop.status = PENDING          ← client-ээс ирсэн ямар ч утга үүнийг дарж чадахгүй
User.status = INACTIVE         ← нэвтрэх боломжгүй
    ↓  notifyAdmins()
Админ /admin/shops → "Хүлээгдэж буй" таб
    ├─ Зөвшөөрөх  → Shop.status = ACTIVE,  User.status = ACTIVE   → нэвтэрнэ
    └─ Татгалзах  → Shop.status = REJECTED, rejectReason хадгална → нэвтрэхгүй
```

**Нэвтрэх үеийн мессеж:** нууц үг нь ЗӨВ атлаа бүртгэл хүлээгдэж буй / татгалзсан /
идэвхгүй бол шалтгааныг тодорхой хэлнэ (`describeLoginBlock`). Нууц үг буруу бол
үргэлж ерөнхий "Имэйл эсвэл нууц үг буруу" — ингэснээр имэйл бүртгэлтэй эсэхийг
гаднаас таамаглах боломж нэмэгдэхгүй.

## 16. НУУЦ ҮГИЙН БОДЛОГО

> **Нууц үгийг ХЭН Ч харах боломжгүй** — админ ч, систем ч. `bcrypt` (cost 12) нь
> эргэлт буцалтгүй hash үүсгэдэг тул анхны утгыг сэргээх математик арга байхгүй.

| Хэрэгцээ | Шийдэл |
|---|---|
| Хэрэглэгч нууц үгээ мартсан | Админ `/admin/users` → «Нууц үг шинэчлэх» → шинэ нууц үг тавьж, НЭГ УДАА хараад хуулж дамжуулна |
| Хэрэглэгч өөрөө солих | Профайл / Тохиргоо → «Нууц үг солих» (одоогийн нууц үгээ заавал баталгаажуулна) |
| Мөрдөх боломж | Хоёр тохиолдол хоёулаа AuditLog-д бичигдэнэ. Нууц үгийн утгыг audit-д БИЧИХГҮЙ |

## 17. УСТГАХ БОДЛОГО

Санхүү, аудитын мөрдөх чадварыг хамгаалахын тулд **түүхтэй бичлэгийг устгахгүй**.
Энэ нь DB түвшинд ч (`onDelete: Restrict`) хүчинтэй.

| Устгах гэж буй зүйл | Нөхцөл | Эс бөгөөс |
|---|---|---|
| Жолооч | Хүргэлтийн түүхгүй байх | «Идэвхгүй болгох» санал болгоно |
| Дэлгүүр | Захиалгын түүхгүй байх | «Идэвхгүй болгох» санал болгоно |
| Админ | Энэ хуудаснаас устгахгүй | Систем эзэнгүй үлдэх эрсдэлтэй |

---

## 18. САРЫН ТООЦОО (PHASE 10)

Мөнгө бүхэлдээ **хэрэглэгч → жолооч → компани → дэлгүүр** гэсэн замаар явна.
Тиймээс сар бүр ХОЁР талын тооцоо хийгдэнэ.

### 18.1 Жолоочийн тооцоо — `/admin/orders`

Жолооч болон тооцооны он/сарыг **хамт** сонгоход хүснэгтийн дээр самбар гарна.

```
Бэлнээр авсан   = Σ Order.totalAmount   (COMPLETED, paymentMethod = CASH)
Жолоочийн орлого = Σ Delivery.driverEarning  (COMPLETED, бүх төрлөөр)
──────────────────────────────────────────────────────────────────
Компанид тушаах = Бэлнээр авсан − Жолоочийн орлого
```

Хугацааны хил нь `Delivery.completedAt` (хүргэлт хэзээ дууссан бэ).
Үр дүн **сөрөг** гарвал (QPay/шилжүүлэг давамгайлсан сар) UI нь
«Жолоочид өгөх» болж эргэнэ — компани жолоочид өртэй гэсэн үг.

### 18.2 Дэлгүүрийн борлуулалт — `/admin/shops/sales`

```
Дэлгүүрт өгөх  = Σ Order.subtotal      (COMPLETED)
Компанид үлдэх = Σ Order.deliveryFee   (COMPLETED)
```

Хугацааны хил нь `Order.createdAt`. Хуудсанд сар бүрийн задаргаа,
**CSV татах** (`/admin/shops/sales/export?month=YYYY-MM`) болон
шилжүүлгийн түүх байна.

### 18.3 Snapshot зарчим

`DriverSettlement` / `ShopSettlement` нь тэмдэглэх мөчийн тоог **хөлдөөж**
хадгална (`deliveryCount`, `cashCollected`, `salesAmount`, `amountDue`,
`paidAmount`, `settledAt`, `settledById`). Хожим захиалга цуцлагдсан ч
өнгөрсөн сарын баримт өөрчлөгдөхгүй.

| Дүрэм | Хэрэгжилт |
|---|---|
| Нэг сард нэг тооцоо | `@@unique([driverId/shopId, periodYear, periodMonth])` |
| Тоог client-ээс авахгүй | Сервер `settleDriver`/`settleShop` дотор DB-ээс дахин бодно. Client-ээс зөвхөн `paidAmount`, тэмдэглэл ирнэ |
| Ирээдүйн сар | `Ирээдүйн сарын тооцоо хийх боломжгүй.` |
| Хоосон сар | `…-д дууссан хүргэлт байхгүй тул тооцоо хийх шаардлагагүй.` |
| Буруу тэмдэглэсэн | «Тэмдэглэгээ буцаах» → бичлэг устаж, audit-д үлдэнэ |
| Мөрдөх боломж | `DRIVER_SETTLED`, `SHOP_SETTLED` болон тэдгээрийн `_REVERTED` audit үйлдлүүд |

Дэлгүүр өөрөө `/shop/reports` → «Хүлээн авсан шилжүүлэг» хэсгээс
шилжүүлгээ он сар өдрөөр нь харна.

---

## 19. ХҮРГЭХ БҮС (PHASE 11)

Хүргэлт **339 нэгжид** хийгдэнэ: Улаанбаатарын 9 дүүрэг + 21 аймгийн 330 сум.
Жагсаалт нь `src/lib/utils/locations.ts` дотор НЭГ эх сурвалжаас гарна.

```
LOCATION_GROUPS  →  UI-д бүлэглэсэн <optgroup> (22 бүлэг)
ALL_LOCATIONS    →  хавтгай жагсаалт (URL шүүлтүүрийн whitelist)
isKnownLocation()→  Set дээр суурилсан server-side шалгалт
```

### 19.1 Хадгалагдах утгын хэлбэр

| Төрөл | Утга | Шалтгаан |
|---|---|---|
| УБ-ын дүүрэг | `Баянгол дүүрэг` | ӨМНӨХ утга хэвээр — хуучин захиалга, үнийн дүрэм эвдрэхгүй |
| Аймгийн сум | `Ховд — Булган` | Сумын нэр аймаг хооронд ДАВХАРДДАГ (Булган нь 4 аймагт байна) |

`Address.district` нь `String` тул migration шаардлагагүй.

### 19.2 UI шийдэл

339 сонголтыг Radix Select-ээр гүйлгэх нь ашиглахад хүндрэлтэй тул
**жирийн `<select>` + `<optgroup>`** ашигласан:

- хөтөч дээр үсэг бичихэд шууд үсэрдэг (type-ahead),
- гар утсан дээр төрөлх сонгогч болж нээгддэг,
- JavaScript-гүйгээр ч GET form-оор шүүлтүүр ажиллана.

Бүлэг дотор аймгийн нэр давтагдахгүй тул зөвхөн сумын нэр харагдана
(«Ховд аймаг» бүлэг доторх «Булган»).

### 19.3 Шалгалт

| Давхарга | Хэрэгжилт |
|---|---|
| Захиалга үүсгэх | `orderCreateSchema.district.refine(isKnownLocation)` — дурын текст DB рүү орохгүй |
| URL шүүлтүүр | `readEnumParam(params, "district", ALL_LOCATIONS)` — танихгүй утгыг чимээгүй хаяна |
| Үнийн дүрэм | `scope = DISTRICT` дүрэм бүсийн утгаар тогтоогдоно |

### 19.4 Хүргэлтийн үнэ

`getDeliveryFeeMap(shopId)` нь ЗӨВХӨН тусгай дүрэмтэй бүсийг буцаана —
339 бүсийг бүгдийг client рүү илгээх нь дэмий. Дүрэмгүй бүсэд `fallback`
(дэлгүүрийн эсвэл нийтлэг үнэ) хэрэглэгдэнэ.

---

## 14. SCALABILITY

| Зорилт | Шийдэл |
|---|---|
| 100+ Shop, 500+ Driver, 1000+ захиалга/өдөр | |
| Index | `Order(shopId, status, createdAt)`, `Order(orderNumber)`, `Delivery(driverId, status)`, `Delivery(driverId, assignedAt)`, `Product(shopId, status)`, `Customer(shopId, phone)`, `DriverSettlement(periodYear, periodMonth)`, `ShopSettlement(periodYear, periodMonth)` composite index-ууд |
| N+1 | `include`/`select`-ээр нэг query-д татна. Loop дотор query хийхгүй |
| Pagination | Жагсаалт бүр `take`/`skip` (+ хожим cursor). Хязгааргүй `findMany` байхгүй |
| Connection | Neon **pooled** URL + Prisma pg adapter (serverless-д тохиромжтой) |
| Transaction | Богино, зөвхөн бичих үйлдэл дотор. Гадаад API дуудлага transaction дотор хийхгүй |
| Race condition | Conditional `updateMany` (stock), unique constraint (orderNumber) |
| Тайлан | `groupBy`/`aggregate` DB талд. Хожим materialized view/summary table нэмэх боломжтой |
