import type {FastifyInstance} from "fastify";
import {prisma} from "@pa/database";
import {describeVisual,visualDistance,type VisualDescriptor} from "./visual-descriptor.js";
import {enrichItems} from "./search.js";
const limits=new Map<string,{count:number;until:number}>();let active=0;
export async function registerVisualSearch(app:FastifyInstance){
 app.post("/search/photo",{bodyLimit:5*1024*1024,onRequest:async(req,reply)=>{
  reply.header("Cache-Control","no-store");
  const now=Date.now();for(const [k,v] of limits)if(v.until<=now)limits.delete(k);
  if(limits.size>=10000&&!limits.has(req.ip))return reply.code(429).send({error:"photo_rate_limited"});
  const entry=limits.get(req.ip)??{count:0,until:now+60_000};if(entry.count>=6)return reply.code(429).send({error:"photo_rate_limited"});entry.count++;limits.set(req.ip,entry);
 }},async(req,reply)=>{
  if(!Buffer.isBuffer(req.body)||!/^image\/(jpeg|png|webp|avif|heic|heif)$/.test(String(req.headers["content-type"]??"").split(";")[0]??""))return reply.code(400).send({error:"invalid_photo"});
  if(active>=3)return reply.code(429).send({error:"photo_busy"});active++;
  try{
   const query=await describeVisual(req.body).catch(()=>null);if(!query)return reply.code(400).send({error:"invalid_photo"});
   const rows=await prisma.$queryRawUnsafe<Array<{listingId:string;mediaId:string;descriptor:VisualDescriptor}>>(`SELECT m."listingId",m.id AS "mediaId",v.descriptor FROM "ListingVisualIndex" v JOIN "ListingMedia" m ON m.id=v."mediaId" AND m."updatedAt"=v."sourceUpdatedAt" JOIN "Listing" l ON l.id=m."listingId" WHERE v.descriptor IS NOT NULL AND v.version=1 AND m.status='READY' AND l.status='PUBLISHED' AND l.slug IS NOT NULL ORDER BY m."isCover" DESC,m."createdAt" DESC LIMIT 20000`);
   if(!rows.length)return reply.code(503).send({error:"photo_index_preparing"});
   const matches=new Map<string,{distance:number;mediaId:string}>();for(const row of rows){const distance=visualDistance(query,row.descriptor);const old=matches.get(row.listingId);if(distance<=.29&&(!old||distance<old.distance))matches.set(row.listingId,{distance,mediaId:row.mediaId})}
   const ids=[...matches].sort((a,b)=>a[1].distance-b[1].distance).slice(0,24).map(([id])=>id);
   const listings=await prisma.listing.findMany({where:{id:{in:ids},status:"PUBLISHED",slug:{not:null}},select:{id:true,sellerId:true,slug:true,title:true,priceMinor:true,currency:true,city:true,category:{select:{name:true,slug:true,domain:true}},vehicle:{select:{modelYear:true,mileageKm:true,fuel:true}},property:{select:{surfaceM2:true,rooms:true,transactionType:true}}}});
   const enriched=await enrichItems(listings);const byId=new Map(enriched.map(x=>[x.id,x]));
   return reply.send({items:ids.flatMap(id=>{const item=byId.get(id),match=matches.get(id);return item&&match?[{...item,imageUrl:`/api/media/watermark/${encodeURIComponent(match.mediaId)}`,match:match.distance<.12?"close":"similar"}]:[]}),indexedPhotos:rows.length});
  }catch(reqError){req.log.warn({type:"visual_search_error"},"Visual search unavailable");return reply.code(503).send({error:"photo_unavailable"})}finally{active--}
 });
}
