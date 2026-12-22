"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { publicPaths } from "@/lib/site-options";

const measurement=process.env.NEXT_PUBLIC_GA4_ID;
const preference="techfest-analytics-v1";

function subscribe(listener:()=>void){
  window.addEventListener("storage",listener);
  window.addEventListener(preference,listener);
  return ()=>{
    window.removeEventListener("storage",listener);
    window.removeEventListener(preference,listener);
  };
}
function consent(){
  try{return localStorage.getItem(preference)==="yes";}catch{return false;}
}

export default function PublicAnalytics(){
  const path=usePathname();
  const enabled=useSyncExternalStore(subscribe,consent,()=>false);
  const active=measurement && /^G-[A-Z0-9]+$/.test(measurement) && publicPaths.includes(path);
  useEffect(()=>{
    if(!enabled || !active || !measurement) return;
    // Keep personal URLs, form values and link text outside the analytics payload.
    const win=window as Window & {dataLayer?:unknown[]};
    const layer=win.dataLayer??=[];
    const flag="ga-disable-"+measurement;
    Reflect.set(window,flag,false);
    function send(...values:unknown[]){
      // gtag consumes an Arguments object, not an array.
      // eslint-disable-next-line prefer-rest-params -- gtag requires the native arguments object.
      function command(){layer.push(arguments);}
      Reflect.apply(command,null,values);
    }
    if(!document.getElementById("techfest-ga")){
      const script=document.createElement("script");
      script.id="techfest-ga"; script.async=true;
      script.src="https://www.googletagmanager.com/gtag/js?id="+measurement;
      send("js",new Date());
      send("config",measurement,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
        page_location:location.origin+path,page_referrer:"",page_title:path});
      document.head.appendChild(script);
    }
    send("event","page_view",{page_location:location.origin+path,page_title:path,page_referrer:""});
    function onClick(event:MouseEvent){
      const link=event.target instanceof Element && event.target.closest("a");
      if(!link) return;
      const to=new URL(link.href,location.href);
      if(to.origin===location.origin && publicPaths.includes(to.pathname)){
        send("event","techfest_navigation",{destination:to.pathname,page_location:location.origin+path,page_title:path});
      }
    }
    document.addEventListener("click",onClick);
    return ()=>{Reflect.set(window,flag,true);document.removeEventListener("click",onClick);};
  },[enabled,active,path]);
  if(!active) return null;
  return <label className="analytics-choice"><input type="checkbox" checked={enabled} onChange={event=>{
    const next=event.currentTarget.checked;
    try {localStorage.setItem(preference,next?"yes":"no");} catch {}
    window.dispatchEvent(new Event(preference));
    if(!next) location.reload();
  }}/> Cho phép Google Analytics đo lượt xem và lượt nhấp trên trang công khai</label>;
}
