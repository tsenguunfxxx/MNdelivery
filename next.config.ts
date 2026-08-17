import type { NextConfig } from "next";

/**
 * Аюулгүй байдлын толгойнууд (бүх хариултад нэмэгдэнэ).
 *
 * ЖИЧ: Content-Security-Policy-г энд ХАТУУ тавихгүй — Next.js-ийн inline
 * script-үүд nonce шаарддаг тул буруу тохируулбал апп ажиллахаа болино.
 * Доорхи толгойнууд нь хамгийн түгээмэл халдлагуудаас (clickjacking,
 * MIME sniffing, referrer задрал) хамгаална.
 */
const securityHeaders = [
  // Хуудсыг өөр сайт iframe дотор оруулахыг хориглоно (clickjacking)
  { key: "X-Frame-Options", value: "DENY" },
  // Браузер Content-Type-ыг таамаглахгүй
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Гадаад сайт руу бүтэн URL явуулахгүй (захиалгын ID задрахаас сэргийлнэ)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Шаардлагагүй төхөөрөмжийн эрхийг бүрмөсөн хаана
  {
    key: "Permissions-Policy",
    value: "geolocation=(self), microphone=(), payment=()",
  },
  // HTTPS-ээр л хандах (production дээр л утга учиртай)
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  reactCompiler: true,

  // Сервер таних мэдээллийг нуух
  poweredByHeader: false,

  images: {
    // Cloudinary дээр байршуулсан зургийг next/image-ээр харуулна
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },

  experimental: {
    serverActions: {
      // Хүргэлтийн баталгаа зураг server action-оор дамжина.
      // Client талд 1600px хүртэл шахагддаг ч нөөцтэй хязгаар тавив.
      bodySizeLimit: "6mb",
    },
  },

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
