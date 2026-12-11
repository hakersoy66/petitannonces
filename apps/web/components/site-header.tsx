"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppIcon, type AppIconName } from "./app-icon";
import { HomeThemeButton } from "./demo-home-client";
import { HomeV2Search } from "./home-v2-search";
import { lockBodyScroll } from "../lib/body-scroll-lock";
import { navigateApp } from "../lib/app-navigation";
import noticeStyles from "./recel-notice.module.css";

type Category={id:string;name:string;slug:string;domain:string;children?:Category[]};
type HomeNotice={enabled:boolean;revision:string;content:{title:string;message:string;links:{label:string;href:string}[]}};
type HeaderSummary={unreadConversations:number;pendingOffers:number;unreadNotifications:number};
type SearchSuggestion={type:"listing";label:string;value:string;id?:string;imageUrl?:string|null;priceMinor?:number|null;currency?:string|null;city?:string|null};
type PublicSiteConfig={siteName:string;tagline:string;logoUrl:string|null;mobileLogoUrl:string|null;accentColor:string;navigationCategorySlugs?:string[]};
function paletteLogo(url:string|null|undefined){if(url==="https://media.petitannonces.fr/site/branding/logo/b60ecd01-8295-4e6b-acfc-7015099bda8b.svg")return "/preview-palette-logo.svg?v=2";if(url==="https://media.petitannonces.fr/site/branding/mobileLogo/a9ac39cc-0391-437a-ab1c-cd619c38fd69.svg")return "/preview-palette-mobileLogo.svg?v=2";return url??undefined;}
function apiBase(){return (process.env.NEXT_PUBLIC_API_URL??"/api").replace(/\/$/,"");}
function formatSuggestionPrice(priceMinor?:number|null,currency?:string|null){if(priceMinor==null||!Number.isFinite(priceMinor))return null;try{return new Intl.NumberFormat("fr-FR",{style:"currency",currency:currency||"EUR",maximumFractionDigits:0}).format(priceMinor/100)}catch{return `${Math.round(priceMinor/100)} €`}}

function categoryIcon(category:Category):AppIconName{
 const slug=category.slug.toLowerCase();
 if(category.domain==="VEHICLE"||slug.includes("vehicule")||slug.includes("voiture"))return "car";
 if(category.domain==="REAL_ESTATE"||slug.includes("immobilier"))return "home";
 if(category.domain==="JOB"||slug.includes("emploi"))return "briefcase";
 if(category.domain==="SERVICE"||slug.includes("service"))return "tools";
 if(category.domain==="ANIMAL"||slug.includes("anim"))return "paw";
 if(slug.includes("vacance")||slug.includes("hotel")||slug.includes("gite"))return "calendar";
 if(slug.includes("high")||slug.includes("informat")||slug.includes("teleph"))return "laptop";
 if(slug.includes("maison")||slug.includes("jardin"))return "couch";
 if(slug.includes("mode"))return "shirt";
 if(slug.includes("sport"))return "football";
 if(slug.includes("enfant"))return "child";
 return "list";
}

