"use client";

import{useEffect,useRef,useState}from"react";
import{AdminIcon}from"../../../components/admin-icon";

type Store={id:string;name:string;status:string};
type L={
 review?:{photos:number;reports:number;risk:number|null};id:string;slug:string|null;title:string|null;description:string|null;status:string;priceMinor:number|null;currency:string;
 sellerEmail:string;sellerName:string;categoryId:string;category:string;categorySlug:string;domain:string;cda?:{status:string;verified:boolean}|null;city:string|null;postalCode:string|null;
 region:string|null;storeId:string|null;sellerStores:Store[];coverUrl:string|null;createdAt:string;publishedAt:string|null
};
type Cat={id:string;name:string;parentId:string|null};

const money=(n:number|null,c="EUR")=>n==null?"—":new Intl.NumberFormat("fr-FR",{style:"currency",currency:c}).format(n/100);
const labels:Record<string,string>={DRAFT:"Brouillon",PENDING:"En modération",PUBLISHED:"Publiée",SUSPENDED:"Suspendue",SOLD:"Vendue",EXPIRED:"Expirée"};
const tone=(s:string)=>s==="PUBLISHED"?"green":s==="SUSPENDED"?"red":s==="PENDING"?"orange":"";

export default function ListingsClient(){
 const[rows,setRows]=useState<L[]>([]);const[page,setPage]=useState(1),[total,setTotal]=useState(0),[categoryId,setCategoryId]=useState(""),[canManage,setCanManage]=useState(false),[preview,setPreview]=useState<L|null>(null),[photos,setPhotos]=useState<string[]>([]),[previewLoading,setPreviewLoading]=useState(false),[previewError,setPreviewError]=useState(""),[mutationBusy,setMutationBusy]=useState(false),[loadError,setLoadError]=useState("");const mutationLock=useRef(false),loadVersion=useRef(0),previewAbort=useRef<AbortController|null>(null);

 const[cats,setCats]=useState<Cat[]>([]);
 const[q,setQ]=useState("");
 const[status,setStatus]=useState("");
 const[busy,setBusy]=useState(false);
 const[msg,setMsg]=useState("");
 const[edit,setEdit]=useState<L|null>(null);
 const[form,setForm]=useState<any>(null);
 const[selected,setSelected]=useState<string[]>([]);
 const[statusAction,setStatusAction]=useState<{ids:string[];next:"PUBLISHED"|"SUSPENDED"|"EXPIRED";reason:string}|null>(null);
 const[deleteAction,setDeleteAction]=useState<{listing:L;reason:string;confirmation:string;busy:boolean}|null>(null);

 const[bulkLifetime,setBulkLifetime]=useState<{ids:string[];days:number;reason:string}|null>(null);
 const[bulkBusy,setBulkBusy]=useState(false);
 async function extendBulk(){if(!bulkLifetime||bulkLifetime.reason.trim().length<5)return;setBulkBusy(true);try{const r=await fetch("/api/admin/listings/bulk-lifetime",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify(bulkLifetime)});const p=await r.json();if(!r.ok){setMsg(p.message??"Prolongation groupée impossible.");return}setMsg(p.updated+" annonce"+(p.updated>1?"s":"")+" prolongée"+(p.updated>1?"s":"")+".");setBulkLifetime(null);setSelected([]);await load()}catch{setMsg("Prolongation groupée impossible.")}finally{setBulkBusy(false)}}
 async function load(target=page){
  const version=++loadVersion.current;setBusy(true);setLoadError("");setSelected([]);
  try{const sp=new URLSearchParams({page:String(target),limit:"30"});if(q.trim())sp.set("q",q.trim());if(status)sp.set("status",status);if(categoryId)sp.set("categoryId",categoryId);
   const r=await fetch(`/api/admin/listings?${sp}`,{credentials:"include",cache:"no-store"});if(!r.ok)throw Error();const p=await r.json();if(version!==loadVersion.current)return;setRows(p.listings??[]);setCats(p.categories??[]);setTotal(p.total??0);setPage(p.page??1);setCanManage(p.canManage===true);
  }catch{if(version===loadVersion.current)setLoadError("Impossible de charger les annonces. Réessayez.")}finally{if(version===loadVersion.current)setBusy(false)}
 }
 async function openPreview(l:L){closeMenus();previewAbort.current?.abort();const controller=new AbortController();previewAbort.current=controller;setPreview(l);setPhotos(l.coverUrl?[l.coverUrl]:[]);setPreviewError("");setPreviewLoading(true);try{const r=await fetch(`/api/admin/listings/${encodeURIComponent(l.id)}/detail`,{credentials:"include",cache:"no-store",signal:controller.signal});if(!r.ok)throw Error();const d=await r.json();if(!controller.signal.aborted){setPhotos((d.media??[]).map((m:{publicUrl?:string})=>m.publicUrl).filter(Boolean));setPreview(v=>v?.id===l.id?{...v,title:d.listing.title,description:d.listing.description,priceMinor:d.listing.priceMinor,status:d.listing.status}:v)}}catch{if(!controller.signal.aborted)setPreviewError("Photos et détail indisponibles. Réessayez.")}finally{if(!controller.signal.aborted)setPreviewLoading(false)}}
 function closePreview(){previewAbort.current?.abort();setPreview(null)}
 useEffect(()=>{if(!preview)return;const handler=(e:KeyboardEvent)=>{if(e.key==="Escape")closePreview()};document.addEventListener("keydown",handler);return()=>document.removeEventListener("keydown",handler)},[preview]);
 useEffect(()=>{void load();const id=new URLSearchParams(window.location.search).get("edit");if(!id)return;void (async()=>{try{const response=await fetch(`/api/admin/listings/${encodeURIComponent(id)}/detail`,{credentials:"include",cache:"no-store"});if(!response.ok)throw new Error();const data=await response.json();const l=data.listing,profile=l.seller.profile??{};let stores=l.store?[l.store]:[];const userResponse=await fetch(`/api/admin/users/${encodeURIComponent(l.seller.id)}/detail`,{credentials:"include",cache:"no-store"});if(userResponse.ok){const userData=await userResponse.json();stores=userData.stores??stores}openEdit({...l,category:l.category.name,categorySlug:l.category.slug,domain:l.category.domain,sellerEmail:l.seller.email,sellerName:profile.displayName||l.seller.email,sellerStores:stores,coverUrl:data.media?.[0]?.publicUrl??null,cda:data.cda});window.history.replaceState(null,"",window.location.pathname)}catch{setMsg("Impossible d’ouvrir cette annonce en modification.")}})()},[]);
 useEffect(()=>{const onPointerDown=(event:PointerEvent)=>{const target=event.target as Node|null;document.querySelectorAll<HTMLDetailsElement>(".admin-popover[open]").forEach(menu=>{if(target&&!menu.contains(target))menu.removeAttribute("open")})};document.addEventListener("pointerdown",onPointerDown);return()=>document.removeEventListener("pointerdown",onPointerDown)},[]);
 function closeMenus(){document.querySelectorAll<HTMLDetailsElement>(".admin-popover[open]").forEach(menu=>menu.removeAttribute("open"))}

 function openEdit(l:L){closePreview();closeMenus();setEdit(l);setForm({title:l.title??"",description:l.description??"",price:l.priceMinor==null?"":String(l.priceMinor/100),city:l.city??"",postalCode:l.postalCode??"",region:l.region??"",categoryId:l.categoryId,storeId:l.storeId??""})}
 async function save(){
  if(!edit||!form||mutationLock.current)return;mutationLock.current=true;setMutationBusy(true);try{
  const r=await fetch(`/api/admin/listings/${edit.id}`,{method:"PATCH",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({title:form.title,description:form.description,price:form.price===""?null:Number(form.price),city:form.city||null,postalCode:form.postalCode||null,region:form.region||null,categoryId:form.categoryId,storeId:form.storeId||null})});
  const p=await r.json().catch(()=>({}));
  setMsg(r.ok?"Annonce modifiée.":p.error==="category_change_requires_seller_review"?(p.message??"Changement de catégorie réservé au vendeur."):p.error==="store_not_owned_by_seller"?"La vitrine sélectionnée n’appartient pas au vendeur.":p.error==="cda_seller_edit_required"?"Le vendeur doit corriger l’annonce animale et renouveler le contrôle CDA.":"Impossible de modifier l’annonce.");
  if(r.ok){setEdit(null);await load()}
 }catch{setMsg("Modification impossible. Réessayez.")}finally{mutationLock.current=false;setMutationBusy(false)}
 }
 function openBulk(next:"PUBLISHED"|"SUSPENDED"|"EXPIRED"){if(!selected.length)return;setStatusAction({ids:selected,next,reason:next==="PUBLISHED"?"Validation administrative groupée":"Décision administrative groupée"})}
 function openSingle(l:L,next:"PUBLISHED"|"SUSPENDED"|"EXPIRED"){closeMenus();setStatusAction({ids:[l.id],next,reason:next==="PUBLISHED"?"Validation administrative":"Décision administrative"})}
 async function applyStatus(){
  if(!statusAction||statusAction.reason.trim().length<5){setMsg("Saisissez un motif d’au moins 5 caractères.");return}
  if(mutationLock.current)return;mutationLock.current=true;setMutationBusy(true);try{
  const a=statusAction;
  if(a.ids.length>1){
   const r=await fetch("/api/admin/listings/bulk-status",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({ids:a.ids,status:a.next,reason:a.reason})});
   const p=await r.json().catch(()=>({}));
   setMsg(r.ok?`${p.updated} annonce${p.updated>1?"s":""} mise${p.updated>1?"s":""} à jour.`:"Action groupée impossible.");
   if(r.ok){setSelected([]);setStatusAction(null);await load()}return;
  }
  const r=await fetch(`/api/admin/listings/${a.ids[0]}/status`,{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({status:a.next,reason:a.reason})});
  setMsg(r.ok?"Annonce mise à jour.":"Action impossible.");
  if(r.ok){setStatusAction(null);await load()}
 }catch{setMsg("Action impossible. Réessayez.")}finally{mutationLock.current=false;setMutationBusy(false)}
 }
 async function deleteListing(){
  if(!deleteAction)return;
  const reason=deleteAction.reason.trim();
  if(reason.length<5){setMsg("Saisissez un motif de suppression d’au moins 5 caractères.");return}
  if(deleteAction.confirmation!=="ARCHIVER"){setMsg("Tapez ARCHIVER pour confirmer.");return}
  setDeleteAction({...deleteAction,busy:true});
  const r=await fetch(`/api/admin/listings/${deleteAction.listing.id}`,{method:"DELETE",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({reason,confirmation:"ARCHIVER"})});
  const p=await r.json().catch(()=>({}));
  if(r.ok){setMsg("Annonce archivée.");setDeleteAction(null);setSelected(v=>v.filter(id=>id!==deleteAction.listing.id));await load();return}
  setDeleteAction({...deleteAction,busy:false});
  setMsg(p.error==="listing_has_orders"?"Cette annonce possède une commande : elle ne peut pas être supprimée. Suspendez-la si nécessaire.":"Archivage impossible : vérifiez les commandes, promotions et modifications en cours.");
 }

 return <>
  <div className="admin-page-head">
   <div><p>Marketplace</p><h1>Annonces</h1><span className="subtitle">Recherchez, consultez et gérez les annonces.</span></div>
   <div className="admin-page-actions"><a className="admin-btn" href="/listings/archive">Corbeille</a><a className="admin-btn primary" href="/moderation"><AdminIcon name="shield"/>File de modération</a></div>
  </div>

  {msg&&<div className="admin-flash ok">{msg}</div>}

  <section className="admin-card admin-section admin-management-surface">
   <div className="admin-toolbar admin-toolbar-modern">
    <div className="admin-search-shell"><AdminIcon name="search"/><input className="admin-input admin-search" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void load(1)}} placeholder="Titre, ville ou vendeur…"/></div>
    <select className="admin-select admin-filter-select" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tous les statuts</option>{Object.keys(labels).map(x=><option key={x} value={x}>{labels[x]}</option>)}</select>
    <select aria-label="Filtrer par catégorie" className="admin-select admin-filter-select" value={categoryId} onChange={e=>setCategoryId(e.target.value)}><option value="">Toutes les catégories</option>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
    <button type="button" className="admin-btn primary" onClick={()=>void load(1)} disabled={busy}>{busy?"Chargement…":"Filtrer"}</button>
   </div>

   {canManage&&selected.length>0&&<div className="admin-selection-bar">
    <div><span className="admin-selection-check"><AdminIcon name="check"/></span><div><strong>{selected.length} annonce{selected.length>1?"s":""} sélectionnée{selected.length>1?"s":""}</strong><small>Appliquez une action groupée sans ouvrir chaque annonce.</small></div></div>
    <div className="admin-selection-actions">
     <button type="button" className="admin-btn success" disabled={rows.some(x=>selected.includes(x.id)&&x.status==="PENDING")} onClick={()=>openBulk("PUBLISHED")}><AdminIcon name="check"/>Publier</button>
     <button type="button" className="admin-btn danger" onClick={()=>openBulk("SUSPENDED")}><AdminIcon name="warning"/>Suspendre</button>
     <button type="button" className="admin-btn" onClick={()=>openBulk("EXPIRED")}><AdminIcon name="clock"/>Expirer</button>
     <button type="button" className="admin-btn" disabled={selected.length>100||rows.some(x=>selected.includes(x.id)&&x.status!=="PUBLISHED")} onClick={()=>setBulkLifetime({ids:[...selected],days:30,reason:""})}>Prolonger</button><button type="button" className="admin-icon-button" onClick={()=>setSelected([])}>×</button>
    </div>
   </div>}

   <div className="admin-results-heading"><strong>Résultats</strong><span>{rows.length} sur {total} annonce{total>1?"s":""} · Page {page}/{Math.max(1,Math.ceil(total/30))}</span></div>
   {loadError&&<p role="alert" className="admin-flash err">{loadError}</p>}
   <div className="admin-table-wrap admin-table-modern-wrap">
    <table className="admin-table admin-table-modern admin-mobile-cards admin-listings-table">
     <thead><tr><th><input type="checkbox" aria-label="Sélectionner la page" disabled={!canManage||busy} checked={rows.length>0&&selected.length===rows.length} onChange={e=>setSelected(e.target.checked?rows.map(x=>x.id):[])}/></th><th>Annonce</th><th>Prix</th><th>Statut</th><th>Vendeur</th><th>Actions</th></tr></thead>
     <tbody>
      {rows.map(l=><tr key={l.id}>
       <td data-mobile-select><input type="checkbox" aria-label={`Sélectionner ${l.title??l.id}`} disabled={!canManage||busy} checked={selected.includes(l.id)} onChange={e=>setSelected(v=>e.target.checked?[...new Set([...v,l.id])]:v.filter(x=>x!==l.id))}/></td>
       <td data-label="Annonce" data-mobile-primary>
        <button type="button" className="admin-listing-cell admin-listing-preview-link" onClick={()=>void openPreview(l)}>
         {l.coverUrl?<img className="thumb" src={l.coverUrl} alt=""/>:<span className="thumb admin-thumb-empty"><AdminIcon name="list"/></span>}
         <span><strong>{l.title||"Sans titre"}</strong><small>#{l.id.slice(-8).toUpperCase()} · {new Date(l.createdAt).toLocaleDateString("fr-FR")}</small><small>{l.category} · {l.city||"—"} {l.postalCode||""}</small>{l.review&&<small className="admin-listing-signals">{l.review.photos} photo{l.review.photos>1?"s":""} · {l.review.reports} signalement{l.review.reports>1?"s":""}{l.review.risk!==null?` · Risque ${l.review.risk}/100`:""}</small>}</span>
        </button>
       </td>
       <td data-label="Prix"><strong className="admin-price-cell">{money(l.priceMinor,l.currency)}</strong></td>
       <td data-label="Statut"><span className={`admin-badge ${tone(l.status)}`}>{labels[l.status]??l.status}</span>{l.domain==="ANIMAL"&&l.categorySlug!=="animaux-perdus"&&<div style={{marginTop:6}}><span className={`admin-badge ${l.cda?.verified?"green":"orange"}`}>{l.cda?.verified?"Vérifié I-CAD":l.cda?.status==="FAILED"?"I-CAD : échec":l.cda?.status==="UNAVAILABLE"?"I-CAD : indisponible":"I-CAD : non vérifié"}</span></div>}</td>
       <td data-label="Vendeur"><div className="admin-cell-stack"><strong>{l.sellerName}</strong><small>{l.sellerEmail}</small></div></td>
       <td data-label="Actions" data-mobile-actions>
        <div className="admin-direct-actions"><button type="button" className="admin-btn" onClick={()=>void openPreview(l)}><AdminIcon name="search"/>Aperçu</button>{canManage&&<button type="button" className="admin-btn" onClick={()=>openEdit(l)}><AdminIcon name="edit"/>Modifier</button>}{l.status==="PENDING"&&<a className="admin-btn" href={`/moderation?listing=${encodeURIComponent(l.id)}`}>Examiner</a>}{canManage&&<details className="admin-popover admin-action-popover">
         <summary className="admin-icon-button" aria-label="Actions annonce">•••</summary>
         <div className="admin-popover-panel admin-action-panel">
          <a href={`/listings/${l.id}`} onClick={closeMenus}><AdminIcon name="list"/><span><strong>Ouvrir le détail</strong><small>Voir tout le dossier de l’annonce</small></span></a>
          <button type="button" onClick={()=>openEdit(l)}><AdminIcon name="edit"/><span><strong>Modifier</strong><small>Contenu, prix et localisation</small></span></button>
          {l.slug&&l.status==="PUBLISHED"&&<a target="_blank" href={`https://petitannonces.fr/annonce/${l.slug}`} onClick={closeMenus}><AdminIcon name="external"/><span><strong>Voir sur le site</strong><small>Ouvrir l’annonce publique</small></span></a>}
          {l.status!=="PUBLISHED"&&l.status!=="PENDING"&&<button type="button" onClick={()=>openSingle(l,"PUBLISHED")}><AdminIcon name="check"/><span><strong>Publier</strong><small>Rendre l’annonce active</small></span></button>}
          {l.status!=="SUSPENDED"&&<button type="button" onClick={()=>openSingle(l,"SUSPENDED")}><AdminIcon name="warning"/><span><strong>Suspendre</strong><small>Retirer temporairement de la diffusion</small></span></button>}
          {l.status!=="EXPIRED"&&<button type="button" onClick={()=>openSingle(l,"EXPIRED")}><AdminIcon name="clock"/><span><strong>Expirer</strong><small>Clôturer la diffusion</small></span></button>}
          <div className="admin-menu-separator"/>
          <button type="button" className="danger" onClick={()=>{closeMenus();setDeleteAction({listing:l,reason:"Archivage administratif",confirmation:"",busy:false})}}><AdminIcon name="warning"/><span><strong>Archiver</strong><small>Restauration possible</small></span></button>
         </div>
        </details>}</div>
       </td>
      </tr>)}
      {!rows.length&&<tr><td colSpan={6}><div className="admin-empty">Aucune annonce trouvée.</div></td></tr>}
     </tbody>
    </table>
   </div>
   <nav className="admin-listing-pagination" aria-label="Pagination des annonces"><button className="admin-btn" disabled={busy||page<=1} onClick={()=>void load(page-1)}>Précédent</button><span>Page {page} / {Math.max(1,Math.ceil(total/30))}</span><button className="admin-btn" disabled={busy||page*30>=total} onClick={()=>void load(page+1)}>Suivant</button></nav>
  </section>
  {preview&&<div className="admin-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closePreview()}}><section className="admin-card admin-modal admin-modal-wide admin-listing-preview" role="dialog" aria-modal="true" aria-label="Aperçu de l’annonce"><div className="admin-modal-head"><div><h2>{preview.title??"Sans titre"}</h2><p>{preview.category} · {preview.city??"—"}</p></div><button className="admin-icon-button" aria-label="Fermer l’aperçu" onClick={closePreview}>×</button></div><div className="admin-preview-gallery">{photos.length?photos.slice(0,12).map((url,i)=><a href={url} target="_blank" rel="noopener noreferrer" key={i}><img src={url} alt={`Photo ${i+1}`} loading="lazy"/></a>):<p>Aucune photo disponible.</p>}</div>{previewLoading&&<p role="status">Chargement du dossier…</p>}{previewError&&<p role="alert">{previewError}</p>}<div className="admin-preview-summary"><strong>{money(preview.priceMinor,preview.currency)}</strong><span>{labels[preview.status]??preview.status}</span><span>{preview.sellerName}</span></div><h3>Description</h3><p className="admin-preview-description">{preview.description??"Aucune description."}</p><h3>Contrôles de qualité et de risque</h3><div className="admin-preview-checks"><span>{(preview.title??"").trim().length>=15?"Titre renseigné":"Titre à vérifier"}</span><span>{(preview.description??"").trim().length>=120?"Description détaillée":"Description à vérifier"}</span><span>{preview.review?.photos??photos.length} photo{(preview.review?.photos??photos.length)>1?"s":""}</span><span>{preview.review?.reports??0} signalement{(preview.review?.reports??0)>1?"s":""}</span><span>{preview.review?.risk!=null?`Risque existant : ${preview.review.risk}/100`:"Aucun score de dossier ouvert"}</span></div><small>Indicateurs de complétude et signaux existants, pas une preuve de fraude ni une décision automatique.</small><div className="admin-modal-actions"><a className="admin-btn" href={`/listings/${preview.id}`}>Dossier complet</a>{preview.status==="PENDING"&&<a className="admin-btn primary" href={`/moderation?listing=${encodeURIComponent(preview.id)}`}>Modérer</a>}{canManage&&<button className="admin-btn primary" onClick={()=>openEdit(preview)}>Modifier</button>}</div></section></div>}

  {edit&&form&&<div className="admin-modal-backdrop" onMouseDown={()=>setEdit(null)}>
   <section className="admin-card admin-modal admin-modal-wide" onMouseDown={e=>e.stopPropagation()}>
    <div className="admin-modal-head"><div><span className="admin-modal-icon"><AdminIcon name="edit"/></span><div><h2>Modifier l’annonce</h2><p>{edit.sellerName} · {edit.sellerEmail}</p></div></div><button type="button" className="admin-icon-button" onClick={()=>setEdit(null)}>×</button></div>
    <div className="admin-form-grid admin-form-modern">
     <h3 className="admin-edit-heading">Contenu de l’annonce</h3><label style={{gridColumn:"1/-1"}}>Titre<input className="admin-input" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
     <label style={{gridColumn:"1/-1"}}>Description<textarea className="admin-textarea" rows={7} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
     <label>Prix (€)<input className="admin-input" type="number" min="0" step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label>
     <label>Catégorie<select className="admin-select" value={form.categoryId} onChange={e=>setForm({...form,categoryId:e.target.value})}>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <h3 className="admin-edit-heading">Localisation et vitrine</h3><label>Code postal<input className="admin-input" value={form.postalCode} onChange={e=>setForm({...form,postalCode:e.target.value})}/></label>
     <label>Ville<input className="admin-input" value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label>
     <label>Région<input className="admin-input" value={form.region} onChange={e=>setForm({...form,region:e.target.value})}/></label>
     <label>Vitrine<select className="admin-select" value={form.storeId} onChange={e=>setForm({...form,storeId:e.target.value})}><option value="">Aucune vitrine</option>{edit.sellerStores.map(s=><option key={s.id} value={s.id}>{s.name} ({s.status})</option>)}</select></label>
    </div>
    <div className="admin-modal-actions"><button type="button" className="admin-btn" onClick={()=>setEdit(null)}>Annuler</button><button type="button" className="admin-btn primary" disabled={mutationBusy} onClick={()=>void save()}>Enregistrer</button></div>
   </section>
  </div>}

  {statusAction&&<div className="admin-modal-backdrop" onMouseDown={()=>setStatusAction(null)}>
   <section className="admin-card admin-modal" onMouseDown={e=>e.stopPropagation()}>
    <div className="admin-modal-head"><div><span className={`admin-modal-icon ${statusAction.next==="SUSPENDED"?"danger":statusAction.next==="PUBLISHED"?"success":""}`}><AdminIcon name={statusAction.next==="SUSPENDED"?"warning":statusAction.next==="PUBLISHED"?"check":"clock"}/></span><div><h2>Changer le statut</h2><p>{statusAction.ids.length} annonce{statusAction.ids.length>1?"s":""} · {labels[statusAction.next]}</p></div></div><button type="button" className="admin-icon-button" onClick={()=>setStatusAction(null)}>×</button></div>
    <label className="admin-field"><span>Motif</span><textarea className="admin-textarea" rows={4} value={statusAction.reason} onChange={e=>setStatusAction({...statusAction,reason:e.target.value})}/><small>Le motif sera conservé dans l’historique administratif.</small></label>
    <div className="admin-modal-actions"><button type="button" className="admin-btn" onClick={()=>setStatusAction(null)}>Annuler</button><button type="button" className={`admin-btn ${statusAction.next==="SUSPENDED"?"danger":"primary"}`} disabled={mutationBusy} onClick={()=>void applyStatus()}>Confirmer</button></div>
   </section>
  </div>}

  {bulkLifetime&&<div className="admin-modal-backdrop"><section className="admin-card admin-modal" role="dialog" aria-modal="true"><h2>Prolongation groupée gratuite</h2><p>{bulkLifetime.ids.length} annonces publiées. Si une annonce est inéligible, aucune modification n’est appliquée.</p><select className="admin-select" value={bulkLifetime.days} onChange={e=>setBulkLifetime({...bulkLifetime,days:Number(e.target.value)})}>{[7,15,30,60,90,180,365].map(n=><option key={n} value={n}>{n} jours</option>)}</select><textarea className="admin-input" rows={3} maxLength={500} placeholder="Motif obligatoire" value={bulkLifetime.reason} onChange={e=>setBulkLifetime({...bulkLifetime,reason:e.target.value})}/><div className="admin-modal-actions"><button className="admin-btn" disabled={bulkBusy} onClick={()=>setBulkLifetime(null)}>Annuler</button><button className="admin-btn primary" disabled={bulkBusy||bulkLifetime.reason.trim().length<5} onClick={()=>void extendBulk()}>Confirmer</button></div></section></div>}
  {deleteAction&&<div className="admin-modal-backdrop" onMouseDown={()=>!deleteAction.busy&&setDeleteAction(null)}>
   <section className="admin-card admin-modal" onMouseDown={e=>e.stopPropagation()}>
    <div className="admin-modal-head"><div><span className="admin-modal-icon danger"><AdminIcon name="warning"/></span><div><h2>Archiver l’annonce</h2><p>{deleteAction.listing.title||"Annonce sans titre"}</p></div></div><button type="button" className="admin-icon-button" disabled={deleteAction.busy} onClick={()=>setDeleteAction(null)}>×</button></div>
    <div className="admin-flash err">L’annonce sera retirée du site et conservée dans la corbeille administrative. Les commandes, promotions actives et modifications en cours sont protégées.</div>
    <label className="admin-field"><span>Motif</span><textarea className="admin-textarea" rows={4} value={deleteAction.reason} onChange={e=>setDeleteAction({...deleteAction,reason:e.target.value})}/></label>
    <label className="admin-field" style={{marginTop:12}}><span>Confirmation</span><small>Tapez <strong>ARCHIVER</strong></small><input className="admin-input" value={deleteAction.confirmation} onChange={e=>setDeleteAction({...deleteAction,confirmation:e.target.value.toUpperCase()})}/></label>
    <div className="admin-modal-actions"><button type="button" className="admin-btn" disabled={deleteAction.busy} onClick={()=>setDeleteAction(null)}>Annuler</button><button type="button" className="admin-btn danger" disabled={deleteAction.busy||deleteAction.confirmation!=="ARCHIVER"||deleteAction.reason.trim().length<5} onClick={()=>void deleteListing()}>{deleteAction.busy?"Archivage…":"Archiver"}</button></div>
   </section>
  </div>}
 </>;
}
