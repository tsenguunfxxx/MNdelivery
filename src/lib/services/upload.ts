import "server-only";

/*
 * ЖИЧ: `cloudinary` пакет нь import хийгдэх мөчдөө CLOUDINARY_URL-ыг уншиж,
 * формат буруу бол алдаа шиддэг. Тиймээс SDK-г зөвхөн ЗУРАГ БАЙРШУУЛАХ
 * мөчид dynamic import-оор дуудна — ингэснээр буруу тохиргоо нь хуудас
 * ачаалахад саад болохгүй, зөвхөн байршуулах үйлдэл л алдаа өгнө.
 */

/**
 * Зураг хадгалалт — Cloudinary.
 *
 * Нууц түлхүүр (API secret) ЗӨВХӨН сервер талд байна. Зургийг client-ээс
 * шууд Cloudinary руу илгээхгүй — server action дундуур дамжуулснаар
 * эрх, хэмжээ, төрлийн шалгалт бүгд сервер талд хийгдэнэ.
 *
 * Тохиргоог 2 хэлбэрээр өгч болно:
 *   1. CLOUDINARY_URL="cloudinary://<api_key>:<api_secret>@<cloud_name>"
 *   2. CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET
 */

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

type CloudinaryCredentials = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
};

/** .env-ээс тохиргоог уншиж, буруу бол ойлгомжтой алдаа өгнө. */
function readCredentials(): CloudinaryCredentials {
  const url = process.env.CLOUDINARY_URL?.trim();

  if (url) {
    const match = url.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);

    if (match) {
      return { apiKey: match[1], apiSecret: match[2], cloudName: match[3] };
    }
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (cloudName && apiKey && apiSecret) {
    return { cloudName, apiKey, apiSecret };
  }

  throw new Error(
    "Зураг хадгалах тохиргоо дутуу байна. .env файлд CLOUDINARY_URL-ийг " +
      '"cloudinary://<api_key>:<api_secret>@<cloud_name>" хэлбэрээр оруулна уу.',
  );
}

/** Тохиргоо бэлэн эсэх (UI-д товч идэвхжүүлэхэд ашиглана). */
export function isImageUploadConfigured(): boolean {
  try {
    readCredentials();
    return true;
  } catch {
    return false;
  }
}

/** SDK-г ачаалж, тохиргоог онооно. */
async function loadCloudinary() {
  const credentials = readCredentials();

  // CLOUDINARY_URL буруу байхад SDK import дээрээ уначихаас сэргийлж,
  // тохиргоог гараар өгөх боломжтой болгоно
  const previousUrl = process.env.CLOUDINARY_URL;
  delete process.env.CLOUDINARY_URL;

  try {
    const { v2: cloudinary } = await import("cloudinary");

    cloudinary.config({
      cloud_name: credentials.cloudName,
      api_key: credentials.apiKey,
      api_secret: credentials.apiSecret,
      secure: true,
    });

    return cloudinary;
  } finally {
    if (previousUrl !== undefined) process.env.CLOUDINARY_URL = previousUrl;
  }
}

/**
 * Cloudinary-гийн алдааг Монгол, ойлгомжтой мессеж болгоно.
 *
 * 401/403 нь бараг үргэлж түлхүүрийн эрх дутуугаас болдог тул админд
 * юу хийхийг нь шууд хэлнэ — эс бөгөөс "403" гэдэг нь юу ч хэлэхгүй.
 */
function describeUploadError(error: unknown): string {
  const httpCode =
    typeof error === "object" && error !== null && "http_code" in error
      ? Number((error as { http_code?: unknown }).http_code)
      : undefined;

  if (httpCode === 401 || httpCode === 403) {
    return (
      "Зураг хадгалах үйлчилгээ хандалтыг зөвшөөрсөнгүй. Cloudinary API " +
      "түлхүүрт зураг байршуулах (create) эрх өгөгдсөн эсэхийг админ шалгана уу."
    );
  }

  if (httpCode === 420 || httpCode === 429) {
    return "Зураг байршуулах хязгаарт хүрсэн байна. Хэсэг хүлээгээд дахин оролдоно уу.";
  }

  if (httpCode && httpCode >= 500) {
    return "Зураг хадгалах үйлчилгээ түр ажиллахгүй байна. Дараа дахин оролдоно уу.";
  }

  return "Зураг байршуулахад алдаа гарлаа. Дахин оролдоно уу.";
}

export type UploadedImage = {
  url: string;
  publicId: string;
  width: number;
  height: number;
  bytes: number;
};

/**
 * Зургийг Cloudinary руу байршуулна.
 *
 * `folder` — Cloudinary доторх хавтас (delivery-proof, product, shop-logo).
 * Байршуулахын өмнө хэмжээг 1600px хүртэл багасгаж, чанарыг автоматаар
 * тохируулснаар хадгалах орон зай болон дата хэмнэнэ.
 */
export async function uploadImage(
  file: File,
  folder: string,
): Promise<UploadedImage> {
  if (file.size === 0) {
    throw new Error("Зураг хоосон байна.");
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Зургийн хэмжээ 5MB-аас хэтэрсэн байна.");
  }

  if (
    !ALLOWED_IMAGE_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_TYPES)[number],
    )
  ) {
    throw new Error("Зөвхөн JPG, PNG, WEBP зураг оруулах боломжтой.");
  }

  const cloudinary = await loadCloudinary();

  const buffer = Buffer.from(await file.arrayBuffer());

  const result = await new Promise<{
    secure_url: string;
    public_id: string;
    width: number;
    height: number;
    bytes: number;
  }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `delivery-system/${folder}`,
        resource_type: "image",
        transformation: [
          { width: 1600, height: 1600, crop: "limit" },
          { quality: "auto:good", fetch_format: "auto" },
        ],
      },
      (error, uploaded) => {
        if (error || !uploaded) {
          // Cloudinary-гийн англи мессежийг хэрэглэгчид шууд харуулахгүй.
          // Бодит шалтгааныг серверийн log-д үлдээнэ.
          console.error("[upload] Cloudinary алдаа:", error);
          reject(new Error(describeUploadError(error)));
          return;
        }

        resolve({
          secure_url: uploaded.secure_url,
          public_id: uploaded.public_id,
          width: uploaded.width,
          height: uploaded.height,
          bytes: uploaded.bytes,
        });
      },
    );

    stream.end(buffer);
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    bytes: result.bytes,
  };
}