function categoryHeaderLabel(pathname:string|null,categories:Category[]):"Immobilier"|"Automobile"|null{
 const slug=pathname?.match(/^\/categorie\/([^/?#]+)/)?.[1];
 if(!slug)return null;
 if(slug==="immobilier")return "Immobilier";
 if(slug==="vehicules"||slug==="voitures")return "Automobile";
 const find=(nodes:Category[]):Category|null=>{
  for(const node of nodes){
   if(node.slug===slug)return node;
   const nested=find(node.children??[]);
   if(nested)return nested;
  }
  return null;
 };
 const domain=find(categories)?.domain;
 return domain==="REAL_ESTATE"?"Immobilier":domain==="VEHICLE"?"Automobile":null;
}

function categoryAdvice(category:Category){
 const slug=category.slug.toLowerCase();
 if(category.domain==="VEHICLE"||slug.includes("vehicule"))return{
  safety:"Vérifiez l’identité du vendeur, les documents du véhicule et la cohérence de l’immatriculation avant tout paiement.",
  tip:"Demandez l’historique d’entretien, contrôlez le kilométrage et privilégiez un essai avant de conclure."
 };
 if(category.domain==="REAL_ESTATE"||slug.includes("immobilier"))return{
  safety:"Visitez le bien, vérifiez l’identité du propriétaire ou de l’agence et ne versez jamais d’acompte avant les contrôles nécessaires.",
  tip:"Comparez le DPE, les charges, la surface et la localisation avant de prendre votre décision."
 };
 if(slug.includes("vacance"))return{
  safety:"Vérifiez l’identité de l’hôte, l’adresse de l’hébergement et les conditions d’annulation avant de confirmer votre séjour.",
  tip:"Comparez les dates disponibles, la capacité, les équipements et le tarif par nuit avant de contacter l’hôte."
 };
 if(slug.includes("high")||slug.includes("informat")||slug.includes("teleph"))return{
  safety:"Contrôlez le numéro de série ou l’IMEI et évitez les paiements hors plateforme pour un appareil que vous n’avez pas vérifié.",
  tip:"Testez l’écran, la batterie, les ports, les caméras et demandez la facture quand elle est disponible."
 };
 if(slug.includes("mode"))return{
  safety:"Méfiez-vous des contrefaçons et demandez des photos détaillées des étiquettes, coutures et références pour les articles de marque.",
  tip:"Vérifiez les mesures, l’état réel, la matière et les éventuels défauts avant l’achat."
 };
 if(category.domain==="ANIMAL"||slug.includes("anim"))return{
  safety:"Vérifiez l’identité du cédant, les documents obligatoires et les conditions de vie de l’animal avant toute transaction.",
  tip:"Posez des questions sur l’âge, la santé, l’identification, les vaccins et les habitudes de l’animal."
 };
 if(category.domain==="JOB"||slug.includes("emploi"))return{
  safety:"Ne payez jamais pour obtenir un emploi et ne transmettez pas de documents sensibles avant d’avoir vérifié l’employeur.",
  tip:"Contrôlez l’entreprise, le type de contrat, la rémunération, le lieu et les horaires proposés."
 };
 if(category.domain==="SERVICE"||slug.includes("service"))return{
  safety:"Demandez l’identité et les références du prestataire et clarifiez le prix avant le début de la prestation.",
  tip:"Définissez précisément le périmètre, le délai, le matériel inclus et les conditions d’annulation."
 };
 if(slug.includes("maison")||slug.includes("jardin"))return{
  safety:"Pour les objets volumineux, vérifiez l’état sur place et organisez une remise dans un lieu adapté et sûr.",
  tip:"Demandez les dimensions exactes, l’état, les accessoires inclus et les conditions de transport."
 };
 if(slug.includes("enfant"))return{
  safety:"Pour les équipements bébé, vérifiez les rappels produits, l’état des fixations et l’absence de pièces endommagées.",
  tip:"Contrôlez l’âge recommandé, les dimensions et la compatibilité avant l’achat."
 };
 return{
  safety:"Conservez vos échanges sur Petit Annonces et restez vigilant face aux demandes urgentes ou aux paiements inhabituels.",
  tip:"Comparez plusieurs annonces, demandez des photos supplémentaires et vérifiez les détails avant de vous engager."
 };
}

const CATEGORY_PRIORITY=["vehicules","immobilier","vacances","high-tech","mode","emploi","maison-jardin","services","enfants-bebe","animaux"] as const;
const DEFAULT_BRAND:PublicSiteConfig={siteName:"Petit Annonces",tagline:"",logoUrl:null,mobileLogoUrl:null,accentColor:"#2563eb",navigationCategorySlugs:[...CATEGORY_PRIORITY]};
type HeaderAccountCache={authenticated:boolean;kind:"PARTICULIER"|"PROFESSIONNEL"|null;avatarUrl:string|null;name:string};
let headerBrandCache:PublicSiteConfig|null=null;
let headerAccountCache:HeaderAccountCache|null=null;
let headerSummaryCache:HeaderSummary|null=null;
let headerCategoriesCache:Category[]|null=null;
function sortCategories(categories:Category[],priority:readonly string[]=CATEGORY_PRIORITY){
 const rank=new Map<string,number>(priority.map((slug,index)=>[slug,index]));
 return [...categories].sort((a,b)=>{
  const ar=rank.has(a.slug)?rank.get(a.slug)!:999; const br=rank.has(b.slug)?rank.get(b.slug)!:999;
  if(ar!==br)return ar-br; return a.name.localeCompare(b.name,"fr");
 });
}

export function SiteHeader({initialBrand,initialCategories}:{initialBrand?:PublicSiteConfig;initialCategories?:Category[]}={}){
 const router=useRouter();
 const pathname=usePathname();
 const [authenticated,setAuthenticated]=useState(headerAccountCache?.authenticated??false);
 const [accountKind,setAccountKind]=useState<"PARTICULIER"|"PROFESSIONNEL"|null>(headerAccountCache?.kind??null);
 const [accountAvatarUrl,setAccountAvatarUrl]=useState<string|null>(headerAccountCache?.avatarUrl??null);
 const [accountName,setAccountName]=useState(headerAccountCache?.name??"Mon compte");
 const [brand,setBrand]=useState<PublicSiteConfig>(initialBrand??headerBrandCache??DEFAULT_BRAND);
 const [brandResolved,setBrandResolved]=useState(Boolean(initialBrand??headerBrandCache));
 const [summary,setSummary]=useState<HeaderSummary>(headerSummaryCache??{unreadConversations:0,pendingOffers:0,unreadNotifications:0});
 const [categories,setCategories]=useState<Category[]>(initialCategories??headerCategoriesCache??[]);
 const [activeCategoryId,setActiveCategoryId]=useState<string|null>(null);
 const [searchQuery,setSearchQuery]=useState("");
 const [searching,setSearching]=useState(false);
 const [searchSuggestions,setSearchSuggestions]=useState<SearchSuggestion[]>([]);
 const [searchSuggestionsOpen,setSearchSuggestionsOpen]=useState(false);
 const [searchSuggestionsLoading,setSearchSuggestionsLoading]=useState(false);
 const [mobileAccountOpen,setMobileAccountOpen]=useState(false);
 const [recelNoticeVisible,setRecelNoticeVisible]=useState(true);
 const [homeNotice,setHomeNotice]=useState<HomeNotice|null>(null);
 const hiddenRevision=useRef<string|null>(null);
 const [headerPinned,setHeaderPinned]=useState(false);
 const [headerPinnedHeight,setHeaderPinnedHeight]=useState(0);
 const stickyAnchorRef=useRef<HTMLSpanElement|null>(null);
 const stickyHeaderRef=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  if(pathname!=="/"){setHomeNotice(null);return}
  let alive=true;let controller:AbortController|undefined;
  async function refresh(){controller?.abort();const next=new AbortController();controller=next;try{const r=await fetch(`${apiBase()}/public/recel-notice`,{cache:"no-store",signal:next.signal});if(!r.ok)throw Error();const d=await r.json() as HomeNotice;if(!d.content||typeof d.revision!=="string")throw Error();if(alive&&!next.signal.aborted){let hidden=hiddenRevision.current===d.revision;try{hidden=hidden||Number(window.localStorage.getItem("pa_recel_notice_hidden_until_"+d.revision)??0)>Date.now()}catch{}setRecelNoticeVisible(!hidden);setHomeNotice(d)}}catch{if(alive&&!next.signal.aborted)setHomeNotice(null)}}
  void refresh();window.addEventListener("focus",refresh);const interval=window.setInterval(refresh,60000);
  return()=>{alive=false;controller?.abort();window.removeEventListener("focus",refresh);window.clearInterval(interval)};
 },[pathname]);
 const closeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const openTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const suggestionTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const searchFormRef=useRef<HTMLFormElement|null>(null);
 useEffect(()=>{
  const anchor=stickyAnchorRef.current;
  const header=stickyHeaderRef.current;
  if(!anchor||!header)return;
  let frame=0;
  const sync=()=>{
   const shouldPin=anchor.getBoundingClientRect().top < -1;
   if(shouldPin){
    const measuredHeight=header.offsetHeight;
    setHeaderPinnedHeight(previous=>previous===measuredHeight?previous:measuredHeight);
   }
   setHeaderPinned(previous=>previous===shouldPin?previous:shouldPin);
  };
  const schedule=()=>{
   if(frame)return;
   frame=window.requestAnimationFrame(()=>{frame=0;sync()});
  };
  const observer=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(schedule):null;
  observer?.observe(anchor);
  const resizeObserver=typeof ResizeObserver!=="undefined"?new ResizeObserver(schedule):null;
  resizeObserver?.observe(header);
  window.addEventListener("scroll",schedule,{passive:true});
  document.addEventListener("scroll",schedule,true);
  window.addEventListener("resize",schedule);
  schedule();
  return()=>{
   observer?.disconnect();
   resizeObserver?.disconnect();
   window.removeEventListener("scroll",schedule);
   document.removeEventListener("scroll",schedule,true);
   window.removeEventListener("resize",schedule);
   if(frame)window.cancelAnimationFrame(frame);
  };
 },[pathname,recelNoticeVisible,homeNotice?.enabled,homeNotice?.revision]);
 useEffect(()=>{
  if(initialBrand){headerBrandCache=initialBrand;setBrandResolved(true);if(initialBrand.accentColor)document.documentElement.style.setProperty("--primary",initialBrand.accentColor.toLowerCase()==="#5b4cf0"?"#2563eb":initialBrand.accentColor);return;}
  let mounted=true;
  fetch(`${apiBase()}/public/site-config`).then(async r=>{if(r.ok&&mounted){const p=await r.json() as {site:PublicSiteConfig};headerBrandCache=p.site;setBrand(p.site);setBrandResolved(true);if(p.site.accentColor)document.documentElement.style.setProperty("--primary",p.site.accentColor.toLowerCase()==="#5b4cf0"?"#2563eb":p.site.accentColor)}else if(mounted)setBrandResolved(true)}).catch(()=>{if(mounted)setBrandResolved(true)});
  return()=>{mounted=false};
 },[initialBrand]);
 useEffect(()=>{
  function onKey(event:KeyboardEvent){if(event.key==="Escape"){setMobileAccountOpen(false);setSearchSuggestionsOpen(false)}}
  function onMobileAccountToggle(){setMobileAccountOpen(v=>!v)}
  function onPointerDown(event:PointerEvent){if(searchFormRef.current&&!searchFormRef.current.contains(event.target as Node))setSearchSuggestionsOpen(false)}
  window.addEventListener("keydown",onKey);
  window.addEventListener("pointerdown",onPointerDown);
  window.addEventListener("pa:toggle-mobile-account",onMobileAccountToggle);
  return()=>{window.removeEventListener("keydown",onKey);window.removeEventListener("pointerdown",onPointerDown);window.removeEventListener("pa:toggle-mobile-account",onMobileAccountToggle)};
 },[]);
 useEffect(()=>{
  if(!mobileAccountOpen)return;
  const unlock=lockBodyScroll();
  return()=>unlock();
 },[mobileAccountOpen]);
 useEffect(()=>{setMobileAccountOpen(false)},[pathname]);
 useEffect(()=>{
  const query=searchQuery.trim();
  if(suggestionTimer.current)clearTimeout(suggestionTimer.current);
  if(query.length<2){setSearchSuggestions([]);setSearchSuggestionsOpen(false);setSearchSuggestionsLoading(false);return;}
  let cancelled=false;
  setSearchSuggestionsLoading(true);
  suggestionTimer.current=setTimeout(async()=>{
   try{
    const response=await fetch(`${apiBase()}/search/autocomplete?q=${encodeURIComponent(query)}`,{cache:"no-store"});
    const payload=response.ok?await response.json() as {suggestions?:SearchSuggestion[]}:null;
    if(cancelled)return;
    const listings=(payload?.suggestions??[]).filter((item):item is SearchSuggestion=>item.type==="listing").slice(0,6);
    setSearchSuggestions(listings);setSearchSuggestionsOpen(true);
   }catch{if(!cancelled){setSearchSuggestions([]);setSearchSuggestionsOpen(true)}}finally{if(!cancelled)setSearchSuggestionsLoading(false)}
  },250);
  return()=>{cancelled=true;if(suggestionTimer.current)clearTimeout(suggestionTimer.current)};
 },[searchQuery]);
 useEffect(()=>{const sync=(event:Event)=>{const count=Number((event as CustomEvent<number>).detail);if(Number.isFinite(count))setSummary(v=>{const next={...v,unreadNotifications:Math.max(0,count)};headerSummaryCache=next;return next})};window.addEventListener("pa:notification-count",sync);return()=>window.removeEventListener("pa:notification-count",sync)},[]);
 useEffect(()=>{const sync=(event:Event)=>{const detail=(event as CustomEvent<Partial<HeaderSummary>>).detail;if(!detail||typeof detail!=="object")return;setSummary(v=>{const next={...v,...detail,unreadConversations:Math.max(0,Number(detail.unreadConversations??v.unreadConversations)),pendingOffers:Math.max(0,Number(detail.pendingOffers??v.pendingOffers)),unreadNotifications:Math.max(0,Number(detail.unreadNotifications??v.unreadNotifications))};headerSummaryCache=next;return next})};window.addEventListener("pa:message-summary",sync);return()=>window.removeEventListener("pa:message-summary",sync)},[]);
 useEffect(()=>{
  let active=true;
  if(initialCategories?.length)headerCategoriesCache=initialCategories;
  const categoriesRequest=initialCategories?.length?Promise.resolve<Response|null>(null):fetch(`${apiBase()}/categories/tree`);
  Promise.allSettled([
   fetch(`${apiBase()}/auth/me`,{credentials:"include"}),
   categoriesRequest,
  ]).then(async results=>{
   if(!active)return;
   const me=results[0],cats=results[1];
   if(me.status==="fulfilled"&&me.value.ok){
    const payload=await me.value.json() as {user?:{kind?:"PARTICULIER"|"PROFESSIONNEL";email?:string;profile?:{avatarUrl?:string|null;displayName?:string|null}}};
    const nextAccount:HeaderAccountCache={authenticated:true,kind:payload.user?.kind??null,avatarUrl:payload.user?.profile?.avatarUrl??null,name:payload.user?.profile?.displayName?.trim()||payload.user?.email?.split("@")[0]||"Mon compte"};
    headerAccountCache=nextAccount;setAuthenticated(true);setAccountKind(nextAccount.kind);setAccountAvatarUrl(nextAccount.avatarUrl);setAccountName(nextAccount.name);
    const sum=await fetch(`${apiBase()}/account/message-summary`,{credentials:"include"}).catch(()=>null);
    if(active&&sum?.ok){const nextSummary=await sum.json() as HeaderSummary;headerSummaryCache=nextSummary;setSummary(nextSummary)}
   }else if(me.status==="fulfilled"&&me.value.status===401){
    headerAccountCache={authenticated:false,kind:null,avatarUrl:null,name:"Mon compte"};setAuthenticated(false);setAccountKind(null);setAccountAvatarUrl(null);setAccountName("Mon compte");
   }
   if(cats.status==="fulfilled"&&cats.value?.ok){const payload=await cats.value.json() as {categories:Category[]};headerCategoriesCache=payload.categories??[];setCategories(headerCategoriesCache)}
  }).catch(()=>{});
  return()=>{active=false;if(closeTimer.current)clearTimeout(closeTimer.current);if(openTimer.current)clearTimeout(openTimer.current)};
 },[]);
 function openCategory(id:string){if(closeTimer.current)clearTimeout(closeTimer.current);if(openTimer.current)clearTimeout(openTimer.current);setActiveCategoryId(id)}
 function scheduleCategoryOpen(id:string){if(closeTimer.current)clearTimeout(closeTimer.current);if(openTimer.current)clearTimeout(openTimer.current);openTimer.current=setTimeout(()=>setActiveCategoryId(id),500)}
 function delayedClose(){if(openTimer.current)clearTimeout(openTimer.current);closeTimer.current=setTimeout(()=>setActiveCategoryId(null),180)}
 async function submitAiSearch(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setSearchSuggestionsOpen(false);const query=searchQuery.trim();if(!query){navigateApp(router,"/recherche");return}setSearching(true);
  try{const response=await fetch(`${apiBase()}/search/ai`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query})});if(!response.ok)throw new Error();const payload=await response.json() as {params?:Record<string,string|number>};const params=new URLSearchParams();for(const[key,value]of Object.entries(payload.params??{}))params.set(key,String(value));if(!params.size)params.set("q",query);navigateApp(router,`/recherche?${params.toString()}`);}catch{navigateApp(router,`/recherche?q=${encodeURIComponent(query)}`);}finally{setSearching(false)}
 }
 async function logout(){try{await fetch(`${apiBase()}/auth/logout`,{method:"POST",credentials:"include"})}finally{headerAccountCache={authenticated:false,kind:null,avatarUrl:null,name:"Mon compte"};headerSummaryCache={unreadConversations:0,pendingOffers:0,unreadNotifications:0};setAuthenticated(false);setAccountKind(null);setAccountAvatarUrl(null);setAccountName("Mon compte");navigateApp(router,"/",{replace:true})}}
 const navigationPriority=(brand.navigationCategorySlugs?.length?brand.navigationCategorySlugs:[...CATEGORY_PRIORITY]);
 const orderedCategories=sortCategories(categories,navigationPriority);
 const prioritySet=new Set<string>(navigationPriority);
 const visibleCategories=navigationPriority.map(slug=>orderedCategories.find(category=>category.slug===slug)).filter((category): category is Category=>Boolean(category));
 const moreCategories=orderedCategories.filter(category=>!prioritySet.has(category.slug));
 const moreOpen=activeCategoryId==="__more__";
 const activeCategory=moreOpen?null:(categories.find(category=>category.id===activeCategoryId)??null);
 const advice=activeCategory?categoryAdvice(activeCategory):null;
 const headerCategory=categoryHeaderLabel(pathname,categories);
 return <>{pathname==="/"&&homeNotice?.enabled&&recelNoticeVisible&&<aside className={noticeStyles.notice} aria-label="Annonce Petit Annonces">
  <div className={noticeStyles.inner}>
   <p>{homeNotice.content.title&&<strong>{homeNotice.content.title}</strong>}{homeNotice.content.message&&<> {homeNotice.content.message}</>}{homeNotice.content.links.map((link,index)=><span key={index}>{index===0?" ":" et "}<a href={link.href}>{link.label}</a></span>)}</p>
   <button type="button" onClick={()=>{setRecelNoticeVisible(false);hiddenRevision.current=homeNotice.revision;try{window.localStorage.setItem("pa_recel_notice_hidden_until_"+homeNotice.revision,String(Date.now()+7*24*60*60*1000))}catch{}}} aria-label="Fermer cet avertissement"><AppIcon name="xmark"/></button>
  </div>
 </aside>}<span ref={stickyAnchorRef} className={noticeStyles.anchor} aria-hidden="true"/><header ref={stickyHeaderRef} className="site-header pa-common-header" data-home={pathname==="/"?"true":"false"} data-pinned={headerPinned?"true":"false"}>
