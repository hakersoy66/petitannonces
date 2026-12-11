// Shared, deterministic SEO copy helpers. Never invent listing attributes.
export function seoText(value:unknown):string{
  return typeof value==="string"||typeof value==="number"?String(value).replace(/\s+/g," ").trim():"";
}
export function truncateSeoText(value:string,max:number):string{
  const text=seoText(value);
  if(text.length<=max)return text;
  if(max<=1)return text.slice(0,max);
  const clipped=text.slice(0,max-1);
  const lastSpace=clipped.lastIndexOf(" ");
  return (lastSpace>0?clipped.slice(0,lastSpace):clipped).trimEnd().replace(/[,:;–-]+$/,"")+"…";
}
function fold(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()}
function includesPhrase(text:string,phrase:string){
  const needle=fold(phrase);
  return Boolean(needle)&&(" "+fold(text)+" ").includes(" "+needle+" ");
}
type ListingSeoInput={
  title:string|null;description:string|null;city:string|null;
  category:{name:string;domain:string};
  vehicle:Record<string,unknown>|null;property:Record<string,unknown>|null;
};
export function listingSeoCopy(listing:ListingSeoInput,price:string){
  const name=seoText(listing.title)||seoText(listing.category.name)||"Annonce";
  const city=seoText(listing.city);
  const facts:string[]=[];
  if(listing.category.domain==="VEHICLE"){
    const v=listing.vehicle;
    const model=[seoText(v?.make),seoText(v?.model)].filter(Boolean).join(" ");
    if(model)facts.push(model);
    const year=seoText(v?.modelYear);if(/^(19|20)\d{2}$/.test(year))facts.push(year);
  }else if(listing.category.domain==="REAL_ESTATE"){
    const p=listing.property;
    if(p?.transactionType==="SALE")facts.push("à vendre");
    if(p?.transactionType==="RENTAL")facts.push("à louer");
    if(typeof p?.surfaceM2==="number"&&p.surfaceM2>0)facts.push(p.surfaceM2+" m²");
  }
  const brand=" | Petit Annonces";
  const budget=65-brand.length;
  let title=truncateSeoText(name,budget);
  if(title===name){
    for(const fact of facts){
      if(!includesPhrase(title,fact)&&title.length+3+fact.length<=budget)title+=" – "+fact;
    }
    const local=" à "+city;
    if(city&&!includesPhrase(title,city)&&title.length+local.length<=budget)title+=local;
  }
  const context=[name,city&&!includesPhrase(name,city)?"à "+city:"",price].filter(Boolean).join(" · ");
  const detail=seoText(listing.description);
  const body=detail&&!includesPhrase(context,detail)?detail:"";
  const description=truncateSeoText([context,body||"Consultez les détails de cette annonce sur Petit Annonces."].filter(Boolean).join(". "),160);
  return {title:title+brand,description};
}
