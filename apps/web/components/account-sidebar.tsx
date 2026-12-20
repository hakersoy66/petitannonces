"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AppIcon } from "./app-icon";
import { accountNavGroups } from "./account-nav";
import styles from "./account-sidebar.module.css";
import { fetchWithRetry } from "../lib/fetch-resilient";
import { navigateApp } from "../lib/app-navigation";

type Summary={
 user?:{displayName?:string;avatarUrl?:string|null;kind?:"PARTICULIER"|"PROFESSIONNEL"};
 stats?:{listings?:{PUBLISHED?:number};unreadConversations?:number;pendingOffers?:number;unreadNotifications?:number};
};
function api(){return (process.env.NEXT_PUBLIC_API_URL??"/api").replace(/\/$/,"")}
let accountSummaryCache:Summary|null=null;
export function AccountSidebar(){
 const pathname=usePathname();const router=useRouter();const[data,setData]=useState<Summary>(()=>accountSummaryCache??{});
 useEffect(()=>{fetchWithRetry(`${api()}/account/dashboard`,{credentials:"include",cache:"no-store"},{timeoutMs:6000,retries:1}).then(r=>r.ok?r.json():Promise.reject()).then((next:Summary)=>{accountSummaryCache=next;setData(next)}).catch(()=>{})},[]);
 useEffect(()=>{const sync=(event:Event)=>{const count=Number((event as CustomEvent<number>).detail);if(Number.isFinite(count))setData(v=>({...v,stats:{...(v.stats??{}),unreadNotifications:Math.max(0,count)}}))};window.addEventListener("pa:notification-count",sync);return()=>window.removeEventListener("pa:notification-count",sync)},[]);
 useEffect(()=>{const sync=(event:Event)=>{const detail=(event as CustomEvent<{unreadConversations?:number;pendingOffers?:number;unreadNotifications?:number}>).detail;if(!detail||typeof detail!=="object")return;setData(v=>({...v,stats:{...(v.stats??{}),...(detail.unreadConversations!=null?{unreadConversations:Math.max(0,Number(detail.unreadConversations))}:{}),...(detail.pendingOffers!=null?{pendingOffers:Math.max(0,Number(detail.pendingOffers))}:{}),...(detail.unreadNotifications!=null?{unreadNotifications:Math.max(0,Number(detail.unreadNotifications))}:{})}}))};window.addEventListener("pa:message-summary",sync);return()=>window.removeEventListener("pa:message-summary",sync)},[]);
 const initials=useMemo(()=>((data.user?.displayName||"PA").trim().slice(0,2).toUpperCase()),[data.user?.displayName]);
 function active(href:string){return href==="/mon-compte"?pathname==="/mon-compte":pathname===href||pathname.startsWith(href+"/")}
 async function logout(){try{await fetch(`${api()}/auth/logout`,{method:"POST",credentials:"include"})}finally{navigateApp(router,"/",{replace:true})}}
 return <aside className={styles.sidebar}>
  <div className={styles.profile}><div className={styles.avatar}>{data.user?.avatarUrl?<img src={data.user.avatarUrl} alt=""/>:initials}</div><div><strong>{data.user?.displayName||"Mon compte"}</strong><span>{data.user?.kind==="PROFESSIONNEL"?"Compte professionnel":"Compte particulier"}</span></div></div>
  <nav className={styles.nav} aria-label="Navigation de mon compte">
   {data.user?.kind==="PROFESSIONNEL"&&<Link className={styles.switchArea} href="/espace-pro"><span><AppIcon name="briefcase"/></span><b>Ouvrir mon Espace Pro</b><AppIcon name="chevron-right"/></Link>}
   {data.user?.kind==="PROFESSIONNEL"&&<Link className={styles.switchArea} href="/mon-compte?mode=particulier"><span><AppIcon name="user"/></span><b>Espace particulier</b><AppIcon name="chevron-right"/></Link>}
   {accountNavGroups(data.user?.kind).map(group=><div key={group.label} className={styles.navGroup} role="group" aria-label={group.label}>
     <span className={styles.navLabel} aria-hidden="true">{group.label}</span>
     {group.items.map(item=>{
       const raw=item.count?Number(data.stats?.[item.count]??0):item.href.endsWith("/annonces")?Number(data.stats?.listings?.PUBLISHED??0):0;
       return <Link key={item.href+item.label} className={active(item.href)?styles.active:""} aria-current={active(item.href)?"page":undefined} href={item.href}>
         <span><AppIcon name={item.icon}/></span><b>{item.label}</b>{raw>0&&<em>{raw>99?"99+":raw}</em>}
       </Link>;
     })}
   </div>)}
  </nav>
  {data.user?.kind==="PARTICULIER"&&<div className={styles.proCard}><span>PRO</span><strong>Vous vendez régulièrement ?</strong><p>Découvrez les boutiques, statistiques et outils professionnels.</p><Link href="/professionnels">Découvrir Petit Annonces Pro</Link></div>}
  <button className={styles.logout} type="button" onClick={()=>void logout()}><AppIcon name="door"/> Se déconnecter</button>
 </aside>
}
