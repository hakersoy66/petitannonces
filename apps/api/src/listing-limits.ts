import { prisma } from "@pa/database";

// Garde-fous anti-inondation par les robots (vague d'inscriptions abusives
// des 26-27/12/2026 : des comptes jetables créaient des annonces en masse).
// Ces plafonds ne s'appliquent qu'aux comptes particuliers récents ; les
// comptes de plus de 7 jours et les comptes professionnels ne sont pas
// concernés. Le système d'approbation automatique (auto-approval.ts) reste
// l'autorité de publication : ces limites ne font que borner le volume
// qu'un compte neuf peut injecter dans les files de création et de
// modération.

export const NEW_ACCOUNT_MAX_AGE_DAYS = 7;
export const NEW_ACCOUNT_DAILY_LISTING_LIMIT = 5;
export const MAX_PENDING_LISTINGS_PER_SELLER = 10;

export const DAILY_LISTING_LIMIT_ERROR = "daily_listing_limit_reached";
export const DAILY_LISTING_LIMIT_MESSAGE = "Vous avez atteint la limite de 5 annonces créées par jour pour les nouveaux comptes. Vous pourrez créer de nouvelles annonces dès demain.";

export const PENDING_LISTING_LIMIT_ERROR = "pending_listing_limit_reached";
export const PENDING_LISTING_LIMIT_MESSAGE = "Vous avez déjà 10 annonces en attente de validation. Attendez la validation de vos annonces en cours avant d'en soumettre une nouvelle.";

export type ListingCapSeller = {
  id: string;
  kind?: string | null;
  createdAt?: Date | string | null;
};

export function isDailyListingCapExempt(user: ListingCapSeller): boolean {
  if (user.kind === "PROFESSIONNEL") return true;
  if (!user.createdAt) return false;
  const ageMs = Date.now() - new Date(user.createdAt).getTime();
  return ageMs >= NEW_ACCOUNT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

export function startOfTodayParis(now: Date = new Date()): Date {
  const parisNow = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  const offsetMs = parisNow.getTime() - now.getTime();
  const startParis = new Date(parisNow);
  startParis.setHours(0, 0, 0, 0);
  return new Date(startParis.getTime() - offsetMs);
}

export async function countListingsCreatedToday(sellerId: string): Promise<number> {
  return prisma.listing.count({ where: { sellerId, createdAt: { gte: startOfTodayParis() } } });
}

// Nombre de créations encore autorisées aujourd'hui (Infinity si exempté).
export async function dailyListingAllowance(user: ListingCapSeller): Promise<number> {
  if (isDailyListingCapExempt(user)) return Number.POSITIVE_INFINITY;
  const used = await countListingsCreatedToday(user.id);
  return Math.max(0, NEW_ACCOUNT_DAILY_LISTING_LIMIT - used);
}

export type DailyListingCapResult =
  | { allowed: true; remaining: number }
  | { allowed: false; remaining: 0; error: typeof DAILY_LISTING_LIMIT_ERROR; message: string };

export async function checkDailyListingCap(user: ListingCapSeller): Promise<DailyListingCapResult> {
  const remaining = await dailyListingAllowance(user);
  if (remaining > 0) return { allowed: true, remaining };
  return { allowed: false, remaining: 0, error: DAILY_LISTING_LIMIT_ERROR, message: DAILY_LISTING_LIMIT_MESSAGE };
}

export async function getPendingListingState(sellerId: string, excludeListingId?: string): Promise<{ count: number; remaining: number }> {
  const count = await prisma.listing.count({
    where: { sellerId, status: "PENDING", ...(excludeListingId ? { id: { not: excludeListingId } } : {}) },
  });
  return { count, remaining: Math.max(0, MAX_PENDING_LISTINGS_PER_SELLER - count) };
}

export type PendingListingCapResult =
  | { allowed: true; count: number; remaining: number }
  | { allowed: false; count: number; remaining: 0; error: typeof PENDING_LISTING_LIMIT_ERROR; message: string };

export async function checkPendingListingCap(sellerId: string, excludeListingId?: string): Promise<PendingListingCapResult> {
  const state = await getPendingListingState(sellerId, excludeListingId);
  if (state.remaining > 0) return { allowed: true, ...state };
  return { allowed: false, count: state.count, remaining: 0, error: PENDING_LISTING_LIMIT_ERROR, message: PENDING_LISTING_LIMIT_MESSAGE };
}
