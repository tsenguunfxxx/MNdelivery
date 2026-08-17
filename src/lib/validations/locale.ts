import { z } from "zod";

/**
 * Zod-ийн үндсэн (англи) алдааны мессежийг Монгол болгоно.
 *
 * Схем бүрт `.min(1, "...")` гэх мэт тусгай мессеж бичсэн ч ТӨРЛИЙН алдаа
 * (ж: талбар огт ирээгүй → `expected string, received undefined`) нь Zod-ийн
 * үндсэн англи текстээр гарч, хэрэглэгчид харагдах эрсдэлтэй. Тиймээс
 * глобал error map тавьж, бүх орчуулагдаагүй тохиолдлыг барина.
 *
 * ЖИЧ: энэ модулийг validation модуль бүр import хийнэ — ингэснээр аль ч
 * схем ашиглагдахаас өмнө тохиргоо суусан байна.
 */
z.config({
  customError: (issue) => {
    switch (issue.code) {
      case "invalid_type":
        return issue.input === undefined || issue.input === null
          ? "Энэ талбарыг бөглөнө үү."
          : "Утга буруу байна.";
      case "too_small":
        return "Утга хэт богино байна.";
      case "too_big":
        return "Утга хэт урт байна.";
      case "invalid_format":
        return "Утгын хэлбэр буруу байна.";
      case "invalid_value":
        return "Зөвшөөрөгдөөгүй утга байна.";
      default:
        return "Утга буруу байна.";
    }
  },
});

export {};
