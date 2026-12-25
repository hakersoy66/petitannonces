"use client";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import {AdminIcon,type AdminIconName} from "./admin-icon";
type AlertRecord={id:string;version:string;label:string;detail:string;href:string;urgent:boolean;caseId?:string|null;priceMinor?:number|null;currency?:string;city?:string|null;seller?:string;coverUrl?:string|null;createdAt?:string};
type Alert={key:string;count:number;urgent:number;records?:AlertRecord[]};
type Data={alerts:Alert[];total:number;generatedAt:string};
type ListingDetail={id:string;title:string|null;description:string|null;priceMinor:number|null;currency:string;city:string|null;postalCode:string|null;region:string|null;category:{id:string;name:string;slug:string;domain:string};attributes:{label:string;value:unknown}[];media:{id:string;url:string}[];reports:{id?:string;reason?:string;details?:string}[];seller:{id:string;email:string;name:string;memberSince:string;emailVerified:boolean;businessVerified:boolean;stats:{total:number;published:number;pending:number;suspended:number;sold:number;approved:number;rejected:number}}};
const items:Record<string,{title:string;description:string;href:string;icon:AdminIconName}>={task_due:{title:"Tâches à échéance",description:"Échéance dépassée ou dans la prochaine heure",href:"/tasks",icon:"clock"},listings:{title:"Annonces à valider",description:"En attente de modération",href:"/moderation",icon:"list"},reports:{title:"Signalements",description:"Signalements non clôturés",href:"/moderation",icon:"shield"},support:{title:"Support client",description:"Demandes ouvertes ou en attente interne",href:"/support",icon:"support"},payments:{title:"Paiements à vérifier",description:"Commandes impayées avec échec récent (24 h)",href:"/finance",icon:"credit-card"},disputes:{title:"Litiges ouverts",description:"Dossiers financiers non résolus",href:"/finance",icon:"warning"},emails:{title:"Échecs de livraison e-mail",description:"Échecs enregistrés dans les dernières 24 h",href:"/notifications",icon:"message"},risk:{title:"Comptes à risque élevé",description:"Profils actifs à examiner",href:"/risk",icon:"shield"}};
const rejectReasons=[["INCOMPLETE_INFORMATION","Informations incomplètes ou incohérentes"],["MISLEADING_CONTENT","Contenu trompeur ou ambigu"],["INSUFFICIENT_PHOTOS","Photos insuffisantes ou non conformes"],["PROHIBITED_CONTENT","Produit ou contenu non autorisé"],["DUPLICATE_LISTING","Annonce en double"],["OTHER","Autre motif"]] as const;
const rejectTemplates:Record<string,string>={INCOMPLETE_INFORMATION:"Certaines informations de l’annonce sont incomplètes ou incohérentes. Merci de les corriger avant de soumettre à nouveau l’annonce.",MISLEADING_CONTENT:"Le contenu de l’annonce peut prêter à confusion. Merci de reformuler les informations afin qu’elles décrivent clairement et fidèlement le bien ou le service proposé.",INSUFFICIENT_PHOTOS:"Les photos fournies ne permettent pas de vérifier correctement l’annonce. Merci d’ajouter des photos nettes et représentatives du bien proposé.",PROHIBITED_CONTENT:"Cette annonce contient un produit, un service ou un contenu qui ne peut pas être publié selon les règles de Petit Annonces.",DUPLICATE_LISTING:"Une annonce similaire existe déjà sur votre compte. Merci de conserver une seule annonce active pour le même bien ou service.",OTHER:"Merci de corriger les éléments indiqués avant de soumettre à nouveau votre annonce."};
function money(minor:number|null|undefined,currency="EUR"){if(minor==null)return "Prix non renseigné";return new Intl.NumberFormat("fr-FR",{style:"currency",currency,maximumFractionDigits:2}).format(minor/100)}
function dateTime(value?:string){if(!value)return "";return new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value))}
function readable(value:unknown){if(value==null||value==="")return "—";if(typeof value==="boolean")return value?"Oui":"Non";if(Array.isArray(value))return value.join(", ");if(typeof value==="object")return JSON.stringify(value);return String(value)}
function useAlertFeed(){const[data,setData]=useState<Data|null>(null),[error,setError]=useState(false),[busy,setBusy]=useState(true);
 useEffect(()=>{let active=true;let inFlight=false;async function refresh(){if(inFlight||document.hidden)return;inFlight=true;try{const r=await fetch("/api/admin/alerts",{credentials:"include",cache:"no-store"});if(!r.ok)throw Error();const v=await r.json();if(active){setData(v);setError(false)}}catch{if(active)setError(true)}finally{inFlight=false;if(active)setBusy(false)}}void refresh();const timer=window.setInterval(refresh,60000);document.addEventListener("visibilitychange",refresh);window.addEventListener("pa-admin-alert-refresh",refresh);return()=>{active=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("pa-admin-alert-refresh",refresh)}},[]);
 function removeAcknowledged(key:string,record:AlertRecord){setData(prev=>{if(!prev)return prev;const alerts=prev.alerts.map(a=>a.key===key&&a.records?.some(r=>r.id===record.id&&r.version===record.version)?{...a,count:Math.max(0,a.count-1),urgent:Math.max(0,a.urgent-Number(record.urgent)),records:a.records.filter(r=>r.id!==record.id||r.version!==record.version)}:a);return {...prev,alerts,total:alerts.reduce((n,a)=>n+a.count,0)}});window.dispatchEvent(new Event("pa-admin-alert-refresh"))}
 return {data,error,busy,removeAcknowledged};}
