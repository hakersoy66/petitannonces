"use client";
import {useEffect,useRef,useState} from "react";
import {AppIcon} from "./app-icon";
import {FavoriteButton} from "./favorite-button";
import {ListingCategoryPlaceholder} from "./listing-category-placeholder";
import {listingCardImage} from "../lib/listing-card-image";
import {formatListingPrice} from "../lib/listing-price";
export type DemoListing={id:string;slug:string|null;title:string|null;priceMinor:number|null;currency:string;city:string|null;publishedAt:string|null;imageUrl:string|null;category:{name:string;slug:string;domain:string};property?:Record<string,unknown>|null;sellerReputation?:{verified:boolean;kind?:string;hasStore?:boolean};commerce?:{securePaymentEnabled:boolean;shippingEnabled:boolean};promotions?:{type:string;code?:string}[]};
const storage="pa.home.v2.";
const api=(process.env.NEXT_PUBLIC_API_URL??"/api").replace(/\/$/,"");
function load<T>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem(storage+key)||"null")??fallback}catch{return fallback}}
function save(key:string,value:unknown){try{localStorage.setItem(storage+key,JSON.stringify(value))}catch{}}
function dateLabel(v:string|null){if(!v)return "";const t=Date.parse(v);if(!Number.isFinite(t))return "";const h=Math.floor(Math.max(0,Date.now()-t)/3600000);return h<1?"Il y a moins d’une heure":h<24?"Il y a "+h+" h":h<48?"Hier":h<168?"Il y a "+Math.floor(h/24)+" j":new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",year:"numeric"}).format(t)}
export function DemoCard({item}:{item:DemoListing}){
 const [drop,setDrop]=useState(false);const [date,setDate]=useState("");const href="/annonce/"+encodeURIComponent(item.slug??"");
 useEffect(()=>{setDate(dateLabel(item.publishedAt));if(item.priceMinor==null)return;const all=load<Record<string,{last:number;previous?:number}>>("prices",{});const prev=all[item.id];const previous=prev&&prev.last!==item.priceMinor?prev.last:prev?.previous;setDrop(typeof previous==="number"&&previous>item.priceMinor);all[item.id]={last:item.priceMinor,previous};const keys=Object.keys(all);for(const k of keys.slice(0,Math.max(0,keys.length-400)))delete all[k];save("prices",all)},[item.id,item.priceMinor,item.publishedAt]);
 function viewed(){const rows=load<DemoListing[]>("recent",[]);save("recent",[item,...rows.filter(x=>x.id!==item.id)].slice(0,6));window.dispatchEvent(new Event("pa:home-recent"))}
 const pro=item.sellerReputation?.kind==="PROFESSIONNEL"||item.sellerReputation?.hasStore===true;
 return <article className="ad" data-slug={item.slug??undefined}>{pro&&<span className="probadge">PRO</span>}<a className="visual" href={href} onClick={viewed} aria-label={item.title??item.category.name}>{item.imageUrl?<img src={listingCardImage(item.imageUrl)} alt={item.title??item.category.name} loading="lazy" decoding="async"/>:<ListingCategoryPlaceholder category={item.category}/>}</a><FavoriteButton listingId={item.id} compact className="fav"/><div className="adbody"><small className="category-label" title={item.category.name}>{item.category.name}</small><a className="adtitle" href={href} onClick={viewed}>{item.title??item.category.name}</a><strong>{formatListingPrice(item.priceMinor,item.currency,{domain:item.category.domain,transactionType:typeof item.property?.transactionType==="string"?item.property.transactionType:null})}</strong><div className="preview-ad-meta"><div className="ad-meta-line"><span className="city" title={item.city??"France"}><AppIcon name="location"/><span>{item.city??"France"}</span></span><time className="ad-date" dateTime={item.publishedAt??undefined} title={date} aria-label={date||undefined}>{date.replace(/^Il y a moins d’une heure$/, "< 1 h").replace(/^Il y a /, "").replace(/ (20\d{2})$/, (full,year)=>Number(year)===new Date().getFullYear()?"":full)}</time></div><div className="ad-badges" aria-label="Avantages de l’annonce">{item.sellerReputation?.verified===true&&<span className="verified" title="Vendeur vérifié" aria-label="Vendeur vérifié"><AppIcon name="circle-check"/><span>Vérifié</span></span>}{drop&&<span className="price-down" title="Baisse constatée sur cet appareil" aria-label="Prix en baisse">↓ Prix</span>}{item.commerce?.securePaymentEnabled&&<span className="ad-service-badge" title="Paiement sécurisé" aria-label="Paiement sécurisé"><AppIcon name="shield"/></span>}{item.commerce?.shippingEnabled&&<span className="ad-service-badge" title="Livraison possible" aria-label="Livraison possible"><AppIcon name="truck"/></span>}</div></div></div></article>
}
export function RecentViewed(){const [items,setItems]=useState<DemoListing[]>([]);useEffect(()=>{const read=()=>setItems(load<DemoListing[]>("recent",[]).filter(x=>x?.id&&x?.slug));read();window.addEventListener("pa:home-recent",read);return()=>window.removeEventListener("pa:home-recent",read)},[]);return items.length?<section className="feature smart-feed" id="recently-viewed"><div className="sectionhead"><div><h2>Dernières annonces consultées</h2><p>Retrouvez les annonces que vous avez ouvertes.</p></div></div><div className="cards">{items.map(x=><DemoCard item={x} key={x.id}/>)}</div></section>:null}
type Category={slug:string;name:string};
export function LatestDemoFeed({initial,categories}:{initial:DemoListing[];categories:Category[]}){
 const [items,setItems]=useState(initial),[category,setCategory]=useState(""),[lo,setLo]=useState(""),[hi,setHi]=useState(""),[sort,setSort]=useState("recent"),[loading,setLoading]=useState(false),[error,setError]=useState(false);
 const first=useRef(true);
 useEffect(()=>{if(first.current){first.current=false;return}const abort=new AbortController();const timer=setTimeout(async()=>{setLoading(true);setError(false);const params=new URLSearchParams({limit:"10",sort});if(category)params.set("category",category);if(lo)params.set("minPrice",lo);if(hi)params.set("maxPrice",hi);try{const r=await fetch(api+"/search?"+params,{signal:abort.signal,cache:"no-store"});if(!r.ok)throw Error();const p=await r.json();if(!abort.signal.aborted)setItems((p.items??[]).filter((x:DemoListing)=>x.slug))}catch{if(!abort.signal.aborted){setError(true);setItems([])}}finally{if(!abort.signal.aborted)setLoading(false)}},180);return()=>{clearTimeout(timer);abort.abort()}},[category,lo,hi,sort]);
 const search=new URLSearchParams({sort});if(category)search.set("category",category);if(lo)search.set("minPrice",lo);if(hi)search.set("maxPrice",hi);
 return <section className="feature latest" id="latest"><div className="sectionhead"><h2>Annonces récentes</h2><a className="link" href={"/recherche?"+search}>Tout afficher →</a></div><div className="chips"><button className={!category?"active":""} onClick={()=>setCategory("")}>Toutes</button>{categories.map(c=><button key={c.slug} className={category===c.slug?"active":""} onClick={()=>setCategory(c.slug)}>{c.name}</button>)}</div><div className="filters"><input type="number" min="0" placeholder="Prix min. €" aria-label="Prix minimum" value={lo} onChange={e=>setLo(e.target.value)}/><input type="number" min="0" placeholder="Prix max. €" aria-label="Prix maximum" value={hi} onChange={e=>setHi(e.target.value)}/><select aria-label="Tri" value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">Plus récentes</option><option value="price_asc">Prix croissant</option><option value="price_desc">Prix décroissant</option></select><button className="link" onClick={()=>{setCategory("");setLo("");setHi("");setSort("recent");setItems(initial)}}>Réinitialiser</button></div><div className="cards" id="results" aria-busy={loading}>{items.map(x=><DemoCard item={x} key={x.id}/>)}{!items.length&&<p className="empty">{loading?"Recherche…":error?"Impossible de charger les annonces. Réessayez.":"Aucune annonce correspondante."}</p>}</div></section>
}
export function NearbyDemoFeed(){
 const [state,setState]=useState<"locating"|"ready"|"denied"|"error">("locating"),[city,setCity]=useState(""),[items,setItems]=useState<DemoListing[]>([]),[total,setTotal]=useState(0),[link,setLink]=useState("/recherche");
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const abort=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
  async function locate(){
   if(!navigator.geolocation){setState("error");return}
   setState("locating");setCity("");setItems([]);setTotal(0);setLink("/recherche");
   try{
    const permission=await navigator.permissions?.query({name:"geolocation"}).catch(()=>null);
    if(abort.signal.aborted)return;
    if(permission?.state==="denied"){setState("denied");return}
    const position=await new Promise<GeolocationPosition>((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:false,timeout:9000,maximumAge:300000}));
    if(abort.signal.aborted)return;
    // Approximate to about 1 km before sharing; never persist coordinates or the short-lived token.
    const latitude=Number(position.coords.latitude.toFixed(2)),longitude=Number(position.coords.longitude.toFixed(2));
    const r=await fetch(api+"/search/around-me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({latitude,longitude}),signal:abort.signal,cache:"no-store"});
    if(!r.ok)throw Error("location_unavailable");
    const loc=await r.json() as {city?:string;nearToken?:string};if(!loc.city||!loc.nearToken)throw Error("location_unavailable");
    const params=new URLSearchParams({near:loc.nearToken,city:loc.city,radiusKm:"25"});
    const result=await fetch(api+"/search?"+params.toString()+"&limit=6&sort=recent",{signal:abort.signal,cache:"no-store"});if(!result.ok)throw Error("search_unavailable");
    const data=await result.json() as {items?:DemoListing[];total?:number};if(abort.signal.aborted)return;
    setCity(loc.city);setItems((data.items??[]).filter(x=>x.slug));setTotal(Math.max(0,Number(data.total)||0));setLink("/recherche?"+params.toString());setState("ready");
   }catch(e){if(!abort.signal.aborted)setState((e as GeolocationPositionError)?.code===1?"denied":"error")}
  }
  timer=setTimeout(()=>void locate(),0);return()=>{clearTimeout(timer);abort.abort()};
 },[attempt]);
 return <section className="feature preview-feed category-feed nearby-auto" id="preview-nearby"><div className="sectionhead"><div><h2>Près de chez vous</h2><p>Les annonces à proximité de votre position.</p></div></div><div className="nearby-location-bar"><div className="nearby-location-icon"><AppIcon name="location"/></div><div className="nearby-location-copy" role="status" aria-live="polite"><strong>{state==="ready"?city:state==="locating"?"Localisation en cours…":state==="denied"?"Localisation non autorisée":"Localisation indisponible"}</strong><small>{state==="ready"?`${total} annonce${total!==1?"s":""} dans un rayon de 25 km`:state==="locating"?"Autorisez l’accès à votre position si demandé.":state==="denied"?"Autorisez la localisation dans les réglages de votre appareil.":"Vérifiez votre connexion et réessayez."}</small></div><button type="button" className={`nearby-refresh${state==="ready"?" nearby-refresh-compact":""}`} disabled={state==="locating"} aria-label={state==="ready"?"Actualiser ma localisation":"Me localiser"} title={state==="ready"?"Actualiser ma localisation":"Me localiser"} onClick={()=>setAttempt(n=>n+1)}>{state==="ready"?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 8a7 7 0 0 1 11.6-2.5L20 9M4 15l2.9 3.5A7 7 0 0 0 18.5 16"/></svg>:<><AppIcon name="location"/><span>Me localiser</span></>}</button></div>{state==="ready"&&items.length>0&&<div className="cards">{items.map(x=><DemoCard item={x} key={x.id}/>)}</div>}{state==="ready"&&items.length===0&&<p className="nearby-empty">Aucune annonce dans un rayon de 25 km pour le moment.</p>}{state==="ready"?<a className="nearby-all" href={link}>Voir les annonces autour de moi <AppIcon name="arrow-right"/></a>:state!=="locating"&&<a className="nearby-all" href="/recherche">Explorer les annonces <AppIcon name="arrow-right"/></a>}</section>
}
export function HomeThemeButton(){const [dark,setDark]=useState(false);useEffect(()=>{const v=load<boolean>("dark",false);setDark(v);document.documentElement.dataset.paHomeTheme=v?"dark":"light";return()=>{delete document.documentElement.dataset.paHomeTheme}},[]);return <button id="theme" className="nav-icon theme-toggle" type="button" onClick={()=>{const v=!dark;setDark(v);save("dark",v);document.documentElement.dataset.paHomeTheme=v?"dark":"light"}} aria-label={dark?"Activer le mode clair":"Activer le mode sombre"} title={dark?"Mode clair":"Mode sombre"} aria-pressed={dark}><AppIcon name={dark?"sun":"moon"}/></button>}

