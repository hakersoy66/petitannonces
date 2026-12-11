-- Extend the local launch offer without modifying externally billed subscriptions.
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM "User" WHERE kind='PROFESSIONNEL' AND status IN ('ACTIVE','PENDING_VERIFICATION')) AND NOT EXISTS (SELECT 1 FROM "ProfessionalPlan" WHERE code='PROFESSIONNEL' AND "isActive"=TRUE) THEN
   RAISE EXCEPTION 'Active PROFESSIONNEL plan required for one-year launch offer';
 END IF;
END $$;
WITH eligible AS (
 SELECT DISTINCT ON (s."userId") s.id, COALESCE(s."currentPeriodStart",s."createdAt") + INTERVAL '365 days' AS new_end
 FROM "ProfessionalSubscription" s
 JOIN "User" u ON u.id=s."userId"
 JOIN "ProfessionalPlan" p ON p.id=s."planId"
 WHERE u.kind='PROFESSIONNEL' AND u.status IN ('ACTIVE','PENDING_VERIFICATION')
 AND p.code='PROFESSIONNEL' AND s."externalProvider"='launch_campaign' AND s."externalSubscriptionId" IS NULL
 AND s.status IN ('TRIALING','EXPIRED') AND NOT s."cancelAtPeriodEnd"
 AND NOT EXISTS (SELECT 1 FROM "ProfessionalSubscription" paid WHERE paid."userId"=u.id AND paid.id<>s.id AND (paid.status IN ('ACTIVE','PAST_DUE') AND (paid."currentPeriodEnd" IS NULL OR paid."currentPeriodEnd">CURRENT_TIMESTAMP) OR paid.status='TRIALING' AND paid."trialEndsAt">CURRENT_TIMESTAMP))
 ORDER BY s."userId",s."createdAt" DESC,s.id DESC
)
UPDATE "ProfessionalSubscription" s
 SET status='TRIALING',"trialEndsAt"=GREATEST(s."trialEndsAt",e.new_end),"currentPeriodEnd"=GREATEST(s."currentPeriodEnd",s."trialEndsAt",e.new_end),"updatedAt"=CURRENT_TIMESTAMP
 FROM eligible e WHERE s.id=e.id AND e.new_end>CURRENT_TIMESTAMP AND (s."trialEndsAt" IS NULL OR s."trialEndsAt"<e.new_end OR s.status='EXPIRED');

-- Eligible existing professional accounts without a current entitlement get a new free year.
INSERT INTO "ProfessionalSubscription" (id,"userId","planId",status,"trialEndsAt","currentPeriodStart","currentPeriodEnd","externalProvider","createdAt","updatedAt")
SELECT 'pro365_'||md5(u.id),u.id,p.id,'TRIALING',CURRENT_TIMESTAMP+INTERVAL '365 days',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP+INTERVAL '365 days','launch_campaign',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
FROM "User" u CROSS JOIN "ProfessionalPlan" p
WHERE u.kind='PROFESSIONNEL' AND u.status IN ('ACTIVE','PENDING_VERIFICATION') AND p.code='PROFESSIONNEL' AND p."isActive"=TRUE
AND NOT EXISTS (SELECT 1 FROM "ProfessionalSubscription" s WHERE s."userId"=u.id AND (s.status IN ('ACTIVE','PAST_DUE') AND (s."currentPeriodEnd" IS NULL OR s."currentPeriodEnd">CURRENT_TIMESTAMP) OR s.status='TRIALING' AND s."trialEndsAt">CURRENT_TIMESTAMP OR s."externalProvider"='stripe' AND s.status IN ('ACTIVE','TRIALING','PAST_DUE')))
ON CONFLICT (id) DO NOTHING;