const AlertContext=createContext<ReturnType<typeof useAlertFeed>>({data:null,error:false,busy:true,removeAcknowledged:()=>{}});
export function AdminAlertProvider({children}:{children:ReactNode}){const feed=useAlertFeed();return <AlertContext.Provider value={feed}>{children}</AlertContext.Provider>}
function useAlerts(){return useContext(AlertContext)}
export function AdminAlertBell(){const {data,error}=useAlerts();return <a className="admin-alert-bell" href="/alerts" aria-label={data?`Centre de notifications, ${data.total} éléments à traiter`:"Centre de notifications"} title={error?"Actualisation indisponible":"Centre de notifications"}><AdminIcon name="bell"/>{data&&data.total>0&&<b aria-hidden="true">{data.total>99?"99+":data.total}</b>}</a>}

function ListingRow({record,onDone}:{record:AlertRecord;onDone:(record:AlertRecord,msg:string)=>void}){
 const [open,setOpen]=useState(false);
 const [mode,setMode]=useState<"view"|"edit"|"reject">("view");
 const [detail,setDetail]=useState<ListingDetail|null>(null);
 const [loading,setLoading]=useState(false);
 const [working,setWorking]=useState(false);
 const [localError,setLocalError]=useState("");
 const [saved,setSaved]=useState(false);
 const [form,setForm]=useState({title:"",description:"",price:"",city:"",postalCode:"",region:""});
 const [reason,setReason]=useState<string>("INCOMPLETE_INFORMATION");
 const [statement,setStatement]=useState("");
 async function loadDetail(){if(detail)return detail;setLoading(true);try{const r=await fetch(`/api/admin/moderation/listings/${encodeURIComponent(record.id)}`,{credentials:"include",cache:"no-store"});if(!r.ok)throw 0;const p=await r.json();const d=p.listing as ListingDetail;setDetail(d);setForm({title:d.title??"",description:d.description??"",price:d.priceMinor==null?"":String(d.priceMinor/100),city:d.city??"",postalCode:d.postalCode??"",region:d.region??""});return d}catch{setLocalError("Impossible de charger le détail de cette annonce.");return null}finally{setLoading(false)}}
 async function toggle(nextMode:"view"|"edit"|"reject"){if(open&&mode===nextMode){setOpen(false);return}setLocalError("");setSaved(false);if(nextMode==="reject"&&!statement)setStatement(rejectTemplates[reason]??"");setMode(nextMode);setOpen(true);await loadDetail()}
 async function decide(action:"publish"|"reject"){
  if(working)return;
  if(action==="publish"&&!window.confirm(`Publier « ${record.label} » après vérification ?`))return;
  if(action==="reject"&&statement.trim().length<10){setLocalError("Ajoutez une explication d’au moins 10 caractères pour le vendeur.");return}
  setWorking(true);setLocalError("");
  try{
   let r:Response;
   if(record.caseId){
    r=await fetch(`/api/admin/moderation/cases/${encodeURIComponent(record.caseId)}/decision`,{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(action==="publish"?{action:"NONE",reasonCode:"MANUAL_APPROVAL",statement:"Annonce vérifiée manuellement et approuvée pour publication."}:{action:"HIDE_LISTING",reasonCode:reason,statement:statement.trim()})});
   }else{
    r=await fetch(`/api/admin/listings/${encodeURIComponent(record.id)}/status`,{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(action==="publish"?{status:"PUBLISHED",reason:"Validation manuelle depuis le centre de notifications."}:{status:"SUSPENDED",reason:statement.trim()})});
   }
   if(!r.ok){if(r.status===423){setLocalError("Cette annonce animale nécessite d’abord la validation du certificat de cession (CDA). Ouvrez la modération pour la traiter.");}else if(r.status===409){setLocalError("Cette annonce a déjà été traitée. La liste va se mettre à jour.");window.dispatchEvent(new Event("pa-admin-alert-refresh"))}else{setLocalError("La décision n’a pas pu être enregistrée.")}return}
   onDone(record,action==="publish"?`« ${record.label} » a été publiée.`:`« ${record.label} » a été refusée.`);
  }catch{setLocalError("La décision n’a pas pu être enregistrée.")}finally{setWorking(false)}
 }
 async function saveEdit(){
  if(working||!detail)return;setWorking(true);setLocalError("");setSaved(false);
  try{
   const r=await fetch(`/api/admin/listings/${encodeURIComponent(record.id)}`,{method:"PATCH",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:form.title,description:form.description,price:form.price===""?null:Number(form.price),city:form.city||null,postalCode:form.postalCode||null,region:form.region||null,categoryId:detail.category.id})});
   if(!r.ok){const p=await r.json().catch(()=>({})) as {message?:string};setLocalError(p.message??"L’enregistrement a échoué. Vérifiez le titre (5 caractères min.) et la description (20 caractères min.).");return}
   setDetail({...detail,title:form.title,description:form.description,priceMinor:form.price===""?null:Math.round(Number(form.price)*100),city:form.city||null,postalCode:form.postalCode||null,region:form.region||null});
   setSaved(true);setMode("view");window.dispatchEvent(new Event("pa-admin-alert-refresh"));
  }catch{setLocalError("L’enregistrement a échoué.")}finally{setWorking(false)}
 }
 const meta=[money(record.priceMinor,record.currency??"EUR"),record.city,record.seller,record.createdAt?dateTime(record.createdAt):""].filter(Boolean).join(" · ");
 return <div className="admin-qrow">
  <div className="admin-qrow-top">
   {record.coverUrl?<img className="admin-qthumb" src={record.coverUrl} alt=""/>:<span className="admin-qthumb admin-qthumb-empty">PA</span>}
   <div className="admin-qrow-main"><strong>{record.label}</strong><small>{meta}</small></div>
   {record.urgent&&<span className="admin-qtag">Prioritaire</span>}
   <div className="admin-qactions">
    <button type="button" className="admin-btn" disabled={working} onClick={()=>void toggle("view")}>{open&&mode==="view"?"Fermer":"Contrôler"}</button>
    <button type="button" className="admin-btn" disabled={working} onClick={()=>void toggle("edit")}>Modifier</button>
    <button type="button" className="admin-btn success" disabled={working} onClick={()=>void decide("publish")}><AdminIcon name="check"/>{working?"Traitement…":"Publier"}</button>
    <button type="button" className="admin-btn danger" disabled={working} onClick={()=>void toggle("reject")}>Refuser</button>
   </div>
  </div>
  {open&&<div className="admin-qpanel">
   {loading&&<p role="status">Chargement du détail…</p>}
   {localError&&<p role="alert" className="admin-flash err">{localError}</p>}
   {saved&&<p role="status" className="admin-flash">Modifications enregistrées.</p>}
   {detail&&mode==="view"&&<>
    {detail.media.length>0&&<div className="admin-qphotos">{detail.media.map(m=><img key={m.id} src={m.url} alt=""/>)}</div>}
    <p className="admin-qdesc">{detail.description||"Aucune description."}</p>
    <div className="admin-qmeta"><span><b>Catégorie :</b> {detail.category.name}</span><span><b>Prix :</b> {money(detail.priceMinor,detail.currency)}</span><span><b>Lieu :</b> {[detail.postalCode,detail.city,detail.region].filter(Boolean).join(" ")||"Non renseigné"}</span></div>
    {detail.attributes.length>0&&<div className="admin-qattrs">{detail.attributes.map((a,i)=><span key={i}><b>{a.label} :</b> {readable(a.value)}</span>)}</div>}
    <div className="admin-qmeta"><span><b>Vendeur :</b> {detail.seller.name} ({detail.seller.email})</span><span>{detail.seller.emailVerified?"E-mail vérifié":"E-mail non vérifié"}{detail.seller.businessVerified?" · Entreprise vérifiée":""}</span><span>{detail.seller.stats.total} annonce(s) · {detail.seller.stats.approved} approuvée(s) · {detail.seller.stats.rejected} refusée(s)</span></div>
    {detail.reports.length>0&&<div className="admin-qreports"><b>Signalements actifs</b>{detail.reports.map((r,i)=><p key={String(r.id??i)}>{String(r.reason??"Signalement")} — {String(r.details??"Aucun détail")}</p>)}</div>}
    <div className="admin-qlinks"><a href="/moderation">Ouvrir dans la modération</a><a href={`/listings/${record.id}`}>Fiche annonce complète</a></div>
   </>}
   {detail&&mode==="edit"&&<div className="admin-qform">
    <label>Titre<input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} maxLength={120}/></label>
    <label>Description<textarea rows={6} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
    <div className="admin-qform-row">
     <label>Prix (€)<input inputMode="decimal" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} placeholder="Vide = prix non renseigné"/></label>
     <label>Ville<input value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label>
     <label>Code postal<input value={form.postalCode} onChange={e=>setForm({...form,postalCode:e.target.value})}/></label>
     <label>Région<input value={form.region} onChange={e=>setForm({...form,region:e.target.value})}/></label>
    </div>
    <div className="admin-qactions"><button type="button" className="admin-btn" disabled={working} onClick={()=>setMode("view")}>Annuler</button><button type="button" className="admin-btn success" disabled={working} onClick={()=>void saveEdit()}>{working?"Enregistrement…":"Enregistrer"}</button></div>
   </div>}
   {mode==="reject"&&<div className="admin-qform">
    <label>Motif du refus<select value={reason} onChange={e=>{setReason(e.target.value);setStatement(rejectTemplates[e.target.value]??"")}}>{rejectReasons.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label>Explication communiquée au vendeur<textarea rows={4} value={statement} onChange={e=>setStatement(e.target.value)} placeholder="Expliquez clairement ce qui doit être corrigé…"/></label>
    <div className="admin-qactions"><button type="button" className="admin-btn" disabled={working} onClick={()=>setMode("view")}>Annuler</button><button type="button" className="admin-btn danger-solid" disabled={working||statement.trim().length<10} onClick={()=>void decide("reject")}>{working?"Traitement…":"Confirmer le refus"}</button></div>
   </div>}
  </div>}
 </div>;
}

