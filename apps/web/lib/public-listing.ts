import { cache } from "react";
import { decodeHtmlEntities } from "./decode-html-entities";

export type PublicListingDetail = {
  cdaVerified?: boolean;
  id: string;
  slug: string | null;
  title: string | null;
  description: string | null;
  priceMinor: number | null;
  currency: string;
  status: "PUBLISHED" | "SOLD" | "EXPIRED";
  updatedAt: string;
  viewCount: number;
  city: string | null;
  postalCode: string | null;
  region: string | null;
  latitude: number | null;
  longitude: number | null;
  publishedAt: string | null;
  expiresAt: string | null;
  category: { id: string; name: string; slug: string; domain: "GENERAL" | "VEHICLE" | "REAL_ESTATE" | "JOB" | "SERVICE" | "ANIMAL" };
  breadcrumb: Array<{ name: string; slug: string }>;
  attributes: Array<{ key: string; label: string; unit: string | null; value: unknown }>;
  media: Array<{ id: string; url: string; mimeType: string; width: number | null; height: number | null; altText: string | null; isCover: boolean }>;
  vehicle: Record<string, unknown> | null;
  vehicleHistory: { checkedAt:string|null; firstRegistrationDate:string|null; sraClass:string|null; theftRiskLevel:string|null; originalNewValueEuro:number|null; ownerChanges:number|null; controlledDamageCount:number|null; administrativeStatus:string|null; technicalInspectionDate:string|null; technicalInspectionResult:string|null; mileageKm:number|null; officialHistovecUrl:string|null } | null;
  vehicleWarranty: {commercialOffered:boolean;commercialMonths:number|null;commercialCoverage:string|null;commercialProvider:string|null}|null;
  property: Record<string, unknown> | null;
  energy: Record<string, unknown> | null;
  productSafety: { manufacturerName:string|null; manufacturerPostalAddress:string|null; manufacturerEmail:string|null; responsiblePersonName:string|null; responsiblePersonPostalAddress:string|null; responsiblePersonEmail:string|null; productIdentifier:string|null; model:string|null; ean:string|null; ceMarked:boolean|null; safetyWarning:string|null } | null;
  consumerDisclosure: { sellerIsTrader:boolean; withdrawalRightApplies:boolean|null; withdrawalPeriodDays:number|null; withdrawalExceptionCode:string|null } | null;
  supplierProduct: { provider:string; fulfillmentMode:string; deliveryDaysMin:number|null; deliveryDaysMax:number|null; stockStatus:string; status:string } | null;
  commerce: { acceptsOffers: boolean; securePaymentEnabled: boolean; handDeliveryEnabled:boolean; mondialRelayEnabled:boolean; colissimoEnabled:boolean; shippingEnabled: boolean };
  promotions: Array<{ id:string; code:string; type:string; name:string; startsAt:string|null; endsAt:string|null }>;
  priceHistory: Array<{ oldPriceMinor:number; newPriceMinor:number; currency:string; changedAt:string }>;
  seller: {
    id: string;
    kind: "PARTICULIER" | "PROFESSIONNEL";
    name: string;
    siretVerified: boolean;
    professionalSector: "AUTOMOBILE" | "IMMOBILIER" | "COMMERCE" | "VACANCES" | "SERVICES" | "GENERAL" | null;
    appointmentBookingEnabled: boolean;
    avatarUrl: string | null;
    memberSince: string;
    verified: boolean;
    phoneVerified: boolean;
    hasPhone: boolean;
    paymentReady: boolean;
    store: { id:string; name: string; slug: string; logoUrl: string | null; isVerified: boolean } | null;
    completedSales: number;
    trust: { score: number; reliableSeller: boolean; level: "NEW" | "ESTABLISHED" | "TRUSTED" };
    reputation?: { badges:Array<{code:string;label:string;shortLabel:string;description:string;icon:"shield"|"bolt"|"circle-check"|"truck"|"star";priority:number}>; cardBadges:Array<{code:string;label:string;shortLabel:string;description:string;icon:"shield"|"bolt"|"circle-check"|"truck"|"star";priority:number}>; metrics:{reviewCount:number;reviewAverage:number|null;completedSales:number;cancellationRate:number;disputeRate:number;responseSamples:number;responseWithinTwoHoursRate:number;averageResponseMinutes:number|null;shipmentSamples:number;shipmentWithin48HoursRate:number} } | null;
    reviews: { count: number; average: number | null; recent: Array<{ id: string; rating: number; comment: string | null; createdAt: string; reviewerName: string }> };
  };
};

