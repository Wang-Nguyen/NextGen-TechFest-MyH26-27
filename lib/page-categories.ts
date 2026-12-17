import { schoolSection } from "./festival";

export const pageCategories = {
  "/": "Trang chủ",
  "/gioi-thieu": "Giới thiệu",
  "/ngay-hoi": "Ngày hội",
  "/cuoc-thi": "Cuộc thi",
  "/danh-gia": "Đánh giá năng lực",
  "/huong-dan": "Hướng dẫn",
  [schoolSection.href]: schoolSection.label,
} as const;

export type NewsPage = keyof typeof pageCategories;

export function categoryKey(name: string) {
  return name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");
}

const pageByKey = new Map(Object.entries(pageCategories).map(([path, name]) => [categoryKey(name), path]));

export function categoryPage(name: string) {
  return pageByKey.get(categoryKey(name));
}
