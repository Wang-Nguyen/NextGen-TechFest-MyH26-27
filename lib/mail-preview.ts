import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { simpleParser } from "mailparser";
import { accessContextFromFields, accessContextParams } from "./access-context";
import { isMailPreview, mailPreviewDirectory } from "./mail";
import { verificationDuration } from "./registration";

export async function listMailPreviews() {
  if (!isMailPreview()) return [];

  const files = await readdir(mailPreviewDirectory, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const latest = files.filter(file => file.isFile() && /^\d{13}-[a-f0-9]{16}\.eml$/.test(file.name))
    .sort((first, second) => second.name.localeCompare(first.name)).slice(0, 30);

  const previews = await Promise.allSettled(latest.map(async ({ name }) => {
    const mail = await simpleParser(await readFile(join(mailPreviewDirectory, name)), {
      skipHtmlToText: true,
      skipTextToHtml: true,
    });
    const recipients = Array.isArray(mail.to) ? mail.to : [mail.to];
    const email = recipients.flatMap(recipient => recipient?.value ?? [])[0]?.address;
    const link = mail.text?.match(/\/xac-nhan-email\?token=([a-f0-9]{64})(?:&([^\s]*))?(?=\s|$)/);
    if (!email || !link) return null;
    const [, token, query] = link;
    const linkParams = new URLSearchParams(query);
    const params = accessContextParams(accessContextFromFields(linkParams));
    params.set("token", token);

    const sentAt = Number(name.slice(0, 13));
    return {
      id: name,
      email,
      subject: mail.subject || "Xác nhận đăng ký NEXTGEN TECHFEST 2027",
      sentAt,
      expiresAt: sentAt + verificationDuration,
      href: `/xac-nhan-email?${params}`,
    };
  }));

  return previews.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);
}
