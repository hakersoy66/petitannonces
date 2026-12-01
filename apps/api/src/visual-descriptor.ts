import sharp from "sharp";
export type VisualDescriptor={pixels:number[];hist:number[];edges:number[]};
// Low-resolution, orientation-normalized descriptors. No face recognition or image retention.
export async function describeVisual(input:Buffer):Promise<VisualDescriptor>{
 const metadata=await sharp(input,{failOn:"error",limitInputPixels:20_000_000}).metadata();
 if(!["jpeg","png","webp","avif","heif"].includes(metadata.format??"")||!metadata.width||!metadata.height||metadata.width<32||metadata.height<32||(metadata.pages??1)>1)throw Error("invalid_image");
 const data=await sharp(input,{failOn:"error",limitInputPixels:20_000_000}).rotate().flatten({background:"#ffffff"}).toColourspace("srgb").resize(16,16,{fit:"fill"}).removeAlpha().raw().toBuffer();
 if(data.length!==768)throw Error("invalid_image");
 const hist=Array<number>(64).fill(0),edges:number[]=[];const gray:number[]=[];const pixels=Array.from(data);
 for(let i=0;i<256;i++){const r=data[i*3]!,g=data[i*3+1]!,b=data[i*3+2]!;const bin=(r>>6)*16+(g>>6)*4+(b>>6);hist[bin]=(hist[bin]??0)+1;gray.push(.299*r+.587*g+.114*b)}
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){const i=y*16+x;if(x<15)edges.push(gray[i+1]!>=gray[i]!?1:0);if(y<15)edges.push(gray[i+16]!>=gray[i]!?1:0)}
 return{pixels,hist,edges};
}
export function visualDistance(a:VisualDescriptor,b:VisualDescriptor){
 if(a.pixels.length!==768||b.pixels.length!==768||a.hist.length!==64||b.hist.length!==64||a.edges.length!==480||b.edges.length!==480)return 1;
 const spatial=a.pixels.reduce((n,x,i)=>n+Math.abs(x-b.pixels[i]!),0)/(768*255);
 const color=a.hist.reduce((n,x,i)=>n+Math.abs(x-b.hist[i]!),0)/512;
 const structure=a.edges.reduce((n,x,i)=>n+Number(x!==b.edges[i]),0)/480;
 return spatial*.50+color*.22+structure*.28;
}
