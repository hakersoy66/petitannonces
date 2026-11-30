"use client";

import {useState} from "react";
import {analyticsAllowed} from "./site-telemetry";
import {AppIcon} from "./app-icon";

export function PostPublicationShare({slug,className}:{slug:string;className?:string}){
 const[copied,setCopied]=useState(false);const[manual,setManual]=useState("");
 function url(method:string){const u=new URL(`/annonce/${encodeURIComponent(slug)}`,window.location.origin);u.searchParams.set("utm_source",method);u.searchParams.set("utm_medium",method==="copy"?"share":"social");u.searchParams.set("utm_campaign","listing_share");return u.toString()}
 function track(method:string){if(!analyticsAllowed())return;try{window.dispatchEvent(new CustomEvent("pa:analytics-event",{detail:{name:"share",params:{method,content_type:"listing",source:"publication_success"}}}))}catch{}void fetch("/api/growth/events",{method:"POST",credentials:"include",keepalive:true,headers:{"content-type":"application/json"},body:JSON.stringify({eventName:"LISTING_SHARED",channel:"WEB",campaign:"listing_share",source:"listing_owner",medium:method,properties:{slug,placement:"publication_success"}})}).catch(()=>undefined)}
 async function copy(){const shareUrl=url("copy");try{await navigator.clipboard.writeText(shareUrl);track("copy_link");setCopied(true);window.setTimeout(()=>setCopied(false),1800)}catch{setManual(shareUrl)}}
 function facebook(){const shareUrl=url("facebook");track("facebook");window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,"_blank","noopener,noreferrer,width=680,height=620")}
 function whatsapp(){const shareUrl=url("whatsapp");track("whatsapp");window.open(`https://wa.me/?text=${encodeURIComponent(`Découvrez mon annonce sur Petit Annonces : ${shareUrl}`)}`,"_blank","noopener,noreferrer")}
 async function messenger(){const shareUrl=url("messenger");try{if(navigator.share){await navigator.share({title:"Mon annonce sur Petit Annonces",text:"Découvrez mon annonce sur Petit Annonces.",url:shareUrl});track("native_share");return}}catch(e){if(e instanceof Error&&e.name==="AbortError")return}await copy()}
 return <>
  <button type="button" className={className} onClick={facebook}><AppIcon name="share"/>Facebook</button>
  <button type="button" className={className} onClick={whatsapp}><AppIcon name="message"/>WhatsApp</button>
  <button type="button" className={className} onClick={()=>void messenger()}><AppIcon name="comments"/>Autres applications</button>
  <button type="button" className={className} onClick={()=>void copy()}><AppIcon name="share"/>{copied?"Lien copié ✓":"Copier le lien"}</button>
  {manual&&<input aria-label="Lien de l’annonce à copier" readOnly value={manual} onFocus={e=>e.target.select()} style={{width:"100%",minHeight:42,padding:8,borderRadius:8,border:"1px solid #dce5f2"}}/>}
 </>
}