export default function AdminAlertCenter(){const {data,error,busy,removeAcknowledged}=useAlerts();const [working,setWorking]=useState("");const [feedback,setFeedback]=useState("");async function acknowledge(key:string,record:AlertRecord){if(working||!window.confirm("Confirmer que cette alerte a été examinée ? Le paiement et les restrictions de sécurité ne seront pas modifiés."))return;setWorking(record.id);setFeedback("");try{const r=await fetch("/api/admin/alerts/acknowledge",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({key,id:record.id,version:record.version})});if(!r.ok){setFeedback(r.status===409?"Cette alerte a changé. Actualisez la liste.":"Impossible de traiter cette alerte.");return}removeAcknowledged(key,record);setFeedback("Alerte marquée comme traitée.")}catch{setFeedback("Impossible de traiter cette alerte.")}finally{setWorking("")}}
 const sorted=(data?.alerts??[]).filter(a=>a.count>0).sort((a,b)=>b.urgent-a.urgent||b.count-a.count);
 const urgentTotal=(data?.alerts??[]).reduce((n,a)=>n+a.urgent,0);
 return <main className="admin-alert-center"><header className="admin-page-head"><div><p>Pilotage opérationnel</p><h1>Centre de notifications</h1><span className="subtitle">Toutes les files de travail importantes, réunies au même endroit.</span></div><button className="admin-btn" onClick={()=>window.dispatchEvent(new Event("pa-admin-alert-refresh"))}><AdminIcon name="clock"/>Actualiser</button></header>{feedback&&<p role="status" className="admin-flash">{feedback}</p>}{error&&<p role="alert" className="admin-flash err">Actualisation impossible. Les données affichées peuvent être anciennes.</p>}{busy&&!data&&<div className="admin-card admin-section">Chargement des alertes…</div>}{data&&<>
 <section className="admin-alert-summary"><span><AdminIcon name="bell"/><b>{data.total}</b> élément{data.total>1?"s":""} à examiner</span><span>{urgentTotal} prioritaire{urgentTotal>1?"s":""}</span><span>{sorted.length} file{sorted.length>1?"s":""} active{sorted.length>1?"s":""}</span><span className="admin-alert-summary-time">Mis à jour à {new Date(data.generatedAt).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}</span></section>
 <div className="admin-qlist">{sorted.map(a=>{const item=items[a.key];if(!item)return null;return <section className="admin-card admin-queue" key={a.key}>
  <div className="admin-queue-head"><span className={"admin-alert-icon "+(a.urgent>0?"urgent":"")}><AdminIcon name={item.icon}/></span><div className="admin-queue-title"><h2>{item.title}</h2><small>{item.description}</small></div><span className="admin-queue-count">{a.count}</span>{a.urgent>0&&<span className="admin-qtag">{a.urgent} prioritaire{a.urgent>1?"s":""}</span>}<a className="admin-queue-link" href={item.href}>Ouvrir la rubrique <AdminIcon name="external"/></a></div>
  {a.records&&a.records.length>0&&<div className="admin-qrows">{a.key==="listings"?a.records.map(record=><ListingRow key={record.id} record={record} onDone={(rec,msg)=>{removeAcknowledged("listings",rec);setFeedback(msg)}}/>):a.records.map(record=><div className="admin-qrow" key={record.id}><div className="admin-qrow-top"><div className="admin-qrow-main"><strong>{record.label}</strong><small>{record.detail}{record.urgent?" · Prioritaire":""}</small></div><div className="admin-qactions"><a className="admin-btn" href={record.href}>Consulter</a>{(a.key==="payments"||a.key==="risk")&&<button type="button" className="admin-btn success" disabled={Boolean(working)} onClick={()=>void acknowledge(a.key,record)}><AdminIcon name="check"/>{working===record.id?"Traitement…":"Marquer comme traité"}</button>}</div></div></div>)}{a.count>a.records.length&&<small className="admin-qmore">Les éléments suivants apparaîtront après traitement.</small>}</div>}
 </section>})}</div>
 {sorted.length===0&&<section className="admin-card admin-alert-empty"><AdminIcon name="check"/><h2>Aucune alerte active</h2><p>Les files visibles sont à jour.</p></section>}
 <p className="admin-alert-foot">Actualisation toutes les 60 secondes lorsque la page est visible. Les annonces en attente peuvent être contrôlées, modifiées, publiées ou refusées directement depuis cette page ; chaque décision est enregistrée dans le journal de modération et le vendeur est notifié.</p></>}</main>
}
