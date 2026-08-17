/**
 * Браузер талд зураг шахах.
 *
 * Гар утасны камерын зураг 3-5MB болдог тул шууд илгээвэл жолоочийн дата
 * их зарцуулагдана. Илгээхээс өмнө хэмжээг багасгаж, JPEG болгон шахна.
 */

const DEFAULT_MAX_SIZE = 1600;
const DEFAULT_QUALITY = 0.8;

export async function compressImage(
  file: File,
  maxSize = DEFAULT_MAX_SIZE,
  quality = DEFAULT_QUALITY,
): Promise<File> {
  // Шахалт бүтэхгүй бол эх файлыг буцаана (сервер талд дахин шалгагдана)
  try {
    const bitmap = await createImageBitmap(file);

    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) return file;

    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", quality);
    });

    if (!blob) return file;

    return new File([blob], "delivery-proof.jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
