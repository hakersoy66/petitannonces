import sharp from "sharp";
export const VISUAL_MODEL="clip-vit-b32-int8-v1";
export async function embedVisual(input:Buffer):Promise<number[]>{
 const image=await sharp(input,{failOn:"error",limitInputPixels:20_000_000}).rotate().resize({width:1280,height:1280,fit:"inside",withoutEnlargement:true}).flatten({background:"#ffffff"}).jpeg({quality:90}).toBuffer();
 const r=await fetch("http://127.0.0.1:8767/embed",{method:"POST",headers:{"content-type":"image/jpeg"},body:new Uint8Array(image),signal:AbortSignal.timeout(10000),cache:"no-store"});
 if(!r.ok)throw Error(r.status===400?"invalid_image":"model_unavailable");
 const d=await r.json() as {model:string;embedding:number[]};if(d.model!==VISUAL_MODEL||!Array.isArray(d.embedding)||d.embedding.length!==512||!d.embedding.every(Number.isFinite))throw Error("model_unavailable");return d.embedding;
}
export function visualCosine(a:number[],b:number[]){if(a.length!==512||b.length!==512)return -1;let dot=0;for(let i=0;i<512;i++)dot+=a[i]!*b[i]!;return Number.isFinite(dot)?Math.max(-1,Math.min(1,dot)):-1}
