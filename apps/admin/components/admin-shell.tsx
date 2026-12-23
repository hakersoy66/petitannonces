"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {AdminAlertBell,AdminAlertProvider} from "./admin-alert-center";
import { AdminIcon, type AdminIconName } from "./admin-icon";
import { visibleAdminGroups, adminNavigationSearchRank, adminMobileShortcuts } from "../lib/admin-navigation";

type User={email:string;name:string;roles:string[]};
type Brand={siteName:string;logoUrl:string|null};
type NavItem=[AdminIconName,string,string];
type NavGroup={label:string;items:NavItem[]};
const mobileLabels: Record<string,string> = {
 "/":"Accueil","/finance/wallets":"Crédits","/hbx-bookings":"Réservations",
 "/growth":"Croissance","/commercial":"Campagnes","/dsa":"Signalements","/inspection":"Contrôles",
 "/inbox":"E-mails","/alerts":"Alertes","/tasks":"Tâches",
};
function activePath(path:string,href:string){return href==="/"?path==="/":path===href||path.startsWith(href+"/")}
export function AdminShell({user,children}:{user:User;children:React.ReactNode}){
 const path=usePathname();const menuButtonRef=useRef<HTMLButtonElement>(null);const sidebarRef=useRef<HTMLElement>(null);
 const original=visibleAdminGroups(user.roles).flatMap(g=>g.items);
 const accessible=new Set(original.map(item=>item.href));
 const byHref=new Map(original.map(i=>[i.href,i]));
 const primaryRoutes=["/","/moderation","/listings","/users","/support","/professionals"];
 const primaryItems:NavItem[]=primaryRoutes.flatMap(h=>{const i=byHref.get(h);return i?[[i.icon,i.label,i.href] as NavItem]:[]});
 const groups:Array<[string,string[]]>=[
 ["Activité",["/alerts","/tasks","/performance","/analytics","/reports","/emploi-analytics"]],
 ["Clients & ventes",["/crm","/inbox","/finance","/finance/wallets","/hbx-bookings","/suppliers","/loyalty"]],
 ["Marketing",["/growth","/commercial","/influenceurs","/seo","/google-merchant"]],
 ["Sécurité",["/risk","/dsa","/blocked-users","/inspection","/security","/audit","/marketplace-health"]],
 ["Paramètres",["/content","/settings","/categories","/notifications","/integrations","/bulk","/mobile-ui"]],
 ["Outils avancés",["/tasks/automation","/intelligence-artificielle","/imports","/mobile-release","/commercial/black-friday","/system"]]
 ];
 const assigned=new Set([...primaryRoutes,...groups.flatMap(([,paths])=>paths)]);
 const displayedGroups:NavGroup[]=groups.map(([label,paths])=>({label,items:paths.flatMap(h=>{const i=byHref.get(h);return i?[[i.icon,i.label,i.href] as NavItem]:[]})})).filter(g=>g.items.length);
 const other=original.filter(i=>!assigned.has(i.href));if(other.length)displayedGroups.push({label:"Autres",items:other.map(i=>[i.icon,i.label,i.href])});
 const allItems=[...primaryItems,...displayedGroups.flatMap(g=>g.items)];
 const displayedMobileItems=adminMobileShortcuts(user.roles,accessible).flatMap(href=>{
  const item=byHref.get(href);
  return item?[[item.icon,mobileLabels[href]??item.label,href] as NavItem]:[];
 });
 const [query,setQuery]=useState("");const searchRef=useRef<HTMLInputElement>(null);const [expanded,setExpanded]=useState<string|null>(()=>displayedGroups.find(g=>g.items.some(([, ,href])=>activePath(path,href)))?.label??null);
 const[open,setOpen]=useState(false);const[logoutBusy,setLogoutBusy]=useState(false),[logoutError,setLogoutError]=useState(false);const[brand,setBrand]=useState<Brand>({siteName:"Petit Annonces",logoUrl:null});
 useEffect(()=>{let active=true;fetch("/api/public/site-config",{cache:"no-store"}).then(async r=>{if(r.ok&&active){const p=await r.json() as {site?:Partial<Brand>};setBrand({siteName:p.site?.siteName??"Petit Annonces",logoUrl:p.site?.logoUrl??null})}}).catch(()=>{});return()=>{active=false}},[]);
 useEffect(()=>{setOpen(false);setQuery("");const group=displayedGroups.find(g=>g.items.some(([, ,href])=>activePath(path,href)));setExpanded(group?.label??null)},[path]);
 useEffect(()=>{if(!open)return;const previous=document.body.style.overflow;document.body.style.overflow="hidden";const before=document.activeElement instanceof HTMLElement?document.activeElement:null;const sidebar=sidebarRef.current;const timer=window.setTimeout(()=>(document.activeElement===searchRef.current?null:sidebar?.querySelector<HTMLButtonElement>(".admin-sidebar-mobile-head button")?.focus()),50);const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();setOpen(false)}if(event.key==="Tab"&&sidebar){const items=Array.from(sidebar.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input:not([disabled])")).filter(e=>e.getClientRects().length>0);const first=items[0],last=items.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}}};const resize=()=>{if(window.innerWidth>860)setOpen(false)};window.addEventListener("resize",resize);window.addEventListener("keydown",onKey);return()=>{clearTimeout(timer);document.body.style.overflow=previous;window.removeEventListener("resize",resize);window.removeEventListener("keydown",onKey);if(window.innerWidth<=860)(before?.isConnected?before:menuButtonRef.current)?.focus()}},[open]);

 useEffect(()=>{function keyboard(e:KeyboardEvent){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();if(window.innerWidth<=860)setOpen(true);requestAnimationFrame(()=>searchRef.current?.focus())}}window.addEventListener("keydown",keyboard);return()=>window.removeEventListener("keydown",keyboard)},[]);
 async function logout(){setLogoutBusy(true);setLogoutError(false);try{const response=await fetch("/api/auth/logout",{method:"POST",credentials:"include"});if(!response.ok&&response.status!==401)throw Error();location.replace("/connexion")}catch{setLogoutError(true);setLogoutBusy(false)}}
 const current=allItems.filter(([, ,href])=>activePath(path,href)).sort((a,b)=>b[2].length-a[2].length)[0];
 const currentGroup=displayedGroups.find(g=>g.items.some(([, ,href])=>href===current?.[2]))?.label??"Gestion";
 const searching=Boolean(query.trim());
 const searchResults=allItems.map(item=>{
  const [,label,href]=item;
  const section=displayedGroups.find(group=>group.items.some(route=>route[2]===href))?.label??"Gestion quotidienne";
  return {item,score:adminNavigationSearchRank(label,href,section,query)};
 }).filter(result=>result.score>0).sort((a,b)=>b.score-a.score).map(result=>result.item);
 return <AdminAlertProvider><div className="admin-app admin-redesign"><a className="admin-skip-link" href="#admin-main-content">Aller au contenu</a>
  {open&&<button type="button" aria-label="Fermer le menu" className="admin-overlay" onClick={()=>setOpen(false)}/>}
  <aside ref={sidebarRef} id="admin-sidebar-navigation" className={`admin-sidebar ${open?"open":""}`} aria-label="Navigation administration">
   <div className="admin-sidebar-mobile-head"><span>Navigation</span><button type="button" aria-label="Fermer le menu" onClick={()=>setOpen(false)}>×</button></div>
   <a className="admin-brand" href="/">{brand.logoUrl?<span className="admin-brand-logo"><img src={brand.logoUrl} alt={brand.siteName}/></span>:<span className="admin-brand-mark">PA</span>}<span className="admin-brand-copy"><strong>{brand.siteName}</strong><span>Administration</span></span></a>
   <form className="admin-nav-search" role="search" aria-label="Rechercher dans l’administration" onSubmit={event=>{
    event.preventDefault();
    const first=searchResults[0];
    if(first)window.location.assign(first[2]);
   }}>
    <AdminIcon name="search"/>
    <input ref={searchRef} type="search" aria-label="Rechercher une rubrique" placeholder="Rechercher une rubrique…" aria-controls="admin-nav-results" value={query} onChange={e=>setQuery(e.target.value)}/>
    {query&&<button type="button" aria-label="Effacer la recherche" onClick={()=>{setQuery("");searchRef.current?.focus()}}>×</button>}
   </form>
   <div className="admin-nav-scroll admin-simple-nav">
    {searching?<nav id="admin-nav-results" className="admin-nav" aria-label="Résultats de navigation">
     <p className="admin-nav-search-status" role="status">{searchResults.length===0?"Aucune rubrique trouvée.":searchResults.length===1?"1 rubrique trouvée":`${searchResults.length} rubriques trouvées`}</p>
     {searchResults.map(([icon,label,href])=><a key={href} href={href} className={current?.[2]===href?"active":""} aria-current={current?.[2]===href?"page":undefined} onClick={()=>setOpen(false)}><span className="admin-nav-icon"><AdminIcon name={icon}/></span><span>{label}</span></a>)}
    </nav>:<>
     <nav className="admin-nav admin-primary-nav" aria-label="Gestion quotidienne">{primaryItems.map(([icon,label,href])=><a className={current?.[2]===href?"active":""} href={href} key={href} onClick={()=>setOpen(false)} aria-current={current?.[2]===href?"page":undefined}><span className="admin-nav-icon"><AdminIcon name={icon}/></span><span>{href==="/"?"Accueil":href==="/professionals"?"Professionnels":label}</span></a>)}</nav>
     {accessible.has("/users")&&<a href="/users#sms" onClick={()=>setOpen(false)} className="admin-sms-nav"><AdminIcon name="shield"/><span>Vérification SMS</span></a>}
     <div className="admin-menu-divider">AUTRES RUBRIQUES</div>
     {displayedGroups.map(group=>{const show=expanded===group.label;return <div className="admin-nav-group" key={group.label}><button type="button" className={currentGroup===group.label?"admin-nav-heading current":"admin-nav-heading"} aria-expanded={show} onClick={event=>{setExpanded(show?null:group.label);if(!show){const heading=event.currentTarget;requestAnimationFrame(()=>heading.scrollIntoView({block:"start",behavior:"smooth"}))}}}><span>{group.label}</span><b aria-hidden="true">{show?"⌄":"›"}</b></button>{show&&<nav className="admin-nav admin-subnav" aria-label={group.label}>{group.items.map(([icon,label,href])=><a className={current?.[2]===href?"active":""} href={href} key={href} onClick={()=>setOpen(false)} aria-current={current?.[2]===href?"page":undefined}><span className="admin-nav-icon"><AdminIcon name={icon}/></span><span>{label}</span></a>)}</nav>}</div>})}
    </>}
   </div>
   <div className="admin-sidebar-footer"><div className="admin-profile"><span className="admin-avatar">{user.name.slice(0,2).toUpperCase()}</span><span className="admin-profile-text"><strong>{user.name}</strong><small>{user.email}</small></span></div>{logoutError&&<p role="alert" className="admin-logout-error">Déconnexion impossible. Réessayez.</p>}<button type="button" className="admin-logout" disabled={logoutBusy} onClick={logout}><AdminIcon name="logout"/>{logoutBusy?"Déconnexion…":"Se déconnecter"}</button></div>
  </aside>
  <div className="admin-main"><header className="admin-topbar"><div className="admin-topbar-left"><button ref={menuButtonRef} type="button" className="admin-mobile-menu" aria-expanded={open} aria-controls="admin-sidebar-navigation" aria-label="Ouvrir le menu" onClick={()=>setOpen(true)}><AdminIcon name="menu"/></button><div className="admin-topbar-title"><small>{currentGroup??"Administration"}</small><strong>{current?.[1]??"Administration"}</strong></div></div><div className="admin-topbar-actions"><button type="button" className="admin-global-search" aria-label="Rechercher une rubrique" onClick={()=>{if(window.innerWidth<=860)setOpen(true);requestAnimationFrame(()=>searchRef.current?.focus())}}><AdminIcon name="search"/><span>Rechercher</span><kbd>Ctrl K</kbd></button><a href="https://petitannonces.fr" target="_blank" rel="noreferrer"><AdminIcon name="external"/><span>Voir le site</span></a><AdminAlertBell/>{accessible.has("/moderation")&&<a className="primary" href="/moderation"><AdminIcon name="shield"/><span>Modération</span></a>}</div></header><div id="admin-main-content" className="admin-content" tabIndex={-1}>{children}</div></div>
  <nav className="admin-mobile-bottom" style={{gridTemplateColumns:`repeat(${displayedMobileItems.length+1},minmax(0,1fr))`}} aria-label="Navigation rapide">{displayedMobileItems.map(([icon,label,href])=><a key={href} href={href} className={activePath(path,href)?"active":""} aria-current={activePath(path,href)?"page":undefined}><AdminIcon name={icon}/><span>{label}</span></a>)}<button type="button" className={open?"active":""} onClick={()=>setOpen(true)} aria-expanded={open} aria-controls="admin-sidebar-navigation" aria-label="Ouvrir toutes les rubriques"><AdminIcon name="menu"/><span>Plus</span></button></nav>
 </div></AdminAlertProvider>
}
