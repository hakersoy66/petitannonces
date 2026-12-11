// Client-only Google Maps provider. A dedicated browser-restricted key is required.
type Point={id:string;slug:string|null;title:string|null;priceMinor:number|null;currency:string;city:string|null;imageUrl:string|null;latitude:number;longitude:number;category?:{name:string;slug:string}};
type Bounds={north:number;south:number;east:number;west:number};
type Options={node:HTMLDivElement;key:string;points:Point[];bounds:Bounds|null;embedded:boolean;coarse:boolean;onReady:()=>void;onMove:(b:Bounds)=>void;onFailure:()=>void};
let loader:Promise<any>|null=null;
function loadGoogle(key:string){
 const w=window as any;if(w.google?.maps?.Map)return Promise.resolve(w.google.maps);if(loader)return loader;
 loader=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.id='pa-google-search-js';const callback='paGoogleSearchReady';let timer:number;
  const finish=(ok:boolean)=>{window.clearTimeout(timer);delete w[callback];if(ok&&w.google?.maps?.Map)resolve(w.google.maps);else{script.remove();loader=null;reject(new Error('google_map_unavailable'))}};
  w[callback]=()=>finish(true);script.onerror=()=>finish(false);timer=window.setTimeout(()=>finish(false),12000);
  script.async=true;script.src='https://maps.googleapis.com/maps/api/js?'+new URLSearchParams({key,v:'weekly',language:'fr',region:'FR',loading:'async',callback});document.head.appendChild(script);
 });return loader;
}
function price(p:Point){return p.priceMinor==null?'Voir':new Intl.NumberFormat('fr-FR',{style:'currency',currency:p.currency,maximumFractionDigits:p.priceMinor%100===0?0:2}).format(p.priceMinor/100)}
export function mountGoogleSearchMap(o:Options){
 let disposed=false,failed=false,map:any,info:any,markers:any[]=[],listeners:any[]=[],timer:number|undefined,armed=false,lastZoom=-1;const w=window as any;const oldAuth=w.gm_authFailure;
 const fail=()=>{if(disposed||failed)return;failed=true;o.onFailure()};const auth=()=>{fail();if(typeof oldAuth==='function')oldAuth()};w.gm_authFailure=auth;
 const clear=()=>{for(const m of markers){m.setMap(null);m.unbindAll?.()}markers=[]};
 const adapter={remove(){disposed=true;if(timer)window.clearTimeout(timer);clear();for(const l of listeners)l.remove?.();info?.close();if(w.gm_authFailure===auth)w.gm_authFailure=oldAuth;o.node.replaceChildren()},dragging:{enable(){map?.setOptions({gestureHandling:'greedy'})},disable(){map?.setOptions({gestureHandling:'none'})}},doubleClickZoom:{enable(){map?.setOptions({disableDoubleClickZoom:false})},disable(){map?.setOptions({disableDoubleClickZoom:true})}}};
 void loadGoogle(o.key).then(G=>{
  if(disposed||failed)return;
  const points=o.points.map(p=>({...p,latitude:Number(p.latitude.toFixed(2)),longitude:Number(p.longitude.toFixed(2))}));
  map=new G.Map(o.node,{center:{lat:46.603354,lng:1.888334},zoom:6,minZoom:3,maxZoom:15,mapTypeControl:false,streetViewControl:false,fullscreenControl:false,clickableIcons:false,gestureHandling:o.embedded?'greedy':o.coarse?'none':'cooperative',disableDoubleClickZoom:o.coarse&&!o.embedded,zoomControl:true});
  info=new G.InfoWindow({maxWidth:300});
  function show(bucket:Point[],marker:any){const panel=document.createElement('div');panel.className='pa-google-results-popup';for(const p of bucket){const row=document.createElement('a');row.href=p.slug?'/annonce/'+encodeURIComponent(p.slug):'/recherche';row.className='pa-google-popup-row';const title=document.createElement('strong');title.textContent=p.title??p.category?.name??'Annonce';const meta=document.createElement('span');meta.textContent=`${p.city??'France'} · ${price(p)}`;row.append(title,meta);panel.append(row)}info.setContent(panel);info.open({map,anchor:marker})}
  function render(){clear();const zoom=map.getZoom()??6;const step=Math.max(.01,Math.pow(2,10-zoom)*.12);const groups=new Map<string,Point[]>();for(const p of points){const k=`${Math.round(p.latitude/step)}:${Math.round(p.longitude/step)}`;const a=groups.get(k)??[];a.push(p);groups.set(k,a)}for(const bucket of groups.values()){const p=bucket[0]!;const pos={lat:bucket.reduce((a,x)=>a+x.latitude,0)/bucket.length,lng:bucket.reduce((a,x)=>a+x.longitude,0)/bucket.length};const label=bucket.length>1?`${bucket.length}`:price(p);const marker=new G.Marker({map,position:pos,title:bucket.length>1?`${bucket.length} annonces`:p.title??'Annonce',label:{text:label,color:'#fff',fontSize:'11px',fontWeight:'700'},icon:{path:'M -44,-14 L 44,-14 Q 49,-14 49,-9 L 49,9 Q 49,14 44,14 L 5,14 L 0,20 L -5,14 L -44,14 Q -49,14 -49,9 L -49,-9 Q -49,-14 -44,-14 Z',fillColor:'#1949b8',fillOpacity:1,strokeColor:'#ffffff',strokeWeight:1.5,scale:.8,labelOrigin:new G.Point(0,0)}});markers.push(marker);marker.addListener('click',()=>{if(bucket.length>1&&(map.getZoom()??6)<13){const b=new G.LatLngBounds();for(const x of bucket)b.extend({lat:x.latitude,lng:x.longitude});map.fitBounds(b,55);return}show(bucket,marker)})}}
  if(o.bounds)map.fitBounds(o.bounds,24);else if(points.length>1){const b=new G.LatLngBounds();for(const p of points)b.extend({lat:p.latitude,lng:p.longitude});map.fitBounds(b,45)}else if(points.length===1){map.setCenter({lat:points[0]!.latitude,lng:points[0]!.longitude});map.setZoom(12)}
  listeners.push(map.addListener('idle',()=>{if(disposed||failed)return;const z=map.getZoom()??6;if(z!==lastZoom){lastZoom=z;render()}const b=map.getBounds()?.toJSON();if(!armed){armed=true;o.onReady();return}if(b&&b.west<b.east)o.onMove(b)}));timer=window.setTimeout(()=>{if(!armed)fail()},12000);
 }).catch(fail);return adapter;
}
