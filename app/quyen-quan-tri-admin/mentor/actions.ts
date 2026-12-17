"use server";
import sharp from "sharp";
import { redirect } from "next/navigation";
import { adminPath } from "@/lib/admin-path";
import { manageMentor } from "@/lib/booking";
import { operator } from "./access";
import { revalidatePath } from "next/cache";

export async function save(form:FormData){
  const viewer=await operator();
  if(!viewer) redirect(adminPath);
  const path=adminPath+"?m=mentor";
  const file=form.get("photo");
  let photo="";
  if(file instanceof File&&file.size){
    if(file.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type)) redirect(path+"&result=photo");
    try{
      photo=(await sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:25000000}).resize(320,320).webp().toBuffer()).toString("base64");
    }catch{redirect(path+"&result=photo");}
  }
  const saved=manageMentor(viewer,form,photo);
  if(saved) revalidatePath("/dat-lich");
  redirect(path+"&result="+(saved?"ok":"invalid"));
}
