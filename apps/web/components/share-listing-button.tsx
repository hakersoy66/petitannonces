"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./share-listing-button.module.css";
import { analyticsAllowed } from "./site-telemetry";
import { AppIcon } from "./app-icon";

type ShareChannel="copy"|"whatsapp"|"facebook"|"x"|"native_share";

function attribution(channel:ShareChannel){
  if(channel==="copy")return{source:"copy",medium:"share"};
  return{source:channel,medium:"social"};
}

function trackedUrl(channel:ShareChannel,shareUrl?:string){
  const url=new URL(shareUrl??window.location.href,window.location.origin);
  url.search="";url.hash="";
  const {source,medium}=attribution(channel);
  url.searchParams.set("utm_source",source);
  url.searchParams.set("utm_medium",medium);
  url.searchParams.set("utm_campaign","listing_share");
  return url.toString();
}

export function ShareListingButton({title,listingId,shareUrl,className,iconOnly=false,price,location,imageUrl}:{title:string;listingId:string;shareUrl?:string;className?:string;iconOnly?:boolean;price?:string;location?:string;imageUrl?:string|null}){
  const [copied,setCopied]=useState(false);
  const [open,setOpen]=useState(false);
  const [manualLink,setManualLink]=useState("");
  const [canNative,setCanNative]=useState(false);
  const [notice,setNotice]=useState("");
  const dialogRef=useRef<HTMLDialogElement>(null),buttonRef=useRef<HTMLButtonElement>(null);
  useEffect(()=>{setCanNative(typeof navigator.share==="function")},[]);
  useEffect(()=>{const d=dialogRef.current;if(open&&d&&!d.open)d.showModal();else if(!open&&d?.open)d.close()},[open]);
  const shareText=[title,price,location,"Petit Annonces"].filter(Boolean).join(" · ");

  function track(channel:ShareChannel){
    if(!analyticsAllowed())return;
    const {source,medium}=attribution(channel);
    const path=new URL(shareUrl??window.location.href,window.location.origin).pathname;
    try{window.dispatchEvent(new CustomEvent("pa:analytics-event",{detail:{name:"share",params:{method:channel,content_type:"listing",item_id:listingId}}}))}catch{}
    void fetch("/api/growth/events",{method:"POST",credentials:"include",keepalive:true,headers:{"content-type":"application/json"},body:JSON.stringify({eventName:"LISTING_SHARED",channel:"WEB",source,medium,properties:{listingId,path,method:channel}})}).catch(()=>undefined);
  }

  async function copy(){
    const url=trackedUrl("copy",shareUrl);try{await navigator.clipboard.writeText(url);track("copy");setCopied(true);setNotice("Lien copié !");window.setTimeout(()=>setCopied(false),1800)}catch{setManualLink(url);setNotice("Copiez le lien ci-dessous.")}
  }

  function social(channel:"whatsapp"|"facebook"|"x"){
    const url=trackedUrl(channel,shareUrl);
    const text=shareText;
    const destination=channel==="whatsapp"?`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`:channel==="facebook"?`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`:`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    track(channel);
    window.open(destination,"_blank","noopener,noreferrer,width=760,height=620");
    setOpen(false);
  }

  async function share(){
    try{if(navigator.share){await navigator.share({title,text:shareText,url:trackedUrl("native_share",shareUrl)});track("native_share");setOpen(false);return}}catch(e){if(e instanceof Error&&e.name==="AbortError")return}
    setNotice("Choisissez un mode de partage ci-dessous.");setOpen(true);
  }
  function show(){setManualLink("");setNotice("");setOpen(true)}
  function close(){setOpen(false);buttonRef.current?.focus()}
  return <>
    <button ref={buttonRef} type="button" className={className} onClick={show} aria-label="Partager l’annonce" title="Partager"><span aria-hidden="true"><AppIcon name="share"/></span>{!iconOnly&&"Partager"}</button>
    <dialog ref={dialogRef} className={styles.dialog} aria-label="Partager cette annonce" onClose={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
      <div className={styles.content}>
        <header className={styles.head}><div><small>PETIT ANNONCES</small><h2>Partager l’annonce</h2></div><button type="button" className={styles.close} onClick={close} aria-label="Fermer"><AppIcon name="xmark"/></button></header>
        <div className={styles.preview}>{imageUrl&&<img src={imageUrl} alt=""/>}<div><strong>{title}</strong>{price&&<b>{price}</b>}{location&&<small><AppIcon name="location"/>{location}</small>}</div></div>
        <div className={styles.channels}><button type="button" onClick={()=>social("whatsapp")}><AppIcon name="message"/>WhatsApp</button><button type="button" onClick={()=>social("facebook")}><AppIcon name="share"/>Facebook</button><button type="button" onClick={()=>social("x")}><AppIcon name="share"/>X</button><button type="button" onClick={()=>void copy()}><AppIcon name={copied?"check":"share"}/>{copied?"Lien copié":"Copier le lien"}</button></div>
        {canNative&&<button type="button" className={styles.native} onClick={()=>void share()}><AppIcon name="share"/>Autres applications</button>}
        {notice&&<p role="status" className={styles.notice}>{notice}</p>}{manualLink&&<input className={styles.manual} aria-label="Lien de l’annonce" readOnly value={manualLink} onFocus={e=>e.target.select()}/>}
      </div>
    </dialog>
  </>;
}
