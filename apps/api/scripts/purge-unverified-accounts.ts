import { prisma } from "@pa/database";

// Nettoyage automatique des comptes jamais vérifiés :
// - statut PENDING_VERIFICATION et e-mail jamais confirmé (emailVerifiedAt null)
// - créés il y a plus de 7 jours
// - AUCUN contenu : pas d'annonce, pas de message, pas de conversation, pas d'offre
// Les comptes vérifiés ou contenant quoi que ce soit ne sont JAMAIS touchés.
// Les jetons de vérification/réinitialisation et les e-mails en file (outbox)
// liés à ces comptes sont supprimés avec le compte.
// Usage : tsx scripts/purge-unverified-accounts.ts [--dry-run]
const DRY_RUN = process.argv.includes("--dry-run");
const RETENTION_DAYS = 7;
const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);

try {
  const candidates = await prisma.user.findMany({
    where: {
      status: "PENDING_VERIFICATION",
      emailVerifiedAt: null,
      createdAt: { lt: cutoff },
      listings: { none: {} },
      messages: { none: {} },
      conversationsAsBuyer: { none: {} },
      conversationsAsSeller: { none: {} },
      offersMade: { none: {} },
      offersReceived: { none: {} },
    },
    select: { id: true, email: true, createdAt: true },
    take: 5000,
  });

  let deleted = 0;
  let tokensDeleted = 0;
  let outboxDeleted = 0;
  let failed = 0;

  for (const user of candidates) {
    if (DRY_RUN) {
      deleted++;
      continue;
    }
    try {
      const tokens = await prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } });
      const outbox = await prisma.$executeRawUnsafe(
        `DELETE FROM "NotificationDeliveryOutbox" WHERE "userId" = $1`,
        user.id,
      );
      await prisma.user.delete({ where: { id: user.id } });
      tokensDeleted += tokens.count;
      outboxDeleted += Number(outbox);
      deleted++;
    } catch (error) {
      failed++;
      console.error(
        JSON.stringify({ event: "purge_unverified_skip", userId: user.id, error: (error as Error).message }),
      );
    }
  }

  console.log(
    JSON.stringify({
      job: "purge-unverified-accounts",
      dryRun: DRY_RUN,
      retentionDays: RETENTION_DAYS,
      cutoff: cutoff.toISOString(),
      candidates: candidates.length,
      deleted,
      tokensDeleted,
      outboxDeleted,
      failed,
    }),
  );
} finally {
  await prisma.$disconnect();
}
