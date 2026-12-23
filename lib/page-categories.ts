import { schoolSection } from "./festival";

export const pageCategories = {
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
