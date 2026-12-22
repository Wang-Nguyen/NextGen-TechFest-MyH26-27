import { appUrl } from "./mail";
export function publicSeo(path:string,title:string){
  const canonical=new URL(path,appUrl());
  return {robots:{index:true,follow:true},alternates:{canonical},
    openGraph:{title,url:canonical,locale:"vi_VN",siteName:"NextGen TechFest 2027"}};
}
