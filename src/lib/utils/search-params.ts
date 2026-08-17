/**
 * URL searchParams-ийн туслах функцууд.
 *
 * Next.js-д `searchParams` нь `string | string[] | undefined` утга буцаадаг
 * (?q=a&q=b гэж давхар өгч болно). Хаана ч гэсэн НЭГ л утга хүлээж авна.
 */

export type SearchParams = Record<string, string | string[] | undefined>;

/** Нэг string утга найдвартай авна. Массив ирвэл эхнийхийг нь авна. */
export function readParam(
  params: SearchParams,
  key: string,
): string | undefined {
  const value = params[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return undefined;
}

/**
 * Зөвшөөрөгдсөн утгуудын аль нэг эсэхийг шалгана.
 * Хортой/санамсаргүй утга DB рүү орохоос сэргийлнэ.
 */
export function readEnumParam<T extends string>(
  params: SearchParams,
  key: string,
  allowed: readonly T[],
): T | undefined {
  const value = readParam(params, key);
  return allowed.find((option) => option === value);
}

/** cuid хэлбэрийн ID мэт харагдаж буй эсэх (хэт урт/хачин утгыг таслана). */
export function readIdParam(
  params: SearchParams,
  key: string,
): string | undefined {
  const value = readParam(params, key)?.trim();
  if (!value || value.length > 40 || !/^[a-z0-9_-]+$/i.test(value)) {
    return undefined;
  }
  return value;
}
