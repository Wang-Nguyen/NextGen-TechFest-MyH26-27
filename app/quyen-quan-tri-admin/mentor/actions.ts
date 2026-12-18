"use server";
import sharp from "sharp";
import { redirect } from "next/navigation";
import { adminPath } from "@/lib/admin-path";
import { manageMentor } from "@/lib/booking";
import { operator } from "./access";
import { revalidatePath } from "next/cache";

export async function save(form:FormData){
  const self=form.has("personal");
  const viewer=await operator(self);
  if(!viewer) redirect(adminPath);
  const action=String(form.get("action")??"");
  const fallback=self ? adminPath+"?m=my-mentor" : `${adminPath}?m=mentor`;
  const requested=String(form.get("returnTo")??"");
  const routePrefix=`${adminPath}/mentor/`;
  const slug=requested.startsWith(routePrefix)?requested.slice(routePrefix.length):"";
  const safeReturn=slug&&!slug.includes("/")&&/^[\w-]+$/.test(slug)?`${routePrefix}${encodeURIComponent(slug)}`:fallback;
  const path=self ? fallback : action==="create"?`${adminPath}/mentor/tao`:safeReturn;
  const destination=(result:string)=>{
    const target=action==="create"&&result==="ok"?fallback:path;
    return `${target}${target.includes("?")?"&":"?"}result=${result}`;
  };
  const file=form.get("photo");
  let photo="";
  if(file instanceof File&&file.size){
    if(file.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type)) redirect(destination("photo"));
    try{
      photo=(await sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:25000000}).resize(320,320).webp().toBuffer()).toString("base64");
    }catch{redirect(destination("photo"));}
  }
  const current=await operator(self);
  if(!current || current.id!==viewer.id) redirect(adminPath);
  const saved=manageMentor(current,form,photo,self);
  if(saved) revalidatePath("/dat-lich");
  if(action==="delete") redirect(`${fallback}&result=${saved?"deleted":"delete-failed"}`);
  redirect(destination(saved?"ok":"invalid"));
}