<div className="fullheader"><div className="header-strip"><span>La marketplace près de chez vous</span><div><a href="https://petitannonces.be/">Belgique ↗</a><a href="/assistance">Centre d’aide</a></div></div><div className="top"><a className="brand" href="/" aria-label={brand.siteName+", accueil"}>{brand.logoUrl?<picture><source media="(max-width: 720px)" srcSet={paletteLogo(brand.mobileLogoUrl??brand.logoUrl)}/><img className="original-header-logo" src={paletteLogo(brand.logoUrl)} alt={brand.siteName}/></picture>:<strong>{brand.siteName}</strong>}</a><HomeV2Search/><nav className="nav" aria-label="Navigation principale"><HomeThemeButton/><a className="nav-icon" title="Favoris" aria-label="Favoris" href={authenticated?"/mon-compte/favoris":"/connexion?next=%2Fmon-compte%2Ffavoris"}><AppIcon name="heart"/></a><a className="nav-icon chrome-desktop-only" title="Messages" aria-label="Messages" href={authenticated?"/messages":"/connexion?next=%2Fmessages"}><AppIcon name="comments"/> {authenticated&&summary.unreadConversations>0&&<b>{summary.unreadConversations}</b>}</a><a className="nav-icon nav-notification" title="Notifications" href={authenticated?"/mon-compte/notifications":"/connexion?next=%2Fmon-compte%2Fnotifications"} aria-label="Notifications"><AppIcon name="bell"/>{authenticated&&summary.unreadNotifications>0&&<b>{summary.unreadNotifications}</b>}</a><a className="nav-icon chrome-desktop-only" title="Mon compte" aria-label="Mon compte" href={authenticated?(accountKind==="PROFESSIONNEL"?"/espace-pro":"/mon-compte"):"/connexion"}><AppIcon name="user"/></a><a className="chrome-post chrome-desktop-only" href="/deposer-une-annonce" aria-label="Déposer une annonce"><AppIcon name="plus"/> <span className="nav-post-label">Déposer une annonce</span></a></nav></div></div>
  </header>{headerPinned&&<div className="pa-common-header-spacer" aria-hidden="true" style={{height:headerPinnedHeight}}/>}
  {authenticated&&<><button type="button" className={`mobile-account-backdrop ${mobileAccountOpen?"is-open":""}`} aria-label="Fermer le menu du compte" onClick={()=>setMobileAccountOpen(false)}/><aside className={`mobile-account-drawer ${mobileAccountOpen?"is-open":""}`} aria-hidden={!mobileAccountOpen} data-no-pull-refresh>
   <div className="mobile-account-drawer-head"><div className="mobile-account-identity"><span className={`mobile-account-avatar${accountAvatarUrl?" has-avatar":""}`}>{accountAvatarUrl?<img src={accountAvatarUrl} alt={`Photo de ${accountName}`}/>:<AppIcon name="user"/>}</span><div><small>{accountKind==="PROFESSIONNEL"?"Compte professionnel":"Mon espace"}</small><strong>{accountName}</strong></div></div><button type="button" aria-label="Fermer" onClick={()=>setMobileAccountOpen(false)}>×</button></div>
   <nav aria-label="Navigation du compte">
    {accountKind==="PROFESSIONNEL"&&<a href="/mon-compte?mode=particulier" className="mobile-account-switch"><AppIcon name="user"/><span>Espace particulier</span><AppIcon name="chevron-right"/></a>}
    <span className="mobile-account-section-title">Au quotidien</span>
    <a href={accountKind==="PROFESSIONNEL"?"/espace-pro":"/mon-compte"}><AppIcon name="home"/><span>{accountKind==="PROFESSIONNEL"?"Tableau de bord Pro":"Mon compte"}</span></a>
    <a href={accountKind==="PROFESSIONNEL"?"/espace-pro/annonces":"/mon-compte/annonces"}><AppIcon name="list"/><span>Mes annonces</span></a>
    <a href={accountKind==="PROFESSIONNEL"?"/espace-pro/messages":"/messages"}><AppIcon name="comments"/><span>Messages</span>{summary.unreadConversations>0&&<b>{summary.unreadConversations>99?"99+":summary.unreadConversations}</b>}</a>
    <a href="/mon-compte/notifications"><AppIcon name="bell"/><span>Notifications</span>{summary.unreadNotifications>0&&<b>{summary.unreadNotifications>99?"99+":summary.unreadNotifications}</b>}</a>
    <a href="/mon-compte/favoris"><AppIcon name="heart"/><span>Favoris</span></a>
    <a href="/commandes"><AppIcon name="credit-card"/><span>Achats & ventes</span></a>
    <span className="mobile-account-section-title">Activité et services</span>
    <a href="/mon-compte/decouvrir"><AppIcon name="search"/><span>À découvrir</span></a>
    <a href="/mon-compte/suivis"><AppIcon name="bell"/><span>Comptes suivis</span></a>
    <a href="/mon-compte/reservations"><AppIcon name="calendar"/><span>Réservations</span></a>
    <a href="/mon-compte/fidelite"><AppIcon name="star"/><span>Fidélité & avantages</span></a>
    <a href="/mon-compte/activite"><AppIcon name="gauge"/><span>Mon activité</span></a>
    <a href="/mon-compte/reputation"><AppIcon name="star"/><span>Réputation & badges</span></a>
    <a href="/mon-compte/portefeuille"><AppIcon name="wallet"/><span>Crédit Petit Annonces</span></a>
    <a href="/parrainage"><AppIcon name="handshake"/><span>Parrainage · gagnez 5 €</span></a>
    <a href="/mon-compte/paiements"><AppIcon name="credit-card"/><span>IBAN & versements</span></a>
    <a href="/assistance"><AppIcon name="comments"/><span>Support & assistance</span></a>
    {accountKind!=="PROFESSIONNEL"&&<a className="mobile-account-pro-cta" href="/professionnels"><AppIcon name="briefcase"/><span><strong>Passer en compte Pro</strong><small>Découvrez les outils pour professionnels</small></span><AppIcon name="chevron-right"/></a>}
    <span className="mobile-account-section-title">Profil et paramètres</span>
    <a href="/mon-compte/profil"><AppIcon name="user-shield"/><span>Profil & vérification</span></a>
    <a href="/mon-compte/adresses"><AppIcon name="location"/><span>Adresses</span></a>
    <a href="/mon-compte/recherches"><AppIcon name="search"/><span>Recherches enregistrées</span></a>
    <a href="/mon-compte/securite"><AppIcon name="shield"/><span>Sécurité</span></a>
    <a href="/mon-compte/parametres"><AppIcon name="gears"/><span>Paramètres</span></a>
    {accountKind==="PROFESSIONNEL"&&<><span className="mobile-account-section-title">Outils professionnels</span><a href="/espace-pro/ventes"><AppIcon name="credit-card"/><span>Ventes</span></a><a href="/espace-pro/visibilite"><AppIcon name="sparkles"/><span>Visibilité</span></a><a href="/espace-pro/boutiques"><AppIcon name="store"/><span>Mes boutiques</span></a><a href="/espace-pro/analytics"><AppIcon name="gauge"/><span>Analytics</span></a><a href="/espace-pro/abonnement"><AppIcon name="briefcase"/><span>Abonnement</span></a><a href="/espace-pro/entreprise"><AppIcon name="user-shield"/><span>Entreprise & profil</span></a></>}
   </nav>
   <button type="button" className="mobile-account-logout" onClick={()=>void logout()}><AppIcon name="door"/><span>Se déconnecter</span></button>
  </aside></>}
 </>;
}
