import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = new URL("../node_modules/tinymce/", import.meta.url);
const target = new URL("../public/tinymce/", import.meta.url);
mkdirSync(fileURLToPath(target), { recursive: true });
for (const path of ["tinymce.min.js", "icons", "models", "plugins", "skins", "themes", "license.md", "notices.txt"]) {
  cpSync(fileURLToPath(new URL(path, source)), fileURLToPath(new URL(path, target)), { recursive: true });
}
