import {prisma} from "@pa/database";
import {readStoredObjectBuffer} from "../src/storage.js";
import {embedVisual,VISUAL_MODEL} from "../src/visual-ai.js";
let indexed=0,failed=0,unavailable=0;
try{
 const health=await fetch("http://127.0.0.1:8767/health",{signal:AbortSignal.timeout(3000)});if(!health.ok)throw Error("model_unavailable");
 await prisma.$executeRawUnsafe(`DELETE FROM "ListingVisualEmbedding" v USING "ListingMedia" m,"Listing" l WHERE v."mediaId"=m.id AND l.id=m."listingId" AND (m.status<>'READY' OR l.status NOT IN ('PUBLISHED','PENDING'))`);
 for(let batch=0;batch<100;batch++){
  const rows=await prisma.$queryRawUnsafe<Array<{id:string;objectKey:string;updatedAt:Date}>>(`SELECT m.id,m."objectKey",m."updatedAt" FROM "ListingMedia" m JOIN "Listing" l ON l.id=m."listingId" LEFT JOIN "ListingVisualEmbedding" v ON v."mediaId"=m.id WHERE m.status='READY' AND l.status IN ('PUBLISHED','PENDING') AND m."publicUrl" IS NOT NULL AND (v."mediaId" IS NULL OR v."sourceUpdatedAt"<>m."updatedAt" OR v.model<>$1 OR (v.embedding IS NULL AND v."indexedAt"<now()-interval '24 hours')) ORDER BY (l.status='PENDING') DESC,m."isCover" DESC,m."createdAt" DESC LIMIT 40`,VISUAL_MODEL);
  if(!rows.length)break;
  for(let i=0;i<rows.length;i+=2){await Promise.all(rows.slice(i,i+2).map(async row=>{let vector:string|null=null;try{vector=JSON.stringify(await embedVisual(await readStoredObjectBuffer(row.objectKey,15*1024*1024)));indexed++}catch(e){if(e instanceof Error&&(/model_unavailable|fetch failed|timeout|abort/i.test(e.message)||e.name==="TimeoutError")){unavailable++;return}failed++}await prisma.$executeRawUnsafe(`INSERT INTO "ListingVisualEmbedding"("mediaId","sourceUpdatedAt",embedding,"indexedAt",model) SELECT m.id,m."updatedAt",$3::jsonb,now(),$4 FROM "ListingMedia" m WHERE m.id=$1 AND m."updatedAt"=$2 ON CONFLICT("mediaId") DO UPDATE SET "sourceUpdatedAt"=EXCLUDED."sourceUpdatedAt",embedding=EXCLUDED.embedding,"indexedAt"=now(),model=EXCLUDED.model`,row.id,row.updatedAt,vector,VISUAL_MODEL)}));if(unavailable>3)throw Error("model_unavailable")}
  if(batch%5===0)console.log(JSON.stringify({indexed,failed,unavailable}));
 }
 console.log(JSON.stringify({indexed,failed,unavailable}));
}finally{await prisma.$disconnect()}
