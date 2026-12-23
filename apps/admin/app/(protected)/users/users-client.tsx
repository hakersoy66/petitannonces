"use client";

import {useEffect,useRef,useState} from "react";
import {AdminIcon} from "../../../components/admin-icon";

type U={
  id:string;email:string;kind:string;status:string;emailVerifiedAt:string|null;
  displayName:string|null;firstName?:string|null;lastName?:string|null;phone?:string|null;phoneVerifiedAt?:string|null;
  roles:string[];createdAt:string;lastLoginAt?:string|null;listingCount?:number;storeCount?:number;manualListingReview?:boolean;
  reputation:{reviewCount:number;reviewAverage:number|null;completedSales:number;activeReports:number};
};

// SUPER_ADMIN is reserved for the existing owner, never assignable from this menu.
const ALL=["ADMIN","MODERATOR","SUPPORT","FINANCE","COMPLIANCE","MARKETING"] as const;
const ROLE_META:Record<string,{label:string;description:string}>={
 SUPER_ADMIN:{label:"Super administrateur",description:"Accès complet à tous les réglages et actions sensibles."},
 ADMIN:{label:"Administrateur",description:"Gestion globale des comptes, annonces et opérations."},
 MODERATOR:{label:"Modération",description:"Validation, suspension et contrôle du contenu."},
 SUPPORT:{label:"Support",description:"Tickets, assistance utilisateur et suivi des demandes."},
 FINANCE:{label:"Finance",description:"Paiements, commandes, remboursements et litiges financiers."},
 COMPLIANCE:{label:"Conformité",description:"Signalements, obligations légales et contrôles de conformité."},
 MARKETING:{label:"Marketing",description:"Campagnes, croissance, analytics et communication."},
};
const statusLabel:Record<string,string>={ACTIVE:"Actif",SUSPENDED:"Suspendu",DELETED:"Supprimé",PENDING_VERIFICATION:"E-mail à vérifier"};
const kindLabel:Record<string,string>={PARTICULIER:"Particulier",PROFESSIONNEL:"Professionnel"};
const statusTone=(value:string)=>value==="ACTIVE"?"green":value==="SUSPENDED"?"red":value==="PENDING_VERIFICATION"?"orange":"";

