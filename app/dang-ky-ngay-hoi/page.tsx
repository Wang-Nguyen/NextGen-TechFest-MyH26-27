import { redirect } from "next/navigation";
import { accessAuthPath, accessContext, type AccessQuery } from "@/lib/access-context";

export default async function FormerRegistrationPage({ searchParams }: { searchParams: Promise<AccessQuery> }) {
  redirect(accessAuthPath("/dang-nhap", accessContext(await searchParams)));
}
