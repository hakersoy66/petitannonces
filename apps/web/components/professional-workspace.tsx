"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {AppIcon,type AppIconName} from "./app-icon";
import styles from "./professional-workspace.module.css";
import {fetchWithRetry} from "../lib/fetch-resilient";
import {navigateApp} from "../lib/app-navigation";

type Summary={user?:{name?:string;avatarUrl?:string|null};business?:{verificationStatus?:string}|null;subscription?:{plan?:{name?:string;monthlyPriceMinor?:number}|null}|null;stats?:{activeListings?:number;unreadConversations?:number;stores?:number;orders?:number}};
type FeatureKey="crm"|"appointments"|"team"|"reservations"|"feed"|"sales";
type NavItem={href:string;label:string;icon:AppIconName;count?:"activeListings"|"unreadConversations"|"stores"|"orders";feature?:FeatureKey};
type SuiteProfile={sector:string;features:Record<FeatureKey,boolean>};
const dailyNav:NavItem[]=[
 {href:"/espace-pro",label:"Tableau de bord Pro",icon:"gauge"},
 {href:"/espace-pro/annonces",label:"Mes annonces",icon:"list",count:"activeListings"},
 {href:"/espace-pro/messages",label:"Messages",icon:"comments",count:"unreadConversations"},
 {href:"/espace-pro/crm",label:"CRM & prospects",icon:"handshake",feature:"crm"},
 {href:"/espace-pro/rendez-vous",label:"Rendez-vous",icon:"calendar",feature:"appointments"},
 {href:"/espace-pro/ventes",label:"Ventes",icon:"credit-card",count:"orders",feature:"sales"},
 {href:"/espace-pro/reservations",label:"Réservations Vacances",icon:"calendar",feature:"reservations"},
 {href:"/espace-pro/boutiques",label:"Ma boutique",icon:"store",count:"stores"},
];
const toolNav:NavItem[]=[
 {href:"/espace-pro/visibilite",label:"Visibilité",icon:"sparkles"},
 {href:"/espace-pro/analytics",label:"Statistiques",icon:"gauge"},
 {href:"/espace-pro/imports",label:"Imports et flux catalogue",icon:"arrow-right",feature:"feed"},
 {href:"/espace-pro/equipe",label:"Équipe & rôles",icon:"user-shield",feature:"team"},
];
const accountNav:Array<{href:string;label:string;icon:AppIconName}>=[
 {href:"/espace-pro/compte",label:"Mon compte Pro",icon:"user"},
 {href:"/assistance?category=PROFESSIONAL",label:"Support Pro",icon:"comments"},
];
function api(){return(process.env.NEXT_PUBLIC_API_URL??"/api").replace(/\/$/,"")}
function money(n=0){return new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(n/100)}
let proSummaryCache:Summary|null=null;
let proSuiteCache:SuiteProfile|null=null;
export function ProfessionalWorkspace({children,summary:provided,suiteProfile:providedSuite}:{children:ReactNode;summary?:Summary|null;suiteProfile?:SuiteProfile|null}){
 const pathname=usePathname();const router=useRouter();const[data,setData]=useState<Summary>(()=>provided??proSummaryCache??{});const[open,setOpen]=useState(false);const[suite,setSuite]=useState<SuiteProfile|null>(()=>providedSuite??proSuiteCache);
 const triggerRef=useRef<HTMLButtonElement>(null);
 const drawerRef=useRef<HTMLElement>(null);
 const closeRef=useRef<HTMLButtonElement>(null);
 const ownData=providedSuite===undefined;
 useEffect(()=>{
  if(provided){proSummaryCache=provided;setData(provided);return}
  if(!ownData)return;
  let active=true;
  fetchWithRetry(`${api()}/pro/dashboard`,{credentials:"include",cache:"no-store"},{timeoutMs:6500,retries:1})
    .then(r=>r.ok?r.json():null).then((next:Summary|null)=>{if(active&&next){proSummaryCache=next;setData(next)}}).catch(()=>{});
  return()=>{active=false};
 },[provided,ownData]);
 useEffect(()=>{
  if(providedSuite){proSuiteCache=providedSuite;setSuite(providedSuite);return}
  if(!ownData)return;
  let active=true;
  fetchWithRetry(`${api()}/pro/suite/overview`,{credentials:"include",cache:"no-store"},{timeoutMs:6500,retries:1})
    .then(r=>r.ok?r.json():null).then((next:SuiteProfile|null)=>{if(active&&next){proSuiteCache=next;setSuite(next)}}).catch(()=>{});
  return()=>{active=false};
 },[providedSuite,ownData]);
 useEffect(()=>{const sync=(event:Event)=>{const detail=(event as CustomEvent<{unreadConversations?:number;pendingOffers?:number}>).detail;if(!detail||typeof detail!=="object")return;setData(v=>({...v,stats:{...(v.stats??{}),...(detail.unreadConversations!=null?{unreadConversations:Math.max(0,Number(detail.unreadConversations))}:{}),...(detail.pendingOffers!=null?{pendingOffers:Math.max(0,Number(detail.pendingOffers))}:{})}}))};window.addEventListener("pa:message-summary",sync);return()=>window.removeEventListener("pa:message-summary",sync)},[]);
 useEffect(()=>setOpen(false),[pathname]);
 useEffect(()=>{
  if(pathname!=="/espace-pro/annonces")return;
  const root=document.querySelector('[data-pro-catalog="true"]');
  if(!root)return;
  const menus=()=>root.querySelectorAll<HTMLDetailsElement>('details[class*="proMore"]');
  const close=()=>{menus().forEach(menu=>{menu.open=false})};
  const toggle=(event:Event)=>{
   const menu=event.target;
   if(!(menu instanceof HTMLDetailsElement)||!menu.matches('details[class*="proMore"]'))return;
   if(menu.open)menus().forEach(other=>{if(other!==menu)other.open=false});
  };
  const key=(event:KeyboardEvent)=>{if(event.key==="Escape")close()};
  const click=(event:MouseEvent)=>{if(event.target instanceof Element&&!event.target.closest('details[class*="proMore"]'))close()};
  root.addEventListener("toggle",toggle,true);
  document.addEventListener("keydown",key);
  document.addEventListener("pointerdown",click);
  return()=>{root.removeEventListener("toggle",toggle,true);document.removeEventListener("keydown",key);document.removeEventListener("pointerdown",click);close()};
 },[pathname]);
 useEffect(()=>{
  if(!open)return;
  const previousOverflow=document.body.style.overflow;
  document.body.style.overflow="hidden";
  const focusTimer=window.requestAnimationFrame(()=>closeRef.current?.focus());
  const onKey=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){event.preventDefault();setOpen(false);return}
   if(event.key!=="Tab"||!drawerRef.current)return;
   const items=Array.from(drawerRef.current.querySelectorAll<HTMLElement>("button:not([disabled]),a[href]"));
   const first=items[0],last=items.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
  };
  const onResize=()=>{if(window.innerWidth>850)setOpen(false)};
  window.addEventListener("keydown",onKey);
  window.addEventListener("resize",onResize);
  return()=>{
   window.cancelAnimationFrame(focusTimer);
   document.body.style.overflow=previousOverflow;
   window.removeEventListener("keydown",onKey);
   window.removeEventListener("resize",onResize);
   if(window.innerWidth<=850)triggerRef.current?.focus();
  };
 },[open]);
 const active=(href:string)=>href==="/espace-pro"?pathname==="/espace-pro":pathname===href||pathname.startsWith(href+"/");
 async function logout(){try{await fetch(`${api()}/auth/logout`,{method:"POST",credentials:"include"})}finally{navigateApp(router,"/",{replace:true})}}
 const initials=(data.user?.name??"PA").slice(0,2).toUpperCase();const plan=data.subscription?.plan;const sectorLabel=suite?.sector==="AUTOMOBILE"?"Professionnel automobile":suite?.sector==="IMMOBILIER"?"Professionnel immobilier":suite?.sector==="COMMERCE"?"Commerce professionnel":suite?.sector==="VACANCES"?"Hébergement & vacances":suite?.sector==="SERVICES"?"Services professionnels":"Compte professionnel";const visibleDaily=dailyNav.filter(item=>!item.feature||suite?.features?.[item.feature]===true);const visibleTools=toolNav.filter(item=>!item.feature||suite?.features?.[item.feature]===true);
 return <div className={styles.page} data-pro-catalog={pathname==="/espace-pro/annonces"?"true":"false"} data-pro-messages={pathname.startsWith("/espace-pro/messages")?"true":"false"}><div className={styles.mobileBar}><button ref={triggerRef} type="button" onClick={()=>setOpen(true)} aria-label="Ouvrir le menu professionnel" aria-expanded={open} aria-controls="professional-navigation"><AppIcon name="list"/><span>Menu</span></button><div><strong>Espace Pro</strong><span>{data.user?.name??"Petit Annonces Business"}</span></div><Link prefetch href="/deposer-une-annonce">+ Annonce</Link></div>
  <nav className={styles.mobileQuick} aria-label="Raccourcis professionnels">
   <Link href="/espace-pro/annonces" aria-current={active("/espace-pro/annonces")?"page":undefined}><AppIcon name="list"/> Annonces</Link>
   <Link href="/espace-pro/messages"><AppIcon name="comments"/> Messages</Link>
   <Link href="/importer-une-annonce"><AppIcon name="arrow-right"/> Importer</Link>
  </nav>
  {open&&<button type="button" tabIndex={-1} className={styles.overlay} aria-label="Fermer le menu" onClick={()=>setOpen(false)}/>}<div className={styles.workspace}><aside ref={drawerRef} id="professional-navigation" className={`${styles.sidebar} ${open?styles.open:""}`} role={open?"dialog":undefined} aria-modal={open?true:undefined} aria-label="Menu professionnel" data-open={open?"true":"false"} data-no-pull-refresh><div className={styles.sideHead}><div className={styles.mobileCompany}><strong>{data.user?.name??"Compte professionnel"}</strong><span>{data.business?.verificationStatus==="VERIFIED"?`${sectorLabel} · SIRET vérifié`:sectorLabel}</span></div><button ref={closeRef} type="button" onClick={()=>setOpen(false)} aria-label="Fermer le menu professionnel">×</button></div><div className={styles.sidebarScroll} data-no-pull-refresh><div className={styles.company}><div className={styles.avatar}>{data.user?.avatarUrl?<img src={data.user.avatarUrl} alt=""/>:initials}</div><div><strong>{data.user?.name??"Compte professionnel"}</strong><span>{data.business?.verificationStatus==="VERIFIED"?`${sectorLabel} · SIRET vérifié`:sectorLabel}</span></div></div><nav aria-label="Navigation de l’espace professionnel"><Link className={styles.importLink} href="/importer-une-annonce"><AppIcon name="arrow-right"/><span>Importer une annonce</span></Link>{visibleDaily.map(item=>{const count=item.count?Number(data.stats?.[item.count]??0):0;return <Link key={item.href} prefetch className={active(item.href)?styles.active:""} aria-current={active(item.href)?"page":undefined} href={item.href}><AppIcon name={item.icon}/><span>{item.label}</span>{count>0&&<b>{count>99?"99+":count}</b>}</Link>})}<small className={styles.navLabel}>Outils</small>{visibleTools.map(item=><Link key={item.href} prefetch className={active(item.href)?styles.active:""} aria-current={active(item.href)?"page":undefined} href={item.href}><AppIcon name={item.icon}/><span>{item.label}</span></Link>)}<small className={styles.navLabel}>Compte</small>{accountNav.map(item=><Link key={item.href} prefetch className={active(item.href)?styles.active:""} aria-current={active(item.href)?"page":undefined} href={item.href}><AppIcon name={item.icon}/><span>{item.label}</span></Link>)}<div className={styles.divider}/><Link prefetch href="/mon-compte?mode=particulier"><AppIcon name="user"/><span>Espace particulier</span></Link></nav><div className={styles.plan}><small>{plan?.name??"Compte Pro"}</small><strong>{plan?.monthlyPriceMinor!=null?money(plan.monthlyPriceMinor):"Formule professionnelle"}</strong><span>{plan?.monthlyPriceMinor!=null?"par mois":"Gérez votre offre"}</span><Link prefetch href="/espace-pro/abonnement">Gérer mon offre →</Link></div><button type="button" className={styles.logout} onClick={()=>void logout()}><AppIcon name="door"/> Se déconnecter</button></div></aside><main className={`${styles.content} pa-pro-workspace-content`}>{children}</main></div></div>
}