/** Rotate the discovery selection on each visit/reload, while keeping SSR deterministic. */
export function RotatingDiscovery({pool}:{pool:DemoListing[]}){
 const [items,setItems]=useState(()=>pool.slice(0,6));
 useEffect(()=>{
  const unique=[...new Map(pool.filter(item=>item.id&&item.slug).map(item=>[item.id,item])).values()];
  if(!unique.length){setItems([]);return}
  const prior=new Set(load<string[]>("discovery-last",[]));
  function shuffled(rows:DemoListing[]){
   const result=[...rows];
   for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j]!,result[i]!]}
   return result;
  }
  const picked=[...shuffled(unique.filter(item=>!prior.has(item.id))),...shuffled(unique.filter(item=>prior.has(item.id)))].slice(0,6);
  save("discovery-last",picked.map(item=>item.id));
  setItems(picked);
 },[pool]);
 return <div className="cards" data-discovery-rotating="true">{items.map(item=><DemoCard key={item.id} item={item}/>)}{!items.length&&<p className="empty">Aucune annonce disponible pour le moment.</p>}</div>
}

/** Local-only interest history; request at most three public category feeds, no account profile. */
export function PersonalizedDemoFeed({initial}:{initial:DemoListing[]}){
 const [items,setItems]=useState(initial),[personal,setPersonal]=useState(false),[optout,setOptout]=useState(false),[ready,setReady]=useState(false),[revision,setRevision]=useState(0),[reason,setReason]=useState("");
 useEffect(()=>{setOptout(load<boolean>("recommend-optout",false));setReady(true)},[]);
 useEffect(()=>{
  if(!ready||optout){setItems(initial);setPersonal(false);setReason("");return}
  type Interest={slug:string;id:string;at:number};const raw=load<Interest[]>("interests",[]),old=load<Interest|null>("interest",null);
  const history=(Array.isArray(raw)&&raw.length?raw:old?[old]:[]).filter(x=>x&&typeof x.id==="string"&&typeof x.slug==="string"&&/^[a-z0-9-]{1,120}$/.test(x.slug)&&Number.isFinite(x.at)&&x.at>Date.now()-30*86400000).slice(0,12);
  if(!history.length){setItems(initial);setPersonal(false);setReason("");return}
  const weights=new Map<string,number>();history.forEach((h,i)=>weights.set(h.slug,(weights.get(h.slug)??0)+1/(1+i*.25)));const cats=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([slug])=>slug);
  const controller=new AbortController();const seen=new Set(history.map(x=>x.id));
  Promise.all(cats.map(async slug=>{try{const r=await fetch(api+"/search?"+new URLSearchParams({category:slug,limit:"12",sort:"recent"}),{signal:controller.signal,cache:"no-store",credentials:"omit"});if(!r.ok)return [];const p=await r.json();return (p.items??[]).filter((x:DemoListing)=>x.slug&&!seen.has(x.id)) as DemoListing[]}catch{return [] as DemoListing[]}})).then(groups=>{if(controller.signal.aborted)return;const picked:DemoListing[]=[];const ids=new Set<string>();for(let i=0;i<12&&picked.length<6;i++)for(const g of groups){const item=g[i];if(item&&!ids.has(item.id)&&picked.length<6){ids.add(item.id);picked.push(item)}}if(picked.length){setItems(picked);setPersonal(true);setReason([...new Set(picked.map(x=>x.category.name))].slice(0,3).join(" · "))}else{setItems(initial);setPersonal(false);setReason("")}});
  return()=>controller.abort();
 },[initial,optout,ready,revision]);
 function clearHistory(){try{localStorage.removeItem(storage+"interest");localStorage.removeItem(storage+"interests")}catch{}setPersonal(false);setItems(initial);setReason("");setRevision(v=>v+1)}
 function toggle(){const next=!optout;save("recommend-optout",next);clearHistory();setOptout(next)}
 return <section className="feature smart-feed" id="recommended"><div className="sectionhead"><div><h2>{personal?"Pour vous, selon vos visites":"À découvrir pour vous"}</h2><p>{personal?"Une sélection basée sur vos catégories consultées sur cet appareil.":"Une sélection d’annonces à explorer."}</p>{personal&&reason&&<small className="recommend-reason">{reason}</small>}</div></div><div className="cards">{items.map(x=><DemoCard item={x} key={x.id}/>)}{!items.length&&<p className="empty">Aucune annonce disponible pour le moment.</p>}</div><div className="recommend-controls"><button type="button" className="recommend-setting" onClick={toggle} disabled={!ready}>{optout?"Activer les suggestions personnalisées":"Désactiver les suggestions personnalisées"}</button>{!optout&&<button type="button" className="recommend-setting" onClick={clearHistory}>Effacer mes préférences</button>}</div><small className="recommend-privacy">Préférences conservées sur cet appareil pendant 30 jours.</small></section>
}
export function GuestBenefits(){
 const [guest,setGuest]=useState(false),[dismissed,setDismissed]=useState(true);
 useEffect(()=>{const a=new AbortController();setDismissed(load<number>("benefits-dismissed",0)>Date.now());fetch(api+"/auth/me",{credentials:"include",signal:a.signal,cache:"no-store"}).then(r=>{if(!a.signal.aborted)setGuest(r.status===401)}).catch(()=>{});return()=>a.abort()},[]);
 if(!guest||dismissed)return null;
 return <section className="feature guest-benefits" aria-label="Les avantages d’un compte gratuit"><button type="button" className="guest-benefits-close" aria-label="Masquer les avantages" onClick={()=>{save("benefits-dismissed",Date.now()+7*86400000);setDismissed(true)}}><AppIcon name="xmark"/></button><div className="guest-benefits-icon"><AppIcon name="user"/></div><div className="guest-benefits-copy"><h2>Vos bonnes affaires commencent ici</h2><p>Créez un compte gratuit pour profiter de tous vos avantages.</p><div className="guest-benefits-points"><span><AppIcon name="heart"/> Gardez vos favoris</span><span><AppIcon name="bell"/> Soyez alerté des baisses de prix</span><span><AppIcon name="message"/> Échangez avec les vendeurs</span></div><div className="guest-benefits-actions"><a href="/inscription">Créer mon compte gratuit <AppIcon name="arrow-right"/></a><a href="/connexion">Me connecter</a></div></div></section>
}