export default function UsersClient(){
 const[rows,setRows]=useState<U[]>([]);const[page,setPage]=useState(1),[total,setTotal]=useState(0),[kind,setKind]=useState(""),[state,setState]=useState(""),[verified,setVerified]=useState(""),[sms,setSms]=useState(""),[sort,setSort]=useState("recent"),[summary,setSummary]=useState<{all:number;pros:number;unverified:number;suspended:number;smsVerified?:number;smsUnverified?:number}|null>(null),[canManage,setCanManage]=useState(false),[canManageRoles,setCanManageRoles]=useState(false),[actorId,setActorId]=useState(""),[preview,setPreview]=useState<U|null>(null),[mutationBusy,setMutationBusy]=useState(false),[loadError,setLoadError]=useState("");const version=useRef(0),lock=useRef(false);
 const[q,setQ]=useState("");
 const[busy,setBusy]=useState(false);
 const[msg,setMsg]=useState("");
 const[edit,setEdit]=useState<U|null>(null);
 const[form,setForm]=useState<any>(null);
 const[statusAction,setStatusAction]=useState<{user:U;next:string;reason:string}|null>(null);

 async function load(target=page,override?:{kind:string;state:string;verified:string;q:string;sort:string;sms?:string}){
  const v=++version.current;setBusy(true);setLoadError("");const f=override??{kind,state,verified,q,sort,sms};
  try{const params=new URLSearchParams({page:String(target),limit:"30",sort:f.sort});if(f.q.trim())params.set("q",f.q.trim());if(f.kind)params.set("kind",f.kind);if(f.state)params.set("status",f.state);if(f.verified)params.set("verified",f.verified);if(f.sms)params.set("sms",f.sms);const r=await fetch(`/api/admin/users?${params}`,{credentials:"include",cache:"no-store"});if(!r.ok)throw Error();const p=await r.json();if(v!==version.current)return;setRows(p.users??[]);setPage(p.page??1);setTotal(p.total??0);setSummary(p.summary??null);setCanManage(p.canManage===true);setCanManageRoles(p.canManageRoles===true);setActorId(p.actorId??"");}catch{if(v===version.current)setLoadError("Impossible de charger les comptes. Réessayez.")}finally{if(v===version.current)setBusy(false)}
 }
 function quickFilter(k:string,st:string,ve:string){setKind(k);setState(st);setVerified(ve);setSms("");setQ("");void load(1,{kind:k,state:st,verified:ve,q:"",sort})}
 function smsFilter(value:string){setKind("");setState("");setVerified("");setSms(value);setQ("");void load(1,{kind:"",state:"",verified:"",q:"",sort,sms:value})}
 function reset(){setKind("");setState("");setVerified("");setSms("");setQ("");setSort("recent");void load(1,{kind:"",state:"",verified:"",q:"",sort:"recent"})}
 useEffect(()=>{if(!preview)return;const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setPreview(null)};document.addEventListener("keydown",close);return()=>document.removeEventListener("keydown",close)},[preview]);
 useEffect(()=>{void load();const id=new URLSearchParams(window.location.search).get("edit");if(!id)return;void (async()=>{try{const response=await fetch(`/api/admin/users/${encodeURIComponent(id)}/detail`,{credentials:"include",cache:"no-store"});if(!response.ok)throw new Error();const data=await response.json();const u=data.user,p=u.profile??{};openEdit({...u,displayName:p.displayName,firstName:p.firstName,lastName:p.lastName,phone:p.phone});window.history.replaceState(null,"",window.location.pathname)}catch{setMsg("Impossible d’ouvrir ce compte en modification.")}})()},[]);
 useEffect(()=>{const onPointerDown=(event:PointerEvent)=>{const target=event.target as Node|null;document.querySelectorAll<HTMLDetailsElement>(".admin-popover[open]").forEach(menu=>{if(target&&!menu.contains(target))menu.removeAttribute("open")})};document.addEventListener("pointerdown",onPointerDown);return()=>document.removeEventListener("pointerdown",onPointerDown)},[]);
 function closeMenus(){document.querySelectorAll<HTMLDetailsElement>(".admin-popover[open]").forEach(menu=>menu.removeAttribute("open"))}

 function openEdit(u:U){
  closeMenus();setPreview(null);
  setEdit(u);
  setForm({email:u.email,kind:u.kind,displayName:u.displayName??"",firstName:u.firstName??"",lastName:u.lastName??"",phone:u.phone??"",emailVerified:Boolean(u.emailVerifiedAt)});
 }
 async function save(){
  if(!edit||!form||!canManage||lock.current)return;lock.current=true;setMutationBusy(true);try{
  const r=await fetch(`/api/admin/users/${edit.id}`,{method:"PATCH",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({...form,displayName:form.displayName||null,firstName:form.firstName||null,lastName:form.lastName||null,phone:form.phone||null})});
  const p=await r.json().catch(()=>({}));
  setMsg(r.ok?"Utilisateur mis à jour.":p.error==="email_already_used"?"Cette adresse e-mail est déjà utilisée.":"Impossible de modifier l’utilisateur.");
  if(r.ok){setEdit(null);await load()}
  }catch{setMsg("Modification impossible. Réessayez.")}finally{lock.current=false;setMutationBusy(false)}
 }
 function openStatus(u:U,next:string){if(!canManage||u.id===actorId)return;setPreview(null);closeMenus();setStatusAction({user:u,next,reason:next==="ACTIVE"?"Réactivation administrative":"Décision de modération administrative"})}
 async function status(){
  if(!statusAction||statusAction.reason.trim().length<5){setMsg("Saisissez un motif d’au moins 5 caractères.");return}
  if(!canManage||lock.current)return;lock.current=true;setMutationBusy(true);try{
  const {user:u,next,reason}=statusAction;
  const r=await fetch(`/api/admin/users/${u.id}/status`,{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({status:next,reason})});
  setMsg(r.ok?"Statut utilisateur mis à jour.":"Impossible de modifier le statut.");
  if(r.ok){setStatusAction(null);await load()}
  }catch{setMsg("Action impossible. Réessayez.")}finally{lock.current=false;setMutationBusy(false)}
 }
 async function roles(u:U,role:string,checked:boolean){
  if(!canManageRoles||lock.current||u.status!=="ACTIVE")return;if(!window.confirm(`${checked?"Attribuer":"Retirer"} le rôle ${ROLE_META[role]?.label??role} pour ${u.email} ? Les sessions de ce compte seront révoquées.`))return;lock.current=true;setMutationBusy(true);try{closeMenus();
  const next=checked?[...new Set([...u.roles,role])]:u.roles.filter(x=>x!==role);
  const r=await fetch(`/api/admin/users/${u.id}/roles`,{method:"PUT",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({roles:next})});
  setMsg(r.ok?"Rôles mis à jour.":"Modification des rôles refusée.");
  if(r.ok)await load();
  }catch{setMsg("Modification des rôles impossible.")}finally{lock.current=false;setMutationBusy(false)}
 }

 return <>
  <div className="admin-page-head">
   <div><p>Comptes & accès</p><h1>Utilisateurs</h1><span className="subtitle">Recherchez et gérez les comptes et leurs accès.</span></div>
  </div>

  {summary&&<div className="admin-stat-strip" role="group" aria-label="Filtres rapides des comptes">{([
   {label:"Tous les comptes",value:summary.all,active:!kind&&!state&&!verified&&!sms&&!q,onClick:()=>quickFilter("","","")},
   {label:"Professionnels",value:summary.pros,active:kind==="PROFESSIONNEL",onClick:()=>quickFilter("PROFESSIONNEL","","")},
   {label:"E-mails non vérifiés",value:summary.unverified,active:verified==="no",onClick:()=>quickFilter("","","no")},
   {label:"Suspendus",value:summary.suspended,active:state==="SUSPENDED",onClick:()=>quickFilter("","SUSPENDED","")},
   {label:"SMS vérifiés",value:summary.smsVerified,active:sms==="yes",onClick:()=>smsFilter("yes")},
   {label:"SMS non vérifiés",value:summary.smsUnverified,active:sms==="no",onClick:()=>smsFilter("no")},
  ]).map(x=><button type="button" key={x.label} className={`admin-stat-chip${x.active?" active":""}`} disabled={busy} aria-pressed={x.active} onClick={x.onClick}><strong>{x.value?.toLocaleString("fr-FR")??"—"}</strong><span>{x.label}</span></button>)}<a className="admin-stat-chip admin-stat-chip-link" href="/integrations"><span>Configurer Twilio Verify</span></a></div>}
  <p className="admin-stat-strip-note" id="sms">Les nouveaux comptes doivent vérifier leur téléphone avant de publier une annonce ou de contacter un membre.</p>
  {msg&&<div className="admin-flash ok">{msg}</div>}

  <section className="admin-card admin-section admin-management-surface">
   <div className="admin-toolbar admin-toolbar-modern admin-sticky-toolbar">
    <div className="admin-search-shell"><AdminIcon name="search"/><input className="admin-input admin-search" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void load(1)}} placeholder="Rechercher un nom ou un e-mail…"/></div>
    <div className="admin-filter-row"><select aria-label="Type de compte" className="admin-select admin-filter-select" value={kind} onChange={e=>setKind(e.target.value)}><option value="">Tous les types</option>{Object.entries(kindLabel).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><select aria-label="Statut du compte" className="admin-select admin-filter-select" value={state} onChange={e=>setState(e.target.value)}><option value="">Tous les statuts</option>{Object.entries(statusLabel).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><select aria-label="Vérification e-mail" className="admin-select admin-filter-select" value={verified} onChange={e=>setVerified(e.target.value)}><option value="">Tous les e-mails</option><option value="yes">Vérifiés</option><option value="no">Non vérifiés</option></select><select aria-label="Vérification SMS" className="admin-select admin-filter-select" value={sms} onChange={e=>setSms(e.target.value)}><option value="">Tous les SMS</option><option value="yes">SMS vérifiés</option><option value="no">SMS non vérifiés</option></select><select aria-label="Tri des comptes" className="admin-select" value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">Plus récents</option><option value="oldest">Plus anciens</option></select><button type="button" className="admin-btn admin-filter-reset" disabled={busy} onClick={reset}>Réinitialiser</button></div>
    <button type="button" className="admin-btn primary admin-filter-submit" onClick={()=>void load(1)} disabled={busy}>{busy?"Recherche…":"Rechercher"}</button>
   </div>

   <div className="admin-results-heading"><strong>Comptes</strong><span>{rows.length} sur {total} compte{total>1?"s":""} · Page {page}/{Math.max(1,Math.ceil(total/30))}</span></div>
   {loadError&&<p role="alert" className="admin-flash err">{loadError}</p>}
   <div className="admin-table-wrap admin-table-modern-wrap">
    <table className="admin-table admin-table-modern admin-mobile-cards admin-users-table admin-dense-table">
     <thead><tr><th>Utilisateur</th><th>Compte</th><th>Statut</th><th>Confiance</th><th>Rôles & accès</th><th></th></tr></thead>
     <tbody>
      {rows.map(u=>{
       const fullName=u.displayName||[u.firstName,u.lastName].filter(Boolean).join(" ")||"Sans nom";
       return <tr key={u.id} className="admin-row-clickable" onClick={e=>{if((e.target as HTMLElement).closest("button,a,details,input,label,summary,select,textarea"))return;setPreview(u)}}>
        <td data-label="Utilisateur" data-mobile-primary>
         <button type="button" className="admin-identity-cell admin-listing-preview-link" onClick={()=>setPreview(u)}>
          <span className="admin-identity-avatar">{fullName.slice(0,2).toUpperCase()}</span>
          <span><strong>{fullName}</strong><small>{u.email}</small><small>Inscrit le {new Date(u.createdAt).toLocaleDateString("fr-FR")} · {u.listingCount??0} annonce{(u.listingCount??0)>1?"s":""}</small></span>
         </button>
        </td>
        <td data-label="Compte"><div className="admin-cell-stack"><strong>{kindLabel[u.kind]??u.kind}</strong><small>{u.emailVerifiedAt?"E-mail vérifié":"E-mail à vérifier"}</small><small><span className={`admin-badge ${u.phoneVerifiedAt?"green":"orange"}`}>{u.phoneVerifiedAt?"SMS vérifié":"SMS à vérifier"}</span></small></div></td>
        <td data-label="Statut"><span className={`admin-badge ${statusTone(u.status)}`}><span className={`admin-status-dot ${u.status.toLowerCase().replace("_verification","")}`}/>{statusLabel[u.status]??u.status}</span></td>
        <td data-label="Confiance">
         <div className="admin-reputation-cell">
          <strong>{u.reputation.reviewAverage!=null?`★ ${u.reputation.reviewAverage.toFixed(1)}`:"—"}</strong>
          <small>{u.reputation.reviewCount} avis · {u.reputation.completedSales} ventes{u.reputation.activeReports? ` · ${u.reputation.activeReports} signalement${u.reputation.activeReports>1?"s":""}`:""}</small>
         </div>
        </td>
        <td data-label="Rôles & accès">
         <details className="admin-popover admin-role-popover">
          <summary><span className="admin-popover-summary-icon"><AdminIcon name="shield"/></span><span>{u.roles.length? `${u.roles.length} rôle${u.roles.length>1?"s":""}`:"Aucun rôle"}</span><span className="admin-popover-chevron">⌄</span></summary>
          <div className="admin-popover-panel admin-role-panel">
           <div className="admin-popover-title"><strong>Rôles administratifs</strong><small>{u.email}</small><small>Le rôle Super administrateur est verrouillé sur le compte principal.</small></div>
           <div className="admin-role-menu-list">
            {ALL.map(role=>{const meta=ROLE_META[role]??{label:role,description:"Accès administratif."};return <label key={role} className="admin-role-menu-item">
             <span><strong>{meta.label}</strong><small>{meta.description}</small></span>
             <input type="checkbox" disabled={!canManageRoles||mutationBusy||u.status!=="ACTIVE"} checked={u.roles.includes(role)} onChange={e=>void roles(u,role,e.target.checked)}/>
            </label>})}
           </div>
          </div>
         </details>
        </td>
        <td data-label="Actions" data-mobile-actions>
         <div className="admin-direct-actions">{canManage&&<button type="button" className="admin-btn" onClick={()=>openEdit(u)}><AdminIcon name="edit"/>Modifier</button>}{canManage&&u.id!==actorId&&!u.roles.includes("SUPER_ADMIN")&&u.status!=="DELETED"&&(u.status==="SUSPENDED"?<button type="button" className="admin-btn success" onClick={()=>openStatus(u,"ACTIVE")}>Réactiver le compte</button>:<button type="button" className="admin-btn danger-solid" onClick={()=>openStatus(u,"SUSPENDED")}>Bloquer l’utilisateur</button>)}<details className="admin-popover admin-action-popover">
          <summary className="admin-icon-button" aria-label="Actions utilisateur">•••</summary>
          <div className="admin-popover-panel admin-action-panel">
           <a href={`/users/${u.id}`} onClick={closeMenus}><AdminIcon name="users"/><span><strong>Ouvrir le compte</strong><small>Voir l’activité complète</small></span></a>
           {canManage&&<button type="button" onClick={()=>openEdit(u)}><AdminIcon name="edit"/><span><strong>Modifier</strong><small>Profil et type de compte</small></span></button>}
           {canManage&&u.id!==actorId&&(u.status!=="ACTIVE"
            ?<button type="button" onClick={()=>openStatus(u,"ACTIVE")}><AdminIcon name="check"/><span><strong>Activer</strong><small>Réactiver ce compte</small></span></button>
            :<button type="button" className="danger" onClick={()=>openStatus(u,"SUSPENDED")}><AdminIcon name="warning"/><span><strong>Suspendre</strong><small>Bloquer temporairement l’accès</small></span></button>)}
          </div>
         </details></div>
        </td>
       </tr>
      })}
      {!rows.length&&<tr><td colSpan={6}><div className="admin-empty">Aucun utilisateur trouvé.</div></td></tr>}
     </tbody>
    </table>
   </div>
   <nav className="admin-listing-pagination" aria-label="Pagination des utilisateurs"><button className="admin-btn" disabled={busy||page<=1} onClick={()=>void load(page-1)}>Précédent</button><span>Page {page} / {Math.max(1,Math.ceil(total/30))}</span><button className="admin-btn" disabled={busy||page*30>=total} onClick={()=>void load(page+1)}>Suivant</button></nav>
  </section>
  {preview&&<div className="admin-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setPreview(null)}}><section className="admin-card admin-modal admin-listing-preview" role="dialog" aria-modal="true" aria-label="Aperçu du compte"><div className="admin-modal-head"><div><h2>{preview.displayName||[preview.firstName,preview.lastName].filter(Boolean).join(" ")||"Compte utilisateur"}</h2><p>{preview.email}</p></div><button className="admin-icon-button" aria-label="Fermer l’aperçu" onClick={()=>setPreview(null)}>×</button></div><div className="admin-preview-summary"><span>{kindLabel[preview.kind]??preview.kind}</span><span>{statusLabel[preview.status]??preview.status}</span><span>{preview.emailVerifiedAt?"E-mail vérifié":"E-mail non vérifié"}</span></div><div className="admin-user-facts">{[["Inscription",new Date(preview.createdAt).toLocaleDateString("fr-FR")],["Dernière connexion",preview.lastLoginAt?new Date(preview.lastLoginAt).toLocaleString("fr-FR"):"Non enregistrée"],["Annonces (tous statuts)",preview.listingCount??0],["Boutiques",preview.storeCount??0],["Ventes terminées",preview.reputation.completedSales],["Signalements actifs",preview.reputation.activeReports],["Téléphone",preview.phone||"Non renseigné"],["Vérification SMS",preview.phoneVerifiedAt?`Vérifié le ${new Date(preview.phoneVerifiedAt).toLocaleDateString("fr-FR")}`:"Non vérifié"],["Rôles",preview.roles.map(r=>ROLE_META[r]?.label??r).join(", ")||"Aucun"]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div><div className="admin-modal-actions"><a className="admin-btn primary" href={`/users/${preview.id}`}>Dossier complet</a>{canManage&&<button className="admin-btn" onClick={()=>openEdit(preview)}>Modifier</button>}{canManage&&preview.id!==actorId&&!preview.roles.includes("SUPER_ADMIN")&&preview.status!=="DELETED"&&<button className={`admin-btn ${preview.status==="SUSPENDED"?"success":"danger-solid"}`} onClick={()=>openStatus(preview,preview.status==="SUSPENDED"?"ACTIVE":"SUSPENDED")}>{preview.status==="SUSPENDED"?"Réactiver le compte":"Bloquer l’utilisateur"}</button>}</div></section></div>}

  {edit&&form&&canManage&&<div className="admin-modal-backdrop" onMouseDown={()=>setEdit(null)}>
   <section className="admin-card admin-modal" onMouseDown={e=>e.stopPropagation()}>
    <div className="admin-modal-head"><div><span className="admin-modal-icon"><AdminIcon name="edit"/></span><div><h2>Modifier l’utilisateur</h2><p>{edit.email}</p></div></div><button type="button" className="admin-icon-button" onClick={()=>setEdit(null)}>×</button></div>
    <div className="admin-form-grid admin-form-modern">
     <h3 className="admin-edit-heading">Identité et coordonnées</h3><label>Nom affiché<input className="admin-input" value={form.displayName} onChange={e=>setForm({...form,displayName:e.target.value})}/></label>
     <label>E-mail<input className="admin-input" type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
     <label>Prénom<input className="admin-input" value={form.firstName} onChange={e=>setForm({...form,firstName:e.target.value})}/></label>
     <label>Nom<input className="admin-input" value={form.lastName} onChange={e=>setForm({...form,lastName:e.target.value})}/></label>
     <label>Téléphone<input className="admin-input" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
     <h3 className="admin-edit-heading">Paramètres du compte</h3><label>Type de compte<select className="admin-select" value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}><option value="PARTICULIER">Particulier</option><option value="PROFESSIONNEL">Professionnel</option></select></label>
     <label className="admin-switch-row"><span><strong>E-mail vérifié</strong><small>Considérer cette adresse comme confirmée.</small></span><input type="checkbox" checked={form.emailVerified} onChange={e=>setForm({...form,emailVerified:e.target.checked})}/></label>
    </div>
    <div className="admin-modal-actions"><button type="button" className="admin-btn" onClick={()=>setEdit(null)}>Annuler</button><button type="button" className="admin-btn primary" disabled={mutationBusy} onClick={()=>void save()}>Enregistrer</button></div>
   </section>
  </div>}

  {statusAction&&<div className="admin-modal-backdrop" onMouseDown={()=>setStatusAction(null)}>
   <section className="admin-card admin-modal" onMouseDown={e=>e.stopPropagation()}>
    <div className="admin-modal-head"><div><span className={`admin-modal-icon ${statusAction.next==="ACTIVE"?"success":"danger"}`}><AdminIcon name={statusAction.next==="ACTIVE"?"check":"warning"}/></span><div><h2>{statusAction.next==="ACTIVE"?"Réactiver le compte":"Bloquer l’utilisateur"}</h2><p>{statusAction.user.email}</p></div></div><button type="button" className="admin-icon-button" onClick={()=>setStatusAction(null)}>×</button></div>
    <label className="admin-field"><span>Motif</span><textarea className="admin-textarea" rows={4} value={statusAction.reason} onChange={e=>setStatusAction({...statusAction,reason:e.target.value})}/><small>Ce motif sera conservé dans l’historique administratif.</small></label>
    <div className="admin-modal-actions"><button type="button" className="admin-btn" onClick={()=>setStatusAction(null)}>Annuler</button><button type="button" className={`admin-btn ${statusAction.next==="ACTIVE"?"success":"danger-solid"}`} disabled={mutationBusy} onClick={()=>void status()}>Confirmer</button></div>
   </section>
  </div>}
 </>;
}
