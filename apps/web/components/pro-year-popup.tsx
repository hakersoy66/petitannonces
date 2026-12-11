"use client";
import {useEffect,useRef,useState} from "react";
import {usePathname} from "next/navigation";
import {AppIcon} from "./app-icon";
import styles from "./emploi-launch-popup.module.css";
const END=Date.parse("2026-12-18T20:30:00+01:00");
const KEY="pa_pro_year_20261211_dismissed";
const safe=(path:string)=>!["/recherche","/annonce","/app","/connexion","/inscription","/checkout","/paiement","/deposer-une-annonce","/importer-une-annonce","/messages","/mon-compte","/espace-pro","/verifier-email","/verifiez-votre-email","/ouvrir-boutique-pro","/maintenance-preview"].some(p=>path===p||path.startsWith(p+"/"));
export function ProYearPopup(){
 const pathname=usePathname(),[open,setOpen]=useState(false);
 const closeRef=useRef<HTMLButtonElement>(null);
 const dismissed=useRef(false);
 function dismiss(){dismissed.current=true;try{localStorage.setItem(KEY,"1")}catch{}setOpen(false)}
 useEffect(()=>{
  if(!safe(pathname)||Date.now()>=END){setOpen(false);return}
  const schedule=()=>{if(dismissed.current||Date.now()>=END||document.visibilityState!=="visible")return;try{if(localStorage.getItem(KEY)==="1")return;const consent=JSON.parse(localStorage.getItem("pa_cookie_consent_v1")??"null");if(!consent)return}catch{return}setOpen(true)};
  const timer=window.setTimeout(schedule,2200);
  const expire=window.setTimeout(()=>setOpen(false),Math.max(0,END-Date.now()));
  window.addEventListener("pa:consent-changed",schedule);
  document.addEventListener("visibilitychange",schedule);
  return()=>{clearTimeout(timer);clearTimeout(expire);window.removeEventListener("pa:consent-changed",schedule);document.removeEventListener("visibilitychange",schedule)};
 },[pathname]);
 useEffect(()=>{if(!open)return;const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;closeRef.current?.focus({preventScroll:true});const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.preventDefault();dismiss()}if(e.key==="Tab"){const nodes=Array.from(document.querySelectorAll<HTMLElement>("#pa-pro-year-popup a[href],#pa-pro-year-popup button"));if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}};document.addEventListener("keydown",key);return()=>{document.removeEventListener("keydown",key);previous?.focus({preventScroll:true})}},[open]);
 if(!open||!safe(pathname))return null;
 return <div className={styles.backdrop} data-no-pull-refresh><section id="pa-pro-year-popup" className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="pa-pro-year-title" aria-describedby="pa-pro-year-desc"><button ref={closeRef} type="button" className={styles.close} onClick={dismiss} aria-label="Fermer"><AppIcon name="xmark"/></button><div className={styles.top} style={{background:"linear-gradient(135deg,#102b60,#1949b8 70%,#3976e2)"}}><div className={styles.brand}><span className={styles.brandMark}>PA</span> Petit Annonces <span className={styles.brandDivider}>/</span> Pro</div><span className={styles.new}><span className={styles.pulse}/> GRANDE NOUVELLE</span><div className={styles.heroContent}><div className={styles.eyebrow}><AppIcon name="sparkles"/> OFFRE PROFESSIONNELLE</div><h2 id="pa-pro-year-title">1 an Pro <span>offert !</span></h2><p id="pa-pro-year-desc">Votre essai passe de 90 à <strong>365 jours gratuits.</strong> L’offre s’étend aussi aux comptes professionnels existants éligibles.</p></div><div className={styles.preview}><div className={styles.previewIcon}><AppIcon name="store"/></div><div className={styles.previewText}><strong>365 jours pour développer votre activité</strong><span>Votre boutique et vos annonces professionnelles</span></div></div></div><div className={styles.bottom}><div className={styles.advantages}><div><span className={styles.advIcon}><AppIcon name="circle-check"/></span><span><strong>250 annonces actives avec la formule Professionnel</strong><small>Une vitrine pour votre catalogue</small></span></div><div><span className={styles.advIcon}><AppIcon name="shield"/></span><span><strong>Sans carte bancaire</strong><small>Aucun prélèvement automatique pour l’essai</small></span></div><div><span className={styles.advIcon}><AppIcon name="store"/></span><span><strong>Déjà professionnel ?</strong><small>Retrouvez votre offre dans votre espace Pro.</small></span></div></div><a className={styles.primary} style={{background:"#1949b8"}} href="/ouvrir-boutique-pro" onClick={dismiss}>Découvrir l’offre Pro <AppIcon name="arrow-right"/></a><button type="button" className={styles.later} onClick={dismiss}>Plus tard</button></div></section></div>;
}
