import { createHash, createHmac, randomBytes } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '@pa/database';
import { z } from 'zod';
import { categoryAttributeDefinitions } from './category-attributes.js';
import { getBlockingSpamHold } from './listing-content-policy.js';
import { requireAdminRoles } from './rbac.js';

const SITE='https://petitannonces.fr';
const RESOURCE=SITE+'/api/chatgpt/mcp';
const CLIENT='https://chatgpt.com/oauth/client.json';
const CALLBACK='https://chatgpt.com/connector_platform_oauth_redirect';
const SCOPE='listings:manage';
const token=()=>randomBytes(32).toString('base64url');
const hash=(x:string)=>createHash('sha256').update(x).digest('hex');
const pkce=(x:string)=>createHash('sha256').update(x).digest('base64url');
// Stable, high-entropy values tied to the verified browser session prevent duplicate
// submissions or repeated consent page loads from invalidating the same request.
const consentValue=(sessionToken:string,purpose:'csrf'|'code',request:string,csrf='')=>createHmac('sha256',sessionToken).update(JSON.stringify(['petitannonces-chatgpt-v1',purpose,request,csrf])).digest('base64url');
const opaque=z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const field=z.string().trim().min(1).max(120);
const slug=z.string().regex(/^[a-z0-9-]{1,120}$/);
const id=z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const noArgs=z.object({}).strict();
const tokenRequest=z.discriminatedUnion('grant_type',[
 z.object({grant_type:z.literal('authorization_code'),client_id:z.literal(CLIENT),redirect_uri:z.literal(CALLBACK),resource:z.literal(RESOURCE),code:opaque,code_verifier:z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/)}).strict(),
 z.object({grant_type:z.literal('refresh_token'),client_id:z.literal(CLIENT),refresh_token:opaque,resource:z.literal(RESOURCE).optional(),scope:z.literal(SCOPE).optional()}).strict()
]);
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const security=[{type:'oauth2',scopes:[SCOPE]}];
const anonymous=[{type:'noauth'}];
const CHALLENGE=`Bearer resource_metadata="${SITE}/.well-known/oauth-protected-resource", scope="${SCOPE}"`;
const ALLOWED_IMAGE_HOST=/^(?:[a-z0-9-]+\.)*oaiusercontent\.com$/i;
const ALLOWED_AZURE_HOST=/^oaisd(?:mntpr|sorpr)[a-z0-9-]*\.blob\.core\.windows\.net$/i;
const MAX_IMAGE=8*1024*1024;
const ROOTS=new Set(['high-tech','enfants-bebe','maison-jardin','mode','sports-loisirs']);
// Add only the explicitly tested leaf, not the entire professional-equipment tree.
const EXTRA_PILOT_LEAVES=new Set(['manutention-levage']);
const pilotCategory=(category:{slug:string;domain:string;children:unknown[];parent?:{slug:string;parent?:{slug:string}|null}|null})=>category.domain==='GENERAL'&&category.children.length===0&&(ROOTS.has(category.parent?.parent?.slug??category.parent?.slug??category.slug)||EXTRA_PILOT_LEAVES.has(category.slug));
const photo=z.object({download_url:z.string().url().max(8192),file_id:z.string().min(1).max(200),mime_type:z.string().max(100).optional(),file_name:z.string().max(200).optional()}).strict();
const createDraft=z.object({category_slug:slug,title:z.string().trim().min(5).max(120),description:z.string().trim().min(20).max(12000),price_minor:z.number().int().min(0).max(100000000),city:field,postal_code:z.string().regex(/^\d{5}$/),attributes:z.array(z.object({attributeId:id,value:z.union([z.string().max(1000),z.number().finite(),z.boolean(),z.array(z.string().max(100)).max(30)])})).max(60),photos:z.array(photo).min(1).max(5),hand_delivery:z.literal(true),accepts_offers:z.boolean()}).strict();
const reviewSchema=z.object({listing_id:id}).strict();
const publicationConsents={termsAccepted:z.literal(true),rulesAccepted:z.literal(true),accuracyConfirmed:z.literal(true),professionalDisclosureConfirmed:z.literal(true)};
const publishSchema=reviewSchema.extend({review_token:opaque,...publicationConsents}).strict();
const quickSchema=createDraft.extend({...publicationConsents,ownershipConfirmed:z.literal(true),photosTransferConfirmed:z.literal(true),submissionConfirmed:z.literal(true)}).strict();
const policyLinks={terms_url:SITE+'/conditions-generales',privacy_url:SITE+'/confidentialite',cookies_url:SITE+'/cookies',rules_url:SITE+'/conformite',prohibited_url:SITE+'/articles-interdits'};
const defs={
 search_listings:{title:'Rechercher des annonces',description:'Rechercher des annonces publiques Petitannonces.fr et comparer les prix affichés (pas les prix de vente réels).',schema:z.object({q:field,city:field.optional(),category:slug.optional(),max_price_eur:z.number().nonnegative().max(1000000).optional()}).strict(),read:true},
 listing_categories:{title:'Catégories Petit Annonces',description:'Lister les catégories réelles et leurs identifiants. Utiliser avant de choisir une catégorie. Le dépôt ChatGPT prend en charge les catégories GENERAL de biens ordinaires des familles high-tech, enfants-bébé, maison-jardin, mode, sports-loisirs, ainsi que la catégorie Manutention - Levage (manutention-levage). Les autres catégories exigent le site.',schema:z.object({q:z.string().trim().max(120).optional()}).strict(),read:true},
 listing_fields:{title:'Caractéristiques de la catégorie',description:'Obtenir les attributs obligatoires et les options valides de la catégorie; demander au vendeur les valeurs inconnues, ne pas les inventer.',schema:z.object({category_slug:slug}).strict(),read:true},
 my_listings:{title:'Mes annonces',description:'Consulter les annonces du compte Petit Annonces connecté. Ne retourne pas de données de paiement ou coordonnées.',schema:noArgs,read:true,auth:true},
 create_listing_draft:{title:'Créer un brouillon avec photos',description:'Créer un brouillon non publié dans le compte connecté à partir de photos fournies par le vendeur. Demander son accord avant le transfert des photos; prix en centimes EUR, ville/code postal et remise en main propre confirmés. Réservé aux particuliers et catégories pilotes, dont Manutention - Levage. Ne publie pas. Ne jamais inventer un état, une marque, des caractéristiques ou des défauts. Pour les machines, ne pas déduire capacité, fonctionnement, entretien ni conformité de la photo; demander confirmation et suggérer des photos sans personnes.',schema:createDraft,read:false,auth:true,files:true},
 review_listing:{title:'Vérifier le brouillon',description:'Vérifier le brouillon, obtenir le récapitulatif et un jeton de confirmation. Montrer les informations, erreurs et liens des règles au vendeur. Ne publie pas; enregistre le jeton de revue temporaire.',schema:reviewSchema,read:false,auth:true},
 quick_submit_listing:{title:'Déposer une annonce en une confirmation',description:'Pour une demande de publication : résoudre la catégorie et les attributs obligatoires, regrouper les seules informations manquantes, puis afficher en une fois le titre, le texte, le prix, le lieu, les photos sélectionnées, les attributs, la remise et les offres; présenter les liens https://petitannonces.fr/conditions-generales, https://petitannonces.fr/confidentialite, https://petitannonces.fr/cookies, https://petitannonces.fr/conformite et https://petitannonces.fr/articles-interdits. Demander une confirmation explicite unique du transfert des photos, de l’exactitude, de la propriété du bien, du statut particulier, de l’acceptation des conditions/règles et de la soumission à la modération. Seulement après le oui explicite, appeler cet outil avec ces informations exactes. Ne jamais inventer un consentement, une caractéristique ou une conformité. Crée le brouillon, vérifie les contrôles normaux et le soumet si le récapitulatif correspond et sans avertissement; sinon le laisse en brouillon. Ne garantit pas une publication immédiate. Pour une simple préparation, utiliser create_listing_draft.',schema:quickSchema,read:false,auth:true,files:true},
 publish_listing:{title:'Soumettre à la modération',description:'Après review_listing, uniquement après confirmation explicite du vendeur des informations, conditions, règles et statut particulier, soumettre ce brouillon à la modération normale. Ne garantit pas publication immédiate. Ne jamais répondre vrai aux consentements à la place du vendeur.',schema:publishSchema,read:false,auth:true},
} as const;
function descriptors(){return Object.entries(defs).map(([name,d])=>{const schemas='auth' in d?security:anonymous;const meta:Record<string,unknown>={securitySchemes:schemas};if('files' in d)meta['openai/fileParams']=['photos'];return {name,title:d.title,description:d.description,inputSchema:z.toJSONSchema(d.schema,{target:'draft-07'}),annotations:{readOnlyHint:d.read,destructiveHint:false,idempotentHint:d.read,openWorldHint:name==='publish_listing'||name==='create_listing_draft'||name==='quick_submit_listing'},securitySchemes:schemas,_meta:meta}})}
const response=(data:unknown,isError=false)=>({content:[{type:'text',text:JSON.stringify(data)}],...(isError?{isError:true}:{})});
function noStore(reply:FastifyReply){reply.header('Cache-Control','private, no-store').header('Referrer-Policy','no-referrer').header('X-Robots-Tag','noindex, nofollow');}
function browserSession(req:FastifyRequest){const t=req.cookies.pa_session;return t?prisma.session.findUnique({where:{tokenHash:hash(t)},include:{user:{select:{id:true,status:true,kind:true,emailVerifiedAt:true,roles:true}}}}):null}
function activeSession(s:Awaited<ReturnType<typeof browserSession>>){return Boolean(s&&!s.revokedAt&&s.expiresAt>new Date()&&s.user.status==='ACTIVE'&&s.user.emailVerifiedAt&&s.user.roles.length===0)}
async function grant(req:FastifyRequest){const t=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];if(!t)return null;const rows=await prisma.$queryRaw<Array<{userId:string;sessionId:string;kind:string}>>`SELECT g."userId",g."sessionId",u."kind"::text AS kind FROM "ChatgptGrant" g JOIN "Session" s ON s.id=g."sessionId" AND s."userId"=g."userId" JOIN "User" u ON u.id=g."userId" WHERE g."accessHash"=${hash(t)} AND g."expiresAt">NOW() AND g."resource"=${RESOURCE} AND g."scope"=${SCOPE} AND s."revokedAt" IS NULL AND s."expiresAt">(NOW() AT TIME ZONE 'UTC') AND u.status='ACTIVE' AND u."emailVerifiedAt" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "UserAdminRole" WHERE "userId"=u.id)`;return rows[0]??null}
const SETTINGS_KEY="integration.chatgpt_publishing";
async function enabled(){const rows=await prisma.$queryRaw<Array<{value:unknown}>>`SELECT "value" FROM "AdminSetting" WHERE "key"=${SETTINGS_KEY}`;return rows[0]?.value===true}
async function ensureSchema(){
 await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS "ChatgptConsent" ("requestHash" TEXT PRIMARY KEY, "state" TEXT NOT NULL, "challenge" TEXT NOT NULL, "sessionId" TEXT REFERENCES "Session"(id) ON DELETE CASCADE, "csrfHash" TEXT, "expiresAt" TIMESTAMPTZ NOT NULL)`;
 await prisma.$executeRaw`ALTER TABLE "ChatgptConsent" ADD COLUMN IF NOT EXISTS "decision" TEXT`;
 await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS "ChatgptCode" ("codeHash" TEXT PRIMARY KEY,"sessionId" TEXT NOT NULL REFERENCES "Session"(id) ON DELETE CASCADE,"userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,"challenge" TEXT NOT NULL,"expiresAt" TIMESTAMPTZ NOT NULL)`;
 await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS "ChatgptGrant" ("accessHash" TEXT PRIMARY KEY,"sessionId" TEXT NOT NULL REFERENCES "Session"(id) ON DELETE CASCADE,"userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,"resource" TEXT NOT NULL,"scope" TEXT NOT NULL,"expiresAt" TIMESTAMPTZ NOT NULL)`;
 await prisma.$executeRaw`ALTER TABLE "ChatgptGrant" ADD COLUMN IF NOT EXISTS "familyId" TEXT`;
 await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS "ChatgptRefresh" ("refreshHash" TEXT PRIMARY KEY,"familyId" TEXT NOT NULL,"sessionId" TEXT NOT NULL REFERENCES "Session"(id) ON DELETE CASCADE,"userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,"resource" TEXT NOT NULL,"scope" TEXT NOT NULL,"expiresAt" TIMESTAMPTZ NOT NULL,"usedAt" TIMESTAMPTZ)`;
 await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS "ChatgptRefresh_family" ON "ChatgptRefresh" ("familyId")`;
 await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS "ChatgptGrant_family" ON "ChatgptGrant" ("familyId")`;
 await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS "ChatgptQuickOperation" ("userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,"requestHash" TEXT NOT NULL,"listingId" TEXT REFERENCES "Listing"(id) ON DELETE SET NULL,"result" JSONB,"createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),PRIMARY KEY ("userId","requestHash"))`;
 await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS "ChatgptAttempt" ("userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE, "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
 await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS "ChatgptAttempt_user_time" ON "ChatgptAttempt" ("userId","createdAt")`;
 await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS "ChatgptDraft" ("listingId" TEXT PRIMARY KEY REFERENCES "Listing"(id) ON DELETE CASCADE,"userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,"reviewHash" TEXT,"revision" TEXT,"reviewExpiresAt" TIMESTAMPTZ,"createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
}
async function cleanupExpired(){await prisma.$executeRaw`DELETE FROM "ChatgptConsent" WHERE "expiresAt"<NOW()`;await prisma.$executeRaw`DELETE FROM "ChatgptCode" WHERE "expiresAt"<NOW()`;await prisma.$executeRaw`DELETE FROM "ChatgptGrant" WHERE "expiresAt"<NOW()`;await prisma.$executeRaw`DELETE FROM "ChatgptRefresh" WHERE "expiresAt"<NOW()`;await prisma.$executeRaw`DELETE FROM "ChatgptQuickOperation" WHERE "createdAt"<NOW()-INTERVAL '7 days'`;await prisma.$executeRaw`DELETE FROM "ChatgptAttempt" WHERE "createdAt"<NOW()-INTERVAL '1 day'`;}
function authRedirect(state:string,fields:Record<string,string>){const u=new URL(CALLBACK);for(const [k,v] of Object.entries({...fields,state,iss:SITE}))u.searchParams.set(k,v);return u.toString()}
function html(reply:FastifyReply,body:string){noStore(reply);return reply.type('text/html; charset=utf-8').header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://chatgpt.com/connector_platform_oauth_redirect; frame-ancestors 'none'; base-uri 'none'").send(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Petit Annonces · ChatGPT</title><style>body{font:16px system-ui;background:#f4f7fc;color:#10243a;max-width:560px;margin:9vh auto;padding:20px}main{background:white;padding:28px;border-radius:20px;border:1px solid #dce5ef}h1{font-size:24px}button{border:0;border-radius:10px;padding:13px 20px;font:inherit;background:#155bd7;color:white;font-weight:650;cursor:pointer}button[name=deny]{background:#e8edf4;color:#10243a}p,li{line-height:1.55}small{color:#485872}</style><main><strong>Petit Annonces</strong>${body}</main></html>`)}
async function allowDraft(userId:string,listingId:string){const rows=await prisma.$queryRaw<Array<{ok:boolean}>>`SELECT EXISTS(SELECT 1 FROM "ChatgptDraft" d JOIN "Listing" l ON l.id=d."listingId" JOIN "Category" c ON c.id=l."categoryId" WHERE d."listingId"=${listingId} AND d."userId"=${userId} AND l."sellerId"=${userId} AND l.status='DRAFT' AND c.domain='GENERAL') AS ok`;return rows[0]?.ok===true}
async function downloadPhoto(file:z.infer<typeof photo>){const u=new URL(file.download_url);if(u.protocol!=='https:'||u.port||u.username||u.password||(!ALLOWED_IMAGE_HOST.test(u.hostname)&&!ALLOWED_AZURE_HOST.test(u.hostname)))throw new Error('unsupported_photo_origin');const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(12000)});if(!r.ok||!r.body)throw new Error('photo_download_failed');const mime=(r.headers.get('content-type')??'').split(';')[0]!.toLowerCase();const accepted=['image/jpeg','image/png','image/webp','image/avif','image/heic','image/heif'];const type=accepted.includes(mime)?mime:file.mime_type;if(!type||!accepted.includes(type))throw new Error('unsupported_photo_type');if(Number(r.headers.get('content-length'))>MAX_IMAGE)throw new Error('photo_too_large');const reader=r.body.getReader();const chunks:Buffer[]=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_IMAGE)throw new Error('photo_too_large');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>undefined)}if(!total)throw new Error('photo_empty');return{body:Buffer.concat(chunks),type}}
async function withSession<T>(userId:string,req:FastifyRequest,fn:(call:(method:'GET'|'POST'|'PUT'|'PATCH',url:string,payload?:any,mime?:string)=>Promise<any>)=>Promise<T>){const raw=token();const session=await prisma.session.create({data:{userId,tokenHash:hash(raw),expiresAt:new Date(Date.now()+120000),userAgent:'Petit Annonces ChatGPT internal'}});try{return await fn(async(method,url,payload,mime)=>{const r=await req.server.inject({method,url,remoteAddress:req.ip,headers:{authorization:`Bearer ${raw}`,'user-agent':'Petit Annonces ChatGPT',...(payload!==undefined?{'content-type':mime??'application/json'}:{})},...(payload===undefined?{}:{payload})});let b:any;try{b=r.json()}catch{b={error:'unexpected_api_response'}}if(r.statusCode>=400)throw Object.assign(new Error('listing_api_error'),{details:{error:b.error??'listing_api_error',message:b.message,errors:b.errors,issues:b.issues,redirect:b.redirect}});return b})}finally{await prisma.session.deleteMany({where:{id:session.id}}).catch(()=>undefined)}}
async function reviewRevision(userId:string,listingId:string,check:any){const listing=await prisma.listing.findUnique({where:{id:listingId,sellerId:userId},select:{updatedAt:true,attributes:{orderBy:{attributeId:'asc'},select:{attributeId:true,valueText:true,valueNumber:true,valueBoolean:true,valueJson:true}}}});const media=await prisma.$queryRaw<Array<{id:string;updatedAt:Date}>>`SELECT id,"updatedAt" FROM "ListingMedia" WHERE "listingId"=${listingId} ORDER BY id`;return hash(JSON.stringify({listing,media,summary:check.summary}))}
async function toolCall(name:keyof typeof defs,input:any,req:FastifyRequest,auth:Awaited<ReturnType<typeof grant>>):Promise<any>{
 if(name==='listing_categories'){const q=(input.q??'').toLowerCase();const cats=await prisma.category.findMany({where:{isActive:true},select:{slug:true,name:true,domain:true,parent:{select:{name:true,slug:true,parent:{select:{slug:true}}}},children:{where:{isActive:true},select:{id:true}}},orderBy:{name:'asc'}});return {categories:cats.filter(c=>!q||`${c.name} ${c.slug} ${c.parent?.name??''}`.toLowerCase().includes(q)).slice(0,200).map(c=>({slug:c.slug,name:c.name,domain:c.domain,parent:c.parent?.name,leaf:!c.children.length,chatgpt_draft_supported:pilotCategory(c)}))}}
 if(name==='listing_fields'){const c=await prisma.category.findUnique({where:{slug:input.category_slug,isActive:true}});if(!c)return{error:'category_not_found'};const fields=await categoryAttributeDefinitions(c.id);return{category:c.name,domain:c.domain,attributes:fields.map(f=>({id:f.id,key:f.key,type:f.type,required:f.required,options:f.options.map(o=>({value:o.value,label:o.label}))}))}}
 if(name==='search_listings'){const p=new URLSearchParams({q:input.q,limit:'12'});if(input.city)p.set('city',input.city);if(input.category)p.set('category',input.category);if(input.max_price_eur!==undefined)p.set('maxPrice',String(input.max_price_eur));const r=await req.server.inject({method:'GET',url:'/search?'+p});if(r.statusCode!==200)return{error:'search_unavailable'};const data=r.json() as {total:number;items:any[]};return{total:data.total,items:data.items.filter(x=>x.slug).map(x=>({title:x.title,price_minor:x.priceMinor,currency:x.currency,city:x.city,category:x.category?.name,url:SITE+'/annonce/'+encodeURIComponent(x.slug)}))}}
 if(!auth)throw new Error('authentication_required');
 if(name==='my_listings'){return{listings:await prisma.listing.findMany({where:{sellerId:auth.userId},select:{id:true,title:true,status:true,priceMinor:true,currency:true,slug:true,category:{select:{name:true}}},orderBy:{updatedAt:'desc'},take:30})}}
 if(auth.kind!=='PARTICULIER')return{error:'professional_accounts_use_website',url:SITE+'/deposer-une-annonce'};
 if(name==='quick_submit_listing'){
  const {termsAccepted,rulesAccepted,accuracyConfirmed,professionalDisclosureConfirmed,ownershipConfirmed,photosTransferConfirmed,submissionConfirmed,...draftInput}=input as z.infer<typeof quickSchema>;
  // One explicit seller approval covers this combined write. Existing draft, review,
  // publication and moderation paths remain authoritative; never auto-submit changes.
  if(new Set(draftInput.attributes.map(a=>a.attributeId)).size!==draftInput.attributes.length)return {error:'duplicate_attributes'};
  const fingerprint=hash(JSON.stringify({category:draftInput.category_slug,title:draftInput.title,description:draftInput.description,price:draftInput.price_minor,city:draftInput.city,postal:draftInput.postal_code,attributes:[...draftInput.attributes].sort((a,b)=>a.attributeId.localeCompare(b.attributeId)),photos:draftInput.photos.map(f=>f.file_id),offers:draftInput.accepts_offers}));
  const reserved=await prisma.$executeRaw`INSERT INTO "ChatgptQuickOperation" ("userId","requestHash") VALUES (${auth.userId},${fingerprint}) ON CONFLICT DO NOTHING`;
  if(!reserved){const old=await prisma.$queryRaw<Array<{result:unknown;listingId:string|null}>>`SELECT "result","listingId" FROM "ChatgptQuickOperation" WHERE "userId"=${auth.userId} AND "requestHash"=${fingerprint}`;return old[0]?.result??{error:'quick_submission_already_processing',listing_id:old[0]?.listingId,account_url:SITE+'/mon-compte/annonces'};}
  let listingId:string|undefined;
  const save=async(result:Record<string,unknown>)=>{await prisma.$executeRaw`UPDATE "ChatgptQuickOperation" SET "listingId"=${listingId??null},"result"=${JSON.stringify(result)}::jsonb WHERE "userId"=${auth.userId} AND "requestHash"=${fingerprint}`;return result};
  try{
   const draft=await toolCall('create_listing_draft',draftInput,req,auth);if(draft.status!=='DRAFT'||!draft.listing_id)return save(draft);
   listingId=draft.listing_id;await prisma.$executeRaw`UPDATE "ChatgptQuickOperation" SET "listingId"=${listingId} WHERE "userId"=${auth.userId} AND "requestHash"=${fingerprint}`;
   const check=await toolCall('review_listing',{listing_id:listingId},req,auth);
   const s=check.summary;
   const stored=await prisma.listing.findUnique({where:{id:listingId!,sellerId:auth.userId},select:{attributes:{select:{attributeId:true,valueText:true,valueNumber:true,valueBoolean:true,valueJson:true},orderBy:{attributeId:'asc'}}}});
   const storedAttributes=stored?.attributes.map(a=>({attributeId:a.attributeId,value:a.valueJson??a.valueNumber??a.valueBoolean??a.valueText}));
   const requestedAttributes=[...draftInput.attributes].sort((a,b)=>a.attributeId.localeCompare(b.attributeId));
   const sameAttributes=!!storedAttributes&&storedAttributes.length===requestedAttributes.length&&requestedAttributes.every(a=>storedAttributes.some(b=>a.attributeId===b.attributeId&&JSON.stringify(a.value)===JSON.stringify(b.value)));
   const same=sameAttributes&&check.ready===true&&Array.isArray(check.warnings)&&check.warnings.length===0&&s?.title===draftInput.title&&s.description===draftInput.description&&s.city===draftInput.city&&s.postalCode===draftInput.postal_code&&s.priceMinor===draftInput.price_minor&&s.currency==='EUR'&&s.category?.slug===draftInput.category_slug&&s.mediaCount===draftInput.photos.length&&s.commerce?.handDeliveryEnabled===true&&s.commerce.acceptsOffers===draftInput.accepts_offers&&s.commerce.securePaymentEnabled===false&&s.commerce.mondialRelayEnabled===false&&s.commerce.colissimoEnabled===false;
   if(!same){const {review_token:ignored,...safeCheck}=check;return save({status:'DRAFT',listing_id:listingId,edit_url:draft.edit_url,requires_review:true,review:safeCheck,message:'Brouillon enregistré. Vérifiez le récapitulatif ou les avertissements avant soumission.'})}
   const published=await toolCall('publish_listing',{listing_id:listingId,review_token:check.review_token,termsAccepted,rulesAccepted,accuracyConfirmed,professionalDisclosureConfirmed},req,auth);
   if(published.error)return save({status:'DRAFT',listing_id:listingId,edit_url:draft.edit_url,requires_review:true,publication:published});
   return save({...published,listing_id:listingId,photos:draft.photos});
  }catch(e){const details=(e as {details?:unknown})?.details;return save({error:'quick_submission_interrupted',listing_id:listingId,account_url:SITE+'/mon-compte/annonces',details:details??{message:'Vérifiez les annonces avant toute nouvelle tentative.'}})}
 }
 if(name==='create_listing_draft'){
  const c=await prisma.category.findUnique({where:{slug:input.category_slug,isActive:true},include:{children:{where:{isActive:true},select:{id:true}},parent:{include:{parent:true}}}});if(!c||!pilotCategory(c))return{error:'category_requires_website',url:SITE+'/deposer-une-annonce'};
  if(new Set(input.photos.map((f:{file_id:string})=>f.file_id)).size!==input.photos.length)return{error:"duplicate_photos"};
  const allowed=await prisma.$transaction(async tx=>{await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${"chatgpt:"+auth.userId}))::text`;const counts=await tx.$queryRaw<Array<{hour:number;day:number}>>`SELECT COUNT(*) FILTER(WHERE "createdAt">NOW()-INTERVAL '1 hour')::int AS hour,COUNT(*)::int AS day FROM "ChatgptAttempt" WHERE "userId"=${auth.userId} AND "createdAt">NOW()-INTERVAL '1 day'`;if((counts[0]?.hour??0)>=3||(counts[0]?.day??0)>=10)return false;await tx.$executeRaw`INSERT INTO "ChatgptAttempt" ("userId") VALUES (${auth.userId})`;return true});if(!allowed)return{error:"chatgpt_draft_rate_limit"};
  const images=await Promise.all((input.photos as z.infer<typeof photo>[]).map(downloadPhoto));
  return withSession(auth.userId,req,async call=>{let listingId:string|undefined;try{const created=await call('POST','/listings/drafts',{categoryId:c.id});listingId=created.listing.id;const path='/listings/'+encodeURIComponent(listingId!);await call('PATCH',path+'/basics',{title:input.title,description:input.description,city:input.city,postalCode:input.postal_code,priceMinor:input.price_minor,currency:'EUR'});if(input.attributes.length)await call('PUT',path+'/attributes',{values:input.attributes});await call('PUT',path+'/commerce-settings',{priceMinor:input.price_minor,acceptsOffers:input.accepts_offers,securePaymentEnabled:false,commissionPayer:'SELLER',handDeliveryEnabled:true,mondialRelayEnabled:false,colissimoEnabled:false});for(const image of images)await call('POST',path+'/media/upload-direct',image.body,image.type);await call('POST',path+'/save-draft',{});await prisma.$executeRaw`INSERT INTO "ChatgptDraft" ("listingId","userId") VALUES (${listingId!},${auth.userId}) ON CONFLICT DO NOTHING`;return{listing_id:listingId,status:'DRAFT',photos:images.length,edit_url:SITE+'/deposer-une-annonce?listingId='+encodeURIComponent(listingId!),next:'review_listing'}}catch(e){if(listingId)await call('POST','/listings/'+encodeURIComponent(listingId)+'/discard-transient',{}).catch(()=>undefined);throw e}})
 }
 if(!await allowDraft(auth.userId,input.listing_id))return{error:'chatgpt_draft_not_found'};
 const path='/listings/'+encodeURIComponent(input.listing_id);
 return withSession(auth.userId,req,async call=>{
  const check=await call('GET',path+'/publication-check');const revision=await reviewRevision(auth.userId,input.listing_id,check);
  const edit_url=SITE+'/deposer-une-annonce?listingId='+encodeURIComponent(input.listing_id);
  if(!check.ready)return{ready:false,errors:check.errors,issues:check.issues,phone_verification_required:check.phoneVerificationRequired,edit_url};
  if(name==='review_listing'){const review=token();await prisma.$executeRaw`UPDATE "ChatgptDraft" SET "reviewHash"=${hash(review)},"revision"=${revision},"reviewExpiresAt"=NOW()+INTERVAL '10 minutes' WHERE "listingId"=${input.listing_id} AND "userId"=${auth.userId}`;return{ready:true,summary:check.summary,warnings:check.warnings,review_token:review,...policyLinks,confirmation:'Confirmez les informations, les conditions et règles de publication, la propriété du bien et votre statut de particulier avant soumission.'}}
  const consumed=await prisma.$executeRaw`UPDATE "ChatgptDraft" SET "reviewHash"=NULL,"reviewExpiresAt"=NULL WHERE "listingId"=${input.listing_id} AND "userId"=${auth.userId} AND "reviewHash"=${hash(input.review_token)} AND "revision"=${revision} AND "reviewExpiresAt">NOW()`;if(!consumed)return{error:'review_required_or_expired',edit_url};
  const published=await call('POST',path+'/publish',{termsAccepted:input.termsAccepted,rulesAccepted:input.rulesAccepted,accuracyConfirmed:input.accuracyConfirmed,professionalDisclosureConfirmed:input.professionalDisclosureConfirmed});return{status:published.status,listing_id:published.listing?.id,moderation:published.moderation,account_url:SITE+'/mon-compte/annonces'};
 })
}

export async function registerChatgptMcp(app:FastifyInstance){
 await ensureSchema();
 app.get('/admin/chatgpt-integration',{preHandler:requireAdminRoles(['SUPER_ADMIN','ADMIN'])},async(_req,reply)=>reply.send({enabled:await enabled()}));
 app.put('/admin/chatgpt-integration',{preHandler:requireAdminRoles(['SUPER_ADMIN','ADMIN'])},async(req,reply)=>{
  const p=z.object({enabled:z.boolean(),reason:z.string().trim().min(5).max(500)}).strict().safeParse(req.body);if(!p.success)return reply.code(400).send({error:'invalid_request'});
  const raw=req.cookies.pa_session;if(!raw)return reply.code(401).send({error:'unauthenticated'});const s=await prisma.session.findUnique({where:{tokenHash:hash(raw)}});if(!s||s.revokedAt||s.expiresAt<=new Date())return reply.code(401).send({error:'unauthenticated'});
  await prisma.$transaction(async tx=>{await tx.$executeRaw`INSERT INTO "AdminSetting" ("key","value","updatedByUserId","updatedAt") VALUES (${SETTINGS_KEY},${JSON.stringify(p.data.enabled)}::jsonb,${s.userId},NOW()) ON CONFLICT ("key") DO UPDATE SET "value"=EXCLUDED."value","updatedByUserId"=EXCLUDED."updatedByUserId","updatedAt"=NOW()`;await tx.$executeRaw`INSERT INTO "AdminAuditEvent" ("id","actorUserId","action","entityType","entityId","metadata") VALUES (${token()},${s.userId},'CHATGPT_PUBLISHING_UPDATED','SYSTEM',${SETTINGS_KEY},${JSON.stringify(p.data)}::jsonb)`;if(!p.data.enabled){await tx.$executeRaw`DELETE FROM "ChatgptGrant"`;await tx.$executeRaw`DELETE FROM "ChatgptRefresh"`;await tx.$executeRaw`DELETE FROM "ChatgptCode"`;await tx.$executeRaw`DELETE FROM "ChatgptConsent"`}});return reply.send({enabled:p.data.enabled});
 });
 await app.register(async scope=>{
  scope.get('/chatgpt/oauth-protected-resource',async(_req,reply)=>reply.send({resource:RESOURCE,authorization_servers:[SITE],scopes_supported:[SCOPE],resource_policy_uri:SITE+'/confidentialite',resource_tos_uri:SITE+'/conditions-generales'}));
  scope.get('/chatgpt/oauth-authorization-server',async(_req,reply)=>reply.send({issuer:SITE,authorization_response_iss_parameter_supported:true,authorization_endpoint:SITE+'/api/chatgpt/authorize',token_endpoint:SITE+'/api/chatgpt/token',revocation_endpoint:SITE+'/api/chatgpt/revoke',revocation_endpoint_auth_methods_supported:['none'],client_id_metadata_document_supported:true,token_endpoint_auth_methods_supported:['none'],response_types_supported:['code'],grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],scopes_supported:[SCOPE]}));
  if(scope.hasContentTypeParser('application/x-www-form-urlencoded'))scope.removeContentTypeParser('application/x-www-form-urlencoded');
  scope.addContentTypeParser('application/x-www-form-urlencoded',{parseAs:'string',bodyLimit:8192},(_request,body,done)=>{try{const p=new URLSearchParams(String(body));if([...p.keys()].some(k=>p.getAll(k).length!==1))throw new Error('duplicate_form_parameter');done(null,Object.fromEntries(p))}catch(e){done(e as Error,undefined)}});
  scope.get('/chatgpt/authorize',async(req,reply)=>{
   noStore(reply);if(!await enabled())return reply.code(503).send({error:'integration_disabled'});
   const q=req.query as Record<string,unknown>;
   if(!q.request){
    const parsed=z.object({client_id:z.literal(CLIENT),redirect_uri:z.literal(CALLBACK),response_type:z.literal('code'),resource:z.literal(RESOURCE),scope:z.literal(SCOPE),state:z.string().min(1).max(500),code_challenge:opaque,code_challenge_method:z.literal('S256')}).safeParse(q);
    if(!parsed.success)return reply.code(400).send({error:'invalid_request'});
    const a=parsed.data;const requestKey=token();await cleanupExpired();await prisma.$executeRaw`INSERT INTO "ChatgptConsent" ("requestHash","state","challenge","expiresAt") VALUES (${hash(requestKey)},${a.state},${a.code_challenge},NOW()+INTERVAL '10 minutes')`;return reply.redirect('/api/chatgpt/authorize?request='+requestKey);
   }
   const parsed=opaque.safeParse(q.request);if(!parsed.success)return reply.code(400).send({error:'invalid_request'});const key=parsed.data;
   const rows=await prisma.$queryRaw<Array<{state:string;sessionId:string|null;decision:string|null}>>`SELECT "state","sessionId","decision" FROM "ChatgptConsent" WHERE "requestHash"=${hash(key)} AND "expiresAt">NOW()`;if(!rows.length)return reply.code(400).send({error:'expired_request'});
   const s=await browserSession(req);if(!s)return reply.redirect('/connexion?next='+encodeURIComponent('/api/chatgpt/authorize?request='+key));
   if(!activeSession(s)||await getBlockingSpamHold(req,s.user.id))return html(reply,'<h1>Connexion non autorisée</h1><p>Utilisez un compte vendeur actif, vérifié et sans privilèges administratifs.</p><p><a href="/mon-compte/securite">Sécurité du compte</a></p>');
   if(rows[0]!.decision){if(rows[0]!.sessionId!==s.id)return reply.code(403).send({error:'session_mismatch'});return html(reply,'<h1>Demande déjà traitée</h1><p>Retournez dans ChatGPT pour continuer. Si la connexion n’a pas abouti, lancez une nouvelle demande.</p>')}
   const csrf=consentValue(req.cookies.pa_session!,'csrf',key);const updated=await prisma.$executeRaw`UPDATE "ChatgptConsent" SET "sessionId"=${s.id},"csrfHash"=${hash(csrf)} WHERE "requestHash"=${hash(key)} AND "expiresAt">NOW() AND "decision" IS NULL AND ("sessionId" IS NULL OR "sessionId"=${s.id})`;if(!updated)return reply.code(403).send({error:'session_mismatch'});
   return html(reply,`<h1>Connecter ChatGPT</h1><p>Autoriser ChatGPT à accéder à vos annonces Petit Annonces et à créer des brouillons avec les photos que vous choisissez. Il pourra les soumettre à la modération après votre confirmation. Les photos seront hébergées par notre service média. Aucun accès aux messages, paiements ni paramètres de compte.</p><p>Vous pouvez interrompre l’accès depuis les paramètres ChatGPT ou en déconnectant la session Petit Annonces depuis la rubrique Sécurité. Le jeton d’accès expire en une heure maximum et peut être renouvelé automatiquement pendant 30 jours maximum, sans dépasser la durée de votre session Petit Annonces.</p><form method="post" action="/api/chatgpt/authorize"><input type="hidden" name="request" value="${escapeHtml(key)}"><input type="hidden" name="csrf" value="${escapeHtml(csrf)}"><button type="submit" name="approve" value="yes">Autoriser</button> <button type="submit" name="deny" value="yes">Refuser</button></form><p><small><a href="/confidentialite">Politique de confidentialité</a></small></p>`);
  });
  scope.post('/chatgpt/authorize',async(req,reply)=>{
   noStore(reply);if(!await enabled())return reply.code(503).send({error:'integration_disabled'});if(req.headers.origin!==SITE)return reply.code(403).send({error:'invalid_origin'});
   const p=z.object({request:opaque,csrf:opaque,approve:z.literal('yes').optional(),deny:z.literal('yes').optional()}).strict().safeParse(req.body);if(!p.success||Boolean(p.data.approve)===Boolean(p.data.deny))return reply.code(400).send({error:'invalid_request'});
   const s=await browserSession(req);if(!s||!activeSession(s)||await getBlockingSpamHold(req,s.user.id))return reply.code(403).send({error:'unauthenticated'});
   const code=consentValue(req.cookies.pa_session!,'code',p.data.request,p.data.csrf);const decision=p.data.approve?'approved':'denied';
   const result=await prisma.$transaction(async tx=>{
    const rows=await tx.$queryRaw<Array<{state:string;challenge:string;decision:string|null}>>`SELECT "state","challenge","decision" FROM "ChatgptConsent" WHERE "requestHash"=${hash(p.data.request)} AND "csrfHash"=${hash(p.data.csrf)} AND "sessionId"=${s.id} AND "expiresAt">NOW() FOR UPDATE`;
    const row=rows[0];if(!row)return {kind:'invalid'} as const;
    if(row.decision){
     if(row.decision!==decision)return {kind:'completed'} as const;
     if(decision==='approved'){
      const existing=await tx.$queryRaw<Array<{ok:boolean}>>`SELECT EXISTS(SELECT 1 FROM "ChatgptCode" WHERE "codeHash"=${hash(code)} AND "sessionId"=${s.id} AND "userId"=${s.user.id} AND "expiresAt">NOW()) AS ok`;
      if(!existing[0]?.ok)return {kind:'completed'} as const;
     }
     return {kind:'redirect',state:row.state} as const;
    }
    if(decision==='approved')await tx.$executeRaw`INSERT INTO "ChatgptCode" ("codeHash","sessionId","userId","challenge","expiresAt") VALUES (${hash(code)},${s.id},${s.user.id},${row.challenge},NOW()+INTERVAL '2 minutes')`;
    await tx.$executeRaw`UPDATE "ChatgptConsent" SET "decision"=${decision} WHERE "requestHash"=${hash(p.data.request)}`;
    return {kind:'redirect',state:row.state} as const;
   });
   if(result.kind==='invalid')return html(reply.code(400),'<h1>Demande expirée ou invalide</h1><p>Retournez dans ChatGPT et relancez la connexion. Aucun nouvel accès n’a été accordé.</p>');
   if(result.kind==='completed')return html(reply,'<h1>Demande déjà traitée</h1><p>Retournez dans ChatGPT. Si nécessaire, lancez une nouvelle demande de connexion.</p>');
   return reply.redirect(authRedirect(result.state,decision==='approved'?{code}:{error:'access_denied'}),303);
  });
  scope.post('/chatgpt/token',async(req,reply)=>{
   noStore(reply);if(!await enabled())return reply.code(503).send({error:'temporarily_unavailable'});const p=tokenRequest.safeParse(req.body);if(!p.success)return reply.code(400).send({error:'invalid_request'});
   const input=p.data,access=token(),nextRefresh=token();
   const result=await prisma.$transaction(async tx=>{
    let row:{sessionId:string;userId:string}|undefined;let familyId=token();let familyExpiry=new Date(Date.now()+30*86400000);
    if(input.grant_type==='authorization_code'){
     const rows=await tx.$queryRaw<Array<{sessionId:string;userId:string}>>`DELETE FROM "ChatgptCode" WHERE "codeHash"=${hash(input.code)} AND "challenge"=${pkce(input.code_verifier)} AND "expiresAt">NOW() RETURNING "sessionId","userId"`;row=rows[0];
    }else{
     const refreshHash=hash(input.refresh_token);
     const family=await tx.$queryRaw<Array<{familyId:string}>>`SELECT "familyId" FROM "ChatgptRefresh" WHERE "refreshHash"=${refreshHash}`;
     if(!family[0])return null;familyId=family[0].familyId;
     await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'chatgpt-refresh:'+familyId}))::text`;
     const rows=await tx.$queryRaw<Array<{sessionId:string;userId:string;expiresAt:Date;usedAt:Date|null}>>`SELECT "sessionId","userId","expiresAt","usedAt" FROM "ChatgptRefresh" WHERE "refreshHash"=${refreshHash} AND "familyId"=${familyId} AND "resource"=${RESOURCE} AND "scope"=${SCOPE} AND "expiresAt">NOW() FOR UPDATE`;
     const previous=rows[0];if(!previous)return null;
     // A replay of an already rotated token revokes only its own grant family.
     if(previous.usedAt){await tx.$executeRaw`DELETE FROM "ChatgptGrant" WHERE "familyId"=${familyId}`;await tx.$executeRaw`DELETE FROM "ChatgptRefresh" WHERE "familyId"=${familyId}`;return null;}
     row=previous;familyExpiry=previous.expiresAt;
     await tx.$executeRaw`UPDATE "ChatgptRefresh" SET "usedAt"=NOW() WHERE "refreshHash"=${refreshHash}`;
    }
    if(!row)return null;
    const session=await tx.session.findUnique({where:{id:row.sessionId},include:{user:{select:{status:true,emailVerifiedAt:true,roles:true}}}});
    if(!session||session.userId!==row.userId||session.revokedAt||session.expiresAt<=new Date()||session.user.status!=='ACTIVE'||!session.user.emailVerifiedAt||session.user.roles.length){await tx.$executeRaw`DELETE FROM "ChatgptGrant" WHERE "familyId"=${familyId}`;await tx.$executeRaw`DELETE FROM "ChatgptRefresh" WHERE "familyId"=${familyId}`;return null;}
    const now=Date.now();const refreshExpiry=new Date(Math.min(familyExpiry.getTime(),session.expiresAt.getTime()));const accessExpiry=new Date(Math.min(now+3600000,refreshExpiry.getTime()));const ttl=Math.floor((accessExpiry.getTime()-now)/1000);if(ttl<1)return null;
    // Prisma binds Date parameters as timestamps without a timezone in raw SQL.
    // Use explicit ISO UTC instants for TIMESTAMPTZ columns: Europe/Paris would otherwise shift the expiration by an hour (or two in summer).
    await tx.$executeRaw`INSERT INTO "ChatgptGrant" ("accessHash","sessionId","userId","resource","scope","expiresAt","familyId") VALUES (${hash(access)},${row.sessionId},${row.userId},${RESOURCE},${SCOPE},${accessExpiry.toISOString()}::timestamptz,${familyId})`;
    await tx.$executeRaw`INSERT INTO "ChatgptRefresh" ("refreshHash","familyId","sessionId","userId","resource","scope","expiresAt") VALUES (${hash(nextRefresh)},${familyId},${row.sessionId},${row.userId},${RESOURCE},${SCOPE},${refreshExpiry.toISOString()}::timestamptz)`;
    return {ttl};
   });
   if(!result)return reply.code(400).send({error:'invalid_grant'});return reply.send({access_token:access,refresh_token:nextRefresh,token_type:'Bearer',expires_in:result.ttl,scope:SCOPE});
  });
  scope.post('/chatgpt/revoke',async(req,reply)=>{
   noStore(reply);const p=z.object({token:z.string().min(1).max(2048),token_type_hint:z.enum(['access_token','refresh_token']).optional(),client_id:z.literal(CLIENT).optional()}).strict().safeParse(req.body);if(!p.success)return reply.code(400).send({error:'invalid_request'});
   const digest=hash(p.data.token);await prisma.$transaction(async tx=>{
    const refs=await tx.$queryRaw<Array<{familyId:string|null}>>`SELECT "familyId" FROM "ChatgptRefresh" WHERE "refreshHash"=${digest} UNION ALL SELECT "familyId" FROM "ChatgptGrant" WHERE "accessHash"=${digest}`;
    const familyId=refs[0]?.familyId;
    if(familyId){await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'chatgpt-refresh:'+familyId}))::text`;await tx.$executeRaw`DELETE FROM "ChatgptGrant" WHERE "familyId"=${familyId}`;await tx.$executeRaw`DELETE FROM "ChatgptRefresh" WHERE "familyId"=${familyId}`;}
    else await tx.$executeRaw`DELETE FROM "ChatgptGrant" WHERE "accessHash"=${digest}`;
   });return reply.code(200).send();
  });
  scope.get('/chatgpt/mcp',async(_req,reply)=>{noStore(reply);return reply.header('Allow','POST').code(405).send()});
  scope.delete('/chatgpt/mcp',async(_req,reply)=>reply.code(405).send());
  scope.post('/chatgpt/mcp',async(req,reply)=>{
   noStore(reply);const origin=req.headers.origin;if(origin&&origin!=='https://chatgpt.com'&&origin!==SITE)return reply.code(403).send({error:'invalid_origin'});
   const rpc=z.object({jsonrpc:z.literal('2.0'),id:z.union([z.string().max(200),z.number().int()]).optional(),method:z.string().max(100),params:z.record(z.string(),z.unknown()).optional()}).strict().safeParse(req.body);
   if(!rpc.success)return reply.code(400).send({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid Request'}});
   const msg=rpc.data;if(msg.id===undefined)return reply.code(202).send();
   const ok=(result:unknown)=>reply.send({jsonrpc:'2.0',id:msg.id,result});const err=(code:number,message:string)=>reply.send({jsonrpc:'2.0',id:msg.id,error:{code,message}});
   if(msg.method==='initialize'){const versions=['2025-11-25','2025-06-18','2025-03-26'];const requested=String(msg.params?.protocolVersion??'');return ok({protocolVersion:versions.includes(requested)?requested:'2025-06-18',capabilities:{tools:{listChanged:false}},serverInfo:{name:'petitannonces-fr',version:'0.1.0'},instructions:'Rechercher des annonces publiques ou préparer une annonce. Utiliser listing_categories et son champ chatgpt_draft_supported pour confirmer les catégories pilotes, dont Manutention - Levage. Regrouper les seules informations obligatoires manquantes dans une question courte; ne pas demander les champs facultatifs inconnus. Pour publier, afficher le récapitulatif et les règles, recueillir une confirmation explicite unique et utiliser quick_submit_listing. Pour une demande de brouillon, utiliser create_listing_draft. Ne pas inventer les caractéristiques ou consentements. Les annonces soumises passent par la modération normale.'})}
   if(msg.method==='ping')return ok({});if(msg.method==='tools/list')return ok({tools:descriptors()});if(msg.method!=='tools/call')return err(-32601,'Method not found');
   const parsed=z.object({name:z.string(),arguments:z.unknown().optional()}).safeParse(msg.params);if(!parsed.success||!Object.hasOwn(defs,parsed.data.name))return err(-32602,'Unknown tool');
   const name=parsed.data.name as keyof typeof defs;const d=defs[name];const input=d.schema.safeParse(parsed.data.arguments??{});if(!input.success)return err(-32602,'Invalid tool arguments');
   let auth:Awaited<ReturnType<typeof grant>>=null;
   if('auth' in d){if(!await enabled())return ok(response({error:'chatgpt_account_integration_disabled',url:SITE},true));auth=await grant(req);if(!auth){const challenge=CHALLENGE+(req.headers.authorization?', error="invalid_token", error_description="Le jeton est invalide ou expiré"':'');return ok({...response({error:'authentication_required',message:'Connectez votre compte Petit Annonces pour continuer.'},true),_meta:{'mcp/www_authenticate':[challenge]}})}if(await getBlockingSpamHold(req,auth.userId))return ok(response({error:'account_security_hold'},true));}
   try{const data=await toolCall(name,input.data,req,auth);return ok(response(data,Boolean(data&&typeof data==='object'&&'error' in data)))}catch(e){const details=(e as {details?:unknown})?.details;return ok(response(details??{error:'operation_failed',message:'Impossible de terminer l’opération. Vérifiez le compte ou réessayez.'},true))}
  });
 });
}
