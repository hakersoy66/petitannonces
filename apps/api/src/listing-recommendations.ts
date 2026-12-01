import type {FastifyInstance} from "fastify";
import {prisma} from "@pa/database";
import {z} from "zod";
import {visualCosine,VISUAL_MODEL} from "./visual-ai.js";
import {enrichItems} from "./search.js";
export async function registerListingRecommendations(app:FastifyInstance){
 app.get("/public/recommendations/:id",async(req,reply)=>{
  const parsed=z.object({id:z.string().min(1).max(100).regex(/^[a-zA-Z0-9_-]+$/)}).safeParse(req.params);if(!parsed.success)return reply.code(400).send({error:"invalid_listing"});
  const source=await prisma.listing.findFirst({where:{id:parsed.data.id,status:"PUBLISHED",slug:{not:null},category:{isActive:true}},select:{id:true,categoryId:true,title:true,priceMinor:true,currency:true,category:{select:{domain:true,slug:true}}}});
  if(!source)return reply.code(404).send({error:"listing_not_found"});
  const items=await prisma.listing.findMany({where:{id:{not:source.id},status:"PUBLISHED",slug:{not:null},categoryId:source.categoryId},select:{id:true,sellerId:true,slug:true,title:true,priceMinor:true,currency:true,city:true,status:true,updatedAt:true,publishedAt:true,category:{select:{name:true,slug:true,domain:true}},vehicle:{select:{modelYear:true,mileageKm:true,fuel:true}},property:{select:{surfaceM2:true,rooms:true,transactionType:true}}},orderBy:[{publishedAt:"desc"},{id:"asc"}],take:250});
  const tokens=(s:string|null)=>new Set((s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!['avec','pour','dans','des','les','une','sur','bon','tres','etat','vente'].includes(w)));
  const st=tokens(source.title);const visual=new Map<string,number>();
  if(source.category.domain==="GENERAL"&&items.length){try{const vectors=await prisma.$queryRawUnsafe<Array<{listingId:string;embedding:number[]}>>(`SELECT m."listingId",e.embedding FROM "ListingVisualEmbedding" e JOIN "ListingMedia" m ON m.id=e."mediaId" AND m."updatedAt"=e."sourceUpdatedAt" WHERE m.status='READY' AND e.model=$1 AND e.embedding IS NOT NULL AND m."listingId"=ANY($2::text[]) AND m."isCover"=true LIMIT 1000`,VISUAL_MODEL,[source.id,...items.map(x=>x.id)]);const anchor=vectors.find(x=>x.listingId===source.id);if(anchor)for(const v of vectors){if(v.listingId===source.id)continue;const score=visualCosine(anchor.embedding,v.embedding);if(score>=.68)visual.set(v.listingId,Math.max(score,visual.get(v.listingId)??0));}}catch{/* Category fallback remains available. */}}
  const ranked=items.map((item,i)=>{const t=tokens(item.title),overlap=[...st].filter(x=>t.has(x)).length/Math.max(1,new Set([...st,...t]).size);const price=source.category.domain==="GENERAL"&&source.currency===item.currency&&source.priceMinor&&item.priceMinor?Math.exp(-Math.abs(Math.log(item.priceMinor/source.priceMinor))):0;const cosine=visual.get(item.id);return {item,score:(cosine===undefined?0:2+cosine)+overlap*.5+price*.2+.15*(1-i/Math.max(1,items.length)),reason:cosine===undefined?"category":"visual"}}).sort((a,b)=>b.score-a.score).slice(0,6);
  const enriched=await enrichItems(ranked.map(x=>x.item));const reasons=new Map(ranked.map(x=>[x.item.id,x.reason]));reply.header("Cache-Control","public, max-age=60, s-maxage=120");return reply.send({items:enriched.map(x=>({...x,recommendationReason:reasons.get(x.id)})),mode:ranked.some(x=>x.reason==="visual")?"visual":"category"});
 });
}
