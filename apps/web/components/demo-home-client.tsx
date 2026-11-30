"use client";
import {useEffect,useRef,useState} from "react";
import {AppIcon} from "./app-icon";
import {FavoriteButton} from "./favorite-button";
import {ListingCategoryPlaceholder} from "./listing-category-placeholder";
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
 return <article className="ad" data-slug={item.slug??undefined}>{pro&&<span className="probadge">PRO</span>}<a className="visual" href={href} onClick={viewed} aria-label={item.title??item.category.name}>{item.imageUrl?<img src={item.imageUrl} alt={item.title??item.category.name} loading="lazy" decoding="async"/>:<ListingCategoryPlaceholder category={item.category}/>}</a><FavoriteButton listingId={item.id} compact className="fav"/><div className="adbody"><small className="category-label">{item.category.name}</small><a className="adtitle" href={href} onClick={viewed}>{item.title??item.category.name}</a><strong>{formatListingPrice(item.priceMinor,item.currency,{domain:item.category.domain,transactionType:typeof item.property?.transactionType==="string"?item.property.transactionType:null})}</strong><span className="city"><AppIcon name="location"/> {item.city??"France"}</span><div className="preview-ad-meta">{date&&<span>{date}</span>}{item.sellerReputation?.verified===true&&<span className="verified">✓ Vendeur vérifié</span>}{drop&&<span className="price-down" title="Baisse constatée sur cet appareil">Prix en baisse</span>}{item.commerce?.securePaymentEnabled&&<span title="Paiement sécurisé"><AppIcon name="shield"/></span>}{item.commerce?.shippingEnabled&&<span title="Livraison possible"><AppIcon name="truck"/></span>}</div></div></article>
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
export function NearbyDemoFeed({cities}:{cities:{city:string;slug:string}[]}){const [city,setCity]=useState(""),[items,setItems]=useState<DemoListing[]>([]),[loading,setLoading]=useState(false);useEffect(()=>{setCity(load<string>("city",""))},[]);useEffect(()=>{if(!city){setItems([]);return}const a=new AbortController();setLoading(true);fetch(api+"/search?"+new URLSearchParams({city,limit:"6",sort:"recent"}),{signal:a.signal,cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(p=>{if(!a.signal.aborted)setItems((p.items??[]).filter((x:DemoListing)=>x.slug))}).catch(()=>{if(!a.signal.aborted)setItems([])}).finally(()=>{if(!a.signal.aborted)setLoading(false)});return()=>a.abort()},[city]);return <section className="feature preview-feed category-feed" id="preview-nearby"><div className="sectionhead"><div><h2>Près de chez vous</h2><p>Choisissez une ville pour découvrir les annonces locales.</p></div><select className="preview-city-select" aria-label="Choisir ma ville" value={city} onChange={e=>{setCity(e.target.value);save("city",e.target.value)}}><option value="">Choisir ma ville</option>{cities.map(x=><option key={x.slug} value={x.city}>{x.city}</option>)}</select></div><div className="cards">{items.map(x=><DemoCard item={x} key={x.id}/>)}{!items.length&&<p className="empty">{loading?"Recherche…":city?"Aucune annonce disponible.":"Sélectionnez votre ville pour retrouver les annonces locales."}</p>}</div></section>}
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

/** Recommendations are based on the last category viewed on this device only. */
export function PersonalizedDemoFeed({initial}:{initial:DemoListing[]}){
 const [items,setItems]=useState(initial),[personal,setPersonal]=useState(false),[optout,setOptout]=useState(false);
 useEffect(()=>{
  const disabled=load<boolean>("recommend-optout",false);setOptout(disabled);if(disabled)return;
  const interest=load<{slug:string;id:string;at:number}|null>("interest",null);
  if(!interest?.slug||Date.now()-interest.at>30*86400000)return;
  const a=new AbortController();fetch(api+"/search?"+new URLSearchParams({category:interest.slug,limit:"12",sort:"recent"}),{signal:a.signal,cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(p=>{if(a.signal.aborted)return;const rows=(p.items??[]).filter((x:DemoListing)=>x.slug&&x.id!==interest.id).slice(0,6);if(rows.length){setItems(rows);setPersonal(true)}}).catch(()=>{});return()=>a.abort();
 },[initial]);
 function toggle(){const next=!optout;save("recommend-optout",next);try{localStorage.removeItem(storage+"interest")}catch{}setOptout(next);setPersonal(false);setItems(initial)}
 return <section className="feature smart-feed" id="recommended"><div className="sectionhead"><div><h2>{personal?"Pour vous, selon vos visites":"À découvrir pour vous"}</h2><p>{personal?"Des annonces de la dernière catégorie que vous avez consultée.":"Une sélection d’annonces à explorer."}</p></div></div><div className="cards">{items.map(x=><DemoCard item={x} key={x.id}/>)}{!items.length&&<p className="empty">Aucune annonce disponible pour le moment.</p>}</div><button type="button" className="recommend-setting" onClick={toggle}>{optout?"Activer les suggestions personnalisées":"Désactiver les suggestions personnalisées"}</button></section>
}
export function GuestBenefits(){
 const [guest,setGuest]=useState(false),[dismissed,setDismissed]=useState(true);
 useEffect(()=>{const a=new AbortController();setDismissed(load<number>("benefits-dismissed",0)>Date.now());fetch(api+"/auth/me",{credentials:"include",signal:a.signal,cache:"no-store"}).then(r=>{if(!a.signal.aborted)setGuest(r.status===401)}).catch(()=>{});return()=>a.abort()},[]);
 if(!guest||dismissed)return null;
 return <section className="feature guest-benefits" aria-label="Les avantages d’un compte gratuit"><button type="button" className="guest-benefits-close" aria-label="Masquer les avantages" onClick={()=>{save("benefits-dismissed",Date.now()+7*86400000);setDismissed(true)}}><AppIcon name="xmark"/></button><div className="guest-benefits-icon"><AppIcon name="user"/></div><div className="guest-benefits-copy"><h2>Vos bonnes affaires commencent ici</h2><p>Créez un compte gratuit pour profiter de tous vos avantages.</p><div className="guest-benefits-points"><span><AppIcon name="heart"/> Gardez vos favoris</span><span><AppIcon name="bell"/> Soyez alerté des baisses de prix</span><span><AppIcon name="message"/> Échangez avec les vendeurs</span></div><div className="guest-benefits-actions"><a href="/inscription">Créer mon compte gratuit <AppIcon name="arrow-right"/></a><a href="/connexion">Me connecter</a></div></div></section>
}
