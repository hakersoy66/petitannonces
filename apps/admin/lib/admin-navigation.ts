import type { AdminIconName } from "../components/admin-icon";

export type AdminNavItem={icon:AdminIconName;label:string;href:string;roles?:readonly string[]};
export type AdminNavGroup={label:string;items:AdminNavItem[]};

const top=["SUPER_ADMIN","ADMIN"] as const;
const moderation=[...top,"MODERATOR","SUPPORT","COMPLIANCE"];
const marketing=[...top,"MARKETING"];
const finance=[...top,"FINANCE"];
const campaigns=[...top,"MARKETING","FINANCE"];
const operations=[...top,"SUPPORT","MODERATOR","COMPLIANCE"];
const notifications=[...top,"MARKETING","SUPPORT"];
const fulfillment=[...top,"MARKETING","COMPLIANCE"];

const originalGroups:AdminNavGroup[]=[
 {label:"Pilotage",items:[
  {icon:"dashboard",label:"Tableau de bord",href:"/"},
  {icon:"chart",label:"Pilotage & performance",href:"/performance",roles:top},
  {icon:"bell",label:"Centre de notifications",href:"/alerts"},
  {icon:"list",label:"Tâches administratives",href:"/tasks"},
  {icon:"settings",label:"Automatisation",href:"/tasks/automation",roles:top},
  {icon:"shield",label:"Modération",href:"/moderation",roles:moderation},
  {icon:"list",label:"Annonces",href:"/listings",roles:[...top,"MODERATOR","SUPPORT"]},
  {icon:"users",label:"Utilisateurs",href:"/users",roles:[...top,"SUPPORT","COMPLIANCE"]},
  {icon:"users",label:"Relations clients (CRM)",href:"/crm",roles:[...top,"SUPPORT"]},
  {icon:"growth",label:"Fidélité & récompenses",href:"/loyalty",roles:top},
  {icon:"list",label:"Opérations groupées",href:"/bulk",roles:top},
  {icon:"support",label:"Support",href:"/support",roles:[...top,"SUPPORT"]},
  {icon:"chart",label:"Analytics",href:"/analytics"},
  {icon:"chart",label:"Rapports de gestion",href:"/reports"},
 ]},
 {label:"Sécurité & conformité",items:[
  {icon:"shield",label:"Sécurité administrative",href:"/security",roles:top},
  {icon:"shield",label:"Signalements DSA",href:"/dsa",roles:[...top,"MODERATOR","COMPLIANCE"]},
  {icon:"users",label:"Utilisateurs bloqués",href:"/blocked-users",roles:moderation},
  {icon:"shield",label:"Centre de risque",href:"/risk",roles:moderation},
  {icon:"search",label:"Contrôle intelligent",href:"/inspection",roles:[...top,"MODERATOR","COMPLIANCE"]},
  {icon:"chart",label:"Santé de la marketplace",href:"/marketplace-health"},
  {icon:"list",label:"Santé des imports",href:"/imports",roles:[...top,"MARKETING","MODERATOR","SUPPORT"]},
 ]},
 {label:"Ventes & opérations",items:[
  {icon:"store",label:"Professionnels & vitrines",href:"/professionals",roles:[...top,"SUPPORT","COMPLIANCE"]},
  {icon:"wallet",label:"Finance",href:"/finance",roles:[...finance,"SUPPORT"]},
  {icon:"wallet",label:"Crédits des utilisateurs",href:"/finance/wallets",roles:finance},
  {icon:"briefcase",label:"Réservations HBX",href:"/hbx-bookings",roles:[...top,"SUPPORT","FINANCE"]},
  {icon:"store",label:"Fournisseurs & produits neufs",href:"/suppliers",roles:fulfillment},
  {icon:"bell",label:"Boîte e-mail",href:"/inbox",roles:[...top,"SUPPORT"]},
 ]},
 {label:"Marketing & croissance",items:[
  {icon:"growth",label:"Croissance",href:"/growth",roles:campaigns},
  {icon:"campaign",label:"Influenceurs & partenariats",href:"/influenceurs",roles:marketing},
  {icon:"search",label:"SEO & Google",href:"/seo",roles:marketing},
  {icon:"store",label:"Google Merchant",href:"/google-merchant",roles:marketing},
  {icon:"briefcase",label:"Suivi Emploi",href:"/emploi-analytics",roles:operations},
  {icon:"campaign",label:"Offres & campagnes",href:"/commercial",roles:campaigns},
  {icon:"campaign",label:"Black Friday",href:"/commercial/black-friday",roles:campaigns},
 ]},
 {label:"Configuration",items:[
  {icon:"categories",label:"Catégories",href:"/categories",roles:top},
  {icon:"content",label:"Navigation & contenu",href:"/content",roles:marketing},
  {icon:"bell",label:"E-mails & notifications",href:"/notifications",roles:notifications},
  {icon:"settings",label:"Site & Apparence",href:"/settings",roles:marketing},
  {icon:"plug",label:"Intégrations & API",href:"/integrations",roles:top},
  {icon:"settings",label:"Intelligence artificielle",href:"/intelligence-artificielle",roles:top},
  {icon:"server",label:"Interface application",href:"/mobile-ui",roles:["SUPER_ADMIN"]},
  {icon:"server",label:"Publication Android",href:"/mobile-release",roles:["SUPER_ADMIN"]},
  {icon:"server",label:"État du système",href:"/system",roles:top},
  {icon:"audit",label:"Journal admin",href:"/audit",roles:top},
 ]},
];

