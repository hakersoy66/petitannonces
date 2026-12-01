import {prisma} from "@pa/database";
import {readStoredObjectBuffer} from "../src/storage.js";
import {describeVisual} from "../src/visual-descriptor.js";
let indexed=0,failed=0;
try{
 await prisma.$executeRawUnsafe(`DELETE FROM "ListingVisualIndex" v USING "ListingMedia" m,"Listing" l WHERE v."mediaId"=m.id AND l.id=m."listingId" AND (m.status<>'READY' OR l.status NOT IN ('PUBLISHED','PENDING'))`);
 for(let batch=0;batch<100;batch++){
  const rows=await prisma.$queryRawUnsafe<Array<{id:string;objectKey:string;updatedAt:Date}>>(`SELECT m.id,m."objectKey",m."updatedAt" FROM "ListingMedia" m JOIN "Listing" l ON l.id=m."listingId" LEFT JOIN "ListingVisualIndex" v ON v."mediaId"=m.id WHERE m.status='READY' AND l.status IN ('PUBLISHED','PENDING') AND m."publicUrl" IS NOT NULL AND (v."mediaId" IS NULL OR v."sourceUpdatedAt"<>m."updatedAt" OR v.version<>1 OR (v.descriptor IS NULL AND v."indexedAt"<now()-interval '24 hours')) ORDER BY (l.status='PENDING') DESC,m."isCover" DESC,m."createdAt" DESC LIMIT 40`);
  if(!rows.length)break;
  for(let i=0;i<rows.length;i+=3)await Promise.all(rows.slice(i,i+3).map(async row=>{let descriptor:string|null=null;try{descriptor=JSON.stringify(await describeVisual(await readStoredObjectBuffer(row.objectKey,15*1024*1024)));indexed++}catch{failed++}await prisma.$executeRawUnsafe(`INSERT INTO "ListingVisualIndex"("mediaId","sourceUpdatedAt",descriptor,"indexedAt",version) SELECT m.id,m."updatedAt",$3::jsonb,now(),1 FROM "ListingMedia" m WHERE m.id=$1 AND m."updatedAt"=$2 ON CONFLICT("mediaId") DO UPDATE SET "sourceUpdatedAt"=EXCLUDED."sourceUpdatedAt",descriptor=EXCLUDED.descriptor,"indexedAt"=now(),version=1`,row.id,row.updatedAt,descriptor)}));
 }
 console.log(JSON.stringify({indexed,failed}));
}finally{await prisma.$disconnect()}
