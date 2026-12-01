"use client";
import {useEffect} from "react";

export function ListingViewTracker({listingId,categorySlug}:{listingId:string;categorySlug?:string}){
 useEffect(()=>{
  try{if(categorySlug&&localStorage.getItem("pa.home.v2.recommend-optout")!=="true"){const entry={slug:categorySlug,id:listingId,at:Date.now()};const raw=JSON.parse(localStorage.getItem("pa.home.v2.interests")??"[]");const recent=Array.isArray(raw)?raw.filter(x=>x&&typeof x.id==="string"&&typeof x.slug==="string"&&Number.isFinite(x.at)&&x.at>Date.now()-30*86400000&&x.id!==listingId):[];localStorage.setItem("pa.home.v2.interests",JSON.stringify([entry,...recent].slice(0,12)));localStorage.setItem("pa.home.v2.interest",JSON.stringify(entry));}}catch{}
  let cancelled=false;
  let timeoutId:number|undefined;
  let idleId:number|undefined;
  const send=()=>{
   if(cancelled)return;
   try{
    const key="pa_view_session_id";let visitorId=sessionStorage.getItem(key);if(!visitorId){visitorId=crypto.randomUUID();sessionStorage.setItem(key,visitorId)}
    void fetch(`/api/public/listings/${encodeURIComponent(listingId)}/view`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({visitorId}),keepalive:true}).catch(()=>{});
   }catch{}
  };
  const win=window as Window&{requestIdleCallback?:(callback:IdleRequestCallback,options?:IdleRequestOptions)=>number;cancelIdleCallback?:(handle:number)=>void};
  if(typeof win.requestIdleCallback==="function")idleId=win.requestIdleCallback(send,{timeout:1800});
  else timeoutId=window.setTimeout(send,900);
  return()=>{cancelled=true;if(idleId!==undefined&&typeof win.cancelIdleCallback==="function")win.cancelIdleCallback(idleId);if(timeoutId!==undefined)window.clearTimeout(timeoutId)};
 },[listingId,categorySlug]);
 return null;
}
