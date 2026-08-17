"use client";

/**
 * Хамгийн сүүлчийн хамгаалалт — root layout өөрөө уналаа гэсэн үг.
 * Энэ үед өөрийн <html>/<body>-г үүсгэх ёстой (layout ажиллахгүй).
 * Иймд Tailwind-ийн ангилал биш, шууд inline style ашиглав.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="mn">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
        }}
      >
        <div style={{ maxWidth: 380, padding: 32, textAlign: "center" }}>
          <h1 style={{ fontSize: 18, fontWeight: 600, margin: "0 0 8px" }}>
            Системд алдаа гарлаа
          </h1>
          <p style={{ fontSize: 14, color: "#64748b", margin: "0 0 20px" }}>
            Уучлаарай, гэнэтийн алдаа гарлаа. Дахин оролдоно уу.
          </p>

          {error.digest && (
            <p
              style={{
                fontSize: 12,
                color: "#94a3b8",
                fontFamily: "monospace",
                margin: "0 0 20px",
              }}
            >
              Алдааны код: {error.digest}
            </p>
          )}

          <button
            type="button"
            onClick={reset}
            style={{
              padding: "10px 20px",
              fontSize: 14,
              fontWeight: 500,
              color: "#ffffff",
              background: "#101828",
              border: "none",
              borderRadius: 10,
              cursor: "pointer",
            }}
          >
            Дахин оролдох
          </button>
        </div>
      </body>
    </html>
  );
}
