import { prisma } from "@pa/database";
import { queueAdminRoleEmail } from "./transactional-email.js";

// Alerte administrateur en cas de pic d'inscriptions (tous canaux confondus).
// Seuil calibré le 27/12/2026 sur les données des 7 derniers jours : le pic
// horaire normal est de 2 inscriptions/heure ; le seuil, initialement fixé à
// 10/heure, a été abaissé à 5/heure le 27/12/2026 sur décision de l'exploitant,
// le cluster de la nuit précédente ayant culminé à environ 6 inscriptions/heure.
// Au plus une alerte par heure : la déduplication s'appuie sur la présence
// d'une alerte déjà en file dans NotificationDeliveryOutbox.
export const REGISTRATION_SURGE_THRESHOLD_PER_HOUR = 5;
export const REGISTRATION_SURGE_EVENT_KIND = "ADMIN_REGISTRATION_SURGE";

export async function maybeAlertRegistrationSurge(): Promise<void> {
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const registrationsLastHour = await prisma.user.count({ where: { createdAt: { gte: since } } });
  if (registrationsLastHour < REGISTRATION_SURGE_THRESHOLD_PER_HOUR) return;
  const recentAlerts = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
    `SELECT COUNT(*)::bigint AS count FROM "NotificationDeliveryOutbox" WHERE "eventKind"=$1 AND "createdAt">=$2`,
    REGISTRATION_SURGE_EVENT_KIND,
    since,
  );
  if (Number(recentAlerts[0]?.count ?? 0n) > 0) return;
  await queueAdminRoleEmail({
    roles: ["SUPER_ADMIN", "ADMIN"],
    eventKind: REGISTRATION_SURGE_EVENT_KIND,
    title: "Alerte : pic d'inscriptions sur Petit Annonces",
    body: `${registrationsLastHour} nouvelles inscriptions ont été enregistrées au cours des 60 dernières minutes (seuil d'alerte : ${REGISTRATION_SURGE_THRESHOLD_PER_HOUR} par heure). Vérifiez les derniers comptes créés ainsi que les annonces en attente de validation.`,
    actionUrl: "https://admin.petitannonces.fr/users",
    metadata: { purpose: "ADMIN_REGISTRATION_SURGE", registrationsLastHour, thresholdPerHour: REGISTRATION_SURGE_THRESHOLD_PER_HOUR },
  });
}