export const fetchPublicListing = cache(async (slug: string): Promise<PublicListingDetail | null> => {
  const normalizedSlug=String(slug??"").trim();
  if(!normalizedSlug||normalizedSlug==="null"||normalizedSlug==="undefined")return null;
  const baseUrl = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:4000";
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/public/listings/${encodeURIComponent(normalizedSlug)}`, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`listing_api_${response.status}`);
  const payload = await response.json() as { listing: PublicListingDetail };
  const listing = payload.listing;
  return {
    ...listing,
    title: listing.title == null ? null : decodeHtmlEntities(listing.title),
    description: listing.description == null ? null : decodeHtmlEntities(listing.description),
  };
});

export function formatMoney(amountMinor: number | null, currency = "EUR") {
  if (amountMinor === null) return "Prix sur demande";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: amountMinor % 100 === 0 ? 0 : 2 }).format(amountMinor / 100);
}

export function attributeToText(value: unknown, unit?: string | null) {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (value === null || value === undefined || value === "") return "—";
  return `${String(value)}${unit ? ` ${unit}` : ""}`;
}


export type SimilarListing = {
  recommendationReason?: "visual"|"category";
  id: string;
  slug: string | null;
  title: string | null;
  priceMinor: number | null;
  currency: string;
  status: "PUBLISHED" | "SOLD" | "EXPIRED";
  updatedAt: string;
  city: string | null;
  imageUrl: string | null;
  vehicle?: Record<string, unknown> | null;
  property?: Record<string, unknown> | null;
  category?: { name: string; slug: string; domain: string };
  promotions?: Array<{ code:string; type:string; name:string; endsAt?:string|null }>;
  commerce?: { securePaymentEnabled?:boolean; shippingEnabled?:boolean };
  sellerReputation?: { verified?:boolean;kind?:string;hasStore?:boolean;paymentReady?:boolean;avatarUrl?:string|null;sellerName?:string|null;reviewCount?:number;reviewAverage?:number|null;trust?:{reliableSeller?:boolean};cardBadges?:Array<{code:string;label:string;shortLabel:string;description:string;icon:"shield"|"bolt"|"circle-check"|"truck"|"star"}> };
};

export async function fetchSimilarListings(categorySlug: string, excludeId: string, parentSlug?: string): Promise<SimilarListing[]> {
  const baseUrl = (process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:4000").replace(/\/$/, "");
  const limit=6;
  const seen=new Set<string>([excludeId]);
  const result:SimilarListing[]=[];
  const append=(items:SimilarListing[])=>{
    for(const item of items){
      if(result.length>=limit)break;
      if(!item.slug||item.status!=="PUBLISHED"||seen.has(item.id))continue;
      seen.add(item.id);result.push(item);
    }
  };
  const load=async(path:string)=>{
    try{
      const response=await fetch(baseUrl+path,{next:{revalidate:120},signal:AbortSignal.timeout(2500)});
      if(!response.ok)return [];
      const payload=await response.json() as {items?:SimilarListing[]};
      return payload.items??[];
    }catch{return [];}
  };
  append(await load("/public/recommendations/"+encodeURIComponent(excludeId)));
  if(result.length<limit){
    const slugs=[categorySlug,...(parentSlug&&parentSlug!==categorySlug?[parentSlug]:[])];
    const alternatives=await Promise.all(slugs.map(slug=>load("/search?category="+encodeURIComponent(slug)+"&limit=12")));
    alternatives.forEach(append);
  }
  return result;
}
