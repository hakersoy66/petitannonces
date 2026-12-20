"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AccountSidebar } from "../../../components/account-sidebar";
import { AccountEmptyState } from "../../../components/account-empty-state";
import styles from "../engagement.module.css";
import { fetchWithRetry } from "../../../lib/fetch-resilient";
import {safeReturnPath} from "../../../lib/safe-return-path";
import { navigateApp } from "../../../lib/app-navigation";

function api(){return (process.env.NEXT_PUBLIC_API_URL??"/api").replace(/\/$/,"")}
type N={id:string;kind:string;title:string;body:string|null;actionUrl:string|null;metadata?:Record<string,unknown>|null;readAt:string|null;createdAt:string};
type Group="all"|"messages"|"searches"|"favorites"|"sales"|"system";
const kindLabel:Record<string,string>={MESSAGE:"Message",OFFER:"Offre",LISTING:"Annonce / vente",SYSTEM:"Système",WALLET:"Portefeuille",SECURITY:"Sécurité",SEARCH:"Recherche enregistrée"};
const groupLabels:Record<Group,string>={all:"Toutes",messages:"Messages",searches:"Recherches",favorites:"Favoris & suivis",sales:"Ventes",system:"Système"};
function safeActionUrl(value:string|null){return safeReturnPath(value)}
function parisDateTime(value:string){return new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Paris"}).format(new Date(value))}
function groupFor(n:N):Exclude<Group,"all">{
  const marker=String(n.metadata?.source??n.metadata?.purpose??"").toUpperCase();
  if(n.kind==="MESSAGE")return"messages";
  if(n.kind==="SEARCH")return"searches";
  if(marker.includes("FAVORITE")||marker.includes("FOLLOWED"))return"favorites";
  if(n.kind==="OFFER"||n.kind==="WALLET"||n.kind==="LISTING")return"sales";
  return"system";
}
async function setBadge(count:number){
  const nav=navigator as Navigator&{setAppBadge?:(count:number)=>Promise<void>;clearAppBadge?:()=>Promise<void>};
  try{if(count>0&&nav.setAppBadge)await nav.setAppBadge(count);else{await nav.setAppBadge?.(0);await nav.clearAppBadge?.().catch(()=>undefined)}if(count===0&&"serviceWorker" in navigator){const reg=await navigator.serviceWorker.getRegistration();reg?.active?.postMessage({type:"CLEAR_APP_BADGE"})}}catch{}
}

export default function NotificationsPage(){
  const router=useRouter();
  const [items,setItems]=useState<N[]>([]);const[unread,setUnread]=useState(0);const[loading,setLoading]=useState(true);const[error,setError]=useState("");
  const loadVersion=useRef(0);const [filter,setFilter]=useState<Group>("all");const [history,setHistory]=useState(false);const [readBusy,setReadBusy]=useState(false);const readLock=useRef(false);

  function publishCount(count:number){window.dispatchEvent(new CustomEvent("pa:notification-count",{detail:count}))}
  async function load(includeRead=history){const version=++loadVersion.current;setLoading(true);setError("");let r:Response;try{r=await fetchWithRetry(`${api()}/account/notifications?includeRead=${includeRead}&limit=200`,{credentials:"include",cache:"no-store"},{timeoutMs:7000,retries:1})}catch{if(version!==loadVersion.current)return;setError("Impossible de charger vos notifications.");setLoading(false);return}if(version!==loadVersion.current)return;if(r.status===401){navigateApp(router,"/connexion?next=%2Fmon-compte%2Fnotifications",{replace:true});return}if(!r.ok){setError("Impossible de charger vos notifications.");setLoading(false);return}const p=await r.json();if(version!==loadVersion.current)return;const rows=(p.notifications??[]) as N[];const count=Math.max(0,Number(p.unread??0));setItems(rows);setUnread(count);void setBadge(count);publishCount(count);setLoading(false)}

  useEffect(()=>{void load()},[]);


  async function read(id:string){if(readLock.current)return false;readLock.current=true;setReadBusy(true);setError("");try{const r=await fetch(`${api()}/account/notifications/${encodeURIComponent(id)}/read`,{method:"POST",credentials:"include",keepalive:true});if(!r.ok)throw Error();const p=await r.json() as {unread?:number};const next=Number.isFinite(p.unread)?Math.max(0,Number(p.unread)):Math.max(0,unread-1);setItems(v=>v.map(x=>x.id===id?{...x,readAt:x.readAt??new Date().toISOString()}:x));setUnread(next);void setBadge(next);publishCount(next);return true}catch{setError("Impossible de mettre à jour cette notification.");return false}finally{readLock.current=false;setReadBusy(false)}}
  async function readAll(){if(readLock.current)return;readLock.current=true;setReadBusy(true);setError("");try{const r=await fetch(`${api()}/account/notifications/read-all`,{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({confirm:"ALL"})});if(!r.ok)throw Error();await load(history)}catch{setError("Impossible de marquer les notifications comme lues.")}finally{readLock.current=false;setReadBusy(false)}}
  const scope=useMemo(()=>history?items:items.filter(n=>!n.readAt),[items,history]);
  const counts=useMemo(()=>{const out:Record<Group,number>={all:scope.length,messages:0,searches:0,favorites:0,sales:0,system:0};for(const item of scope)out[groupFor(item)]++;return out},[scope]);
  const visible=filter==="all"?scope:scope.filter(item=>groupFor(item)===filter);

  return <div className={styles.page}><main className={styles.shell}><AccountSidebar/><section className={styles.accountContent}>
    <header className={styles.notifHeader}>
      <div className={styles.notifTitle}>
        <h1>Notifications{unread>0&&<span className={styles.notifBadge} aria-label={`${unread} non lue${unread>1?"s":""}`}>{unread}</span>}</h1>
        <p>{loading?"Chargement…":unread>0?`${unread} notification${unread>1?"s":""} non lue${unread>1?"s":""}`:"Vous êtes à jour"}</p>
      </div>
      <div className={styles.notifHeaderActions}>
        {unread>0&&<button type="button" className={styles.notifReadAll} disabled={readBusy||loading} onClick={()=>void readAll()}>Tout marquer comme lu</button>}
        <a className={styles.notifPrefs} href="/mon-compte/parametres" aria-label="Gérer mes préférences de notification"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.24.6.86 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/></svg><span>Préférences</span></a>
        <button type="button" className={styles.notifRefresh} disabled={loading||readBusy} onClick={()=>void load()} aria-label="Actualiser les notifications" title="Actualiser"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg></button>
      </div>
    </header>
    <div className={styles.notifToolbar}>
      <div className={styles.notifSegmented} role="group" aria-label="Afficher les notifications">
        <button type="button" disabled={readBusy||loading} aria-pressed={!history} className={!history?styles.notifSegActive:""} onClick={()=>{setHistory(false);setFilter("all");void load(false)}}>Non lues{unread>0&&<span>{unread}</span>}</button>
        <button type="button" disabled={readBusy||loading} aria-pressed={history} className={history?styles.notifSegActive:""} onClick={()=>{setHistory(true);setFilter("all");void load(true)}}>Historique</button>
      </div>
    </div>
    {!history&&unread>items.length&&<p className={styles.historyHint}>Les {items.length} dernières notifications non lues sont affichées sur {unread}. Actualisez après lecture pour consulter les suivantes.</p>}{history&&<p className={styles.historyHint}>Les 200 dernières notifications disponibles. Les notifications lues sont conservées jusqu’à 90 jours.</p>}
    <nav className={styles.notificationFilters+" "+styles.notifChips} aria-label="Filtrer les notifications">{(["all","messages","searches","favorites","sales","system"] as Group[]).map(group=><button key={group} type="button" className={filter===group?styles.filterActive:""} aria-pressed={filter===group} onClick={()=>setFilter(group)}>{groupLabels[group]}{counts[group]>0&&<span>{counts[group]}</span>}</button>)}</nav>
    {error&&<div className={styles.errorState} role="alert">{error}<button type="button" className={styles.button} onClick={()=>void load()}>Réessayer</button></div>}
    {loading?<section className={styles.panel}><div className={styles.notificationSkeleton}><i/><i/><i/></div></section>:visible.length===0?<AccountEmptyState icon="bell" title={filter==="all"?(history?"Aucun historique":"Vous êtes à jour"):"Aucune notification dans cette catégorie"} text={filter==="all"?"Aucune notification pour le moment.":"Vous pouvez choisir une autre catégorie ci-dessus."}/>:<section className={styles.panel}><div className={styles.notificationList}>{visible.map(n=><article className={`${styles.row} ${!n.readAt?styles.unread:""}`} key={n.id}><div><span className={styles.kind}>{groupFor(n)==="favorites"?"Favoris & suivis":kindLabel[n.kind]??"Notification"}</span>{n.readAt&&<small className={styles.readLabel}>Lue</small>}<h3>{n.title}</h3><p>{n.body}</p><p className={styles.meta}>{parisDateTime(n.createdAt)}</p></div><div className={styles.controls}>{safeActionUrl(n.actionUrl)&&<a className={styles.button} href={safeActionUrl(n.actionUrl)!} onClick={e=>{e.preventDefault();const target=safeActionUrl(n.actionUrl);if(!target)return;void (async()=>{if(!n.readAt&&!await read(n.id))return;navigateApp(router,target)})()}}>Ouvrir</a>}{!n.readAt&&<button type="button" className={styles.danger} disabled={readBusy} onClick={()=>void read(n.id)}>Marquer comme lu</button>}</div></article>)}</div></section>}
    <div className={styles.notifLinks}><a href="/mon-compte/recherches">Alertes de recherche</a><span aria-hidden="true">·</span><a href="/mon-compte/favoris">Mes favoris</a><span aria-hidden="true">·</span><a href="/mon-compte/decouvrir">Découvrir des annonces</a></div>
  </section></main></div>;
}