// Keep every original route and its access rules, while grouping by daily workflow.
const groupedRoutes:Array<[string,string[]]>=[
 ["Pilotage",["/","/performance","/alerts","/tasks"]],
 ["Annonces & utilisateurs",["/moderation","/listings","/users","/professionals","/crm","/support","/inbox","/bulk"]],
 ["Ventes & finances",["/finance","/finance/wallets","/hbx-bookings","/suppliers","/marketplace-health"]],
 ["Marketing & analyses",["/analytics","/reports","/growth","/loyalty","/seo","/google-merchant","/emploi-analytics","/commercial","/influenceurs"]],
 ["Sécurité & conformité",["/risk","/dsa","/blocked-users","/inspection","/security","/audit"]],
 ["Site & automatisation",["/content","/settings","/categories","/notifications","/integrations","/mobile-ui"]],
 ["Outils avancés",["/tasks/automation","/intelligence-artificielle","/imports","/mobile-release","/commercial/black-friday","/system"]],
];
const originalItems=originalGroups.flatMap(g=>g.items);const byHref=new Map(originalItems.map(i=>[i.href,i]));const grouped=new Set(groupedRoutes.flatMap(([,paths])=>paths));
export const adminNavGroups:AdminNavGroup[]=[...groupedRoutes.map(([label,paths])=>({label,items:paths.flatMap(href=>{const item=byHref.get(href);return item?[item]:[]})})),...originalGroups.map(g=>({...g,items:g.items.filter(i=>!grouped.has(i.href))})).filter(g=>g.items.length)];

export function visibleAdminGroups(userRoles:readonly string[]):AdminNavGroup[]{
 return adminNavGroups.map(group=>({...group,items:group.items.filter(item=>!item.roles||item.roles.some(role=>userRoles.includes(role)))})).filter(group=>group.items.length>0);
}
export function adminPathActive(path:string,href:string){return href==="/"?path==="/":path===href||path.startsWith(href+"/");}
export function adminCurrentItem(path:string,groups:AdminNavGroup[]):AdminNavItem|undefined{
 return groups.flatMap(group=>group.items).filter(item=>adminPathActive(path,item.href)).sort((a,b)=>b.href.length-a.href.length)[0];
}
export function adminSearchMatch(label:string,query:string):boolean{
 const normalize=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("fr").trim();
 return normalize(label).includes(normalize(query));
}

const searchAliases: Record<string, string> = {
 "/support":"ticket assistance aide",
 "/moderation":"validation approbation contenu",
 "/listings":"publication annonce brouillon",
 "/users":"comptes membres verification sms",
 "/finance":"paiements factures commandes remboursements",
 "/finance/wallets":"soldes portefeuilles credit",
 "/imports":"apify leboncoin facebook marketplace",
 "/settings":"logo filigrane apparence",
 "/dsa":"signalement contenu illicite",
};

function normalizeNavigation(value:string){
 return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("fr")
   .replace(/[^a-z0-9]+/g," ").trim();
}

export function adminNavigationSearchRank(label:string,href:string,section:string,query:string){
 const needle=normalizeNavigation(query);
 if(!needle)return 0;
 const name=normalizeNavigation(label);
 if(name===needle)return 4;
 if(name.startsWith(needle))return 3;
 if(name.includes(needle))return 2;
 const terms=normalizeNavigation(`${label} ${href} ${searchAliases[href]??""} ${section}`).split(" ");
 return needle.split(" ").every(part=>terms.some(term=>term.startsWith(part)))?1:0;
}

export function adminMobileShortcuts(userRoles:readonly string[], visibleHref:ReadonlySet<string>){
 const priorities=userRoles.some(role=>role==="SUPER_ADMIN"||role==="ADMIN")?["/moderation","/listings","/users"]
   :userRoles.includes("SUPPORT")?["/support","/inbox","/users"]
   :userRoles.includes("FINANCE")?["/finance","/finance/wallets","/hbx-bookings"]
   :userRoles.includes("MARKETING")?["/growth","/commercial","/analytics"]
   :userRoles.includes("COMPLIANCE")?["/dsa","/risk","/inspection"]
   :["/moderation","/listings","/tasks"];
 const order=["/",...priorities,"/alerts","/tasks"];
 return [...new Set(order)].filter(href=>visibleHref.has(href)).slice(0,4);
}
