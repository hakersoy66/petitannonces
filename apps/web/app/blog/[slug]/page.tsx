import type {Metadata} from "next";
import {notFound} from "next/navigation";

export const revalidate=86400;

type Guide={title:string;description:string;eyebrow:string;intro:string;sections:Array<{title:string;body:string;bullets?:string[]}>;links:Array<{href:string;label:string}>;faq:Array<{q:string;a:string}>};
const GUIDES:Record<string,Guide>={
 "fixer-prix-objet-occasion":{
 title:"Comment fixer le prix d’un objet d’occasion ?",description:"Comparez les annonces similaires, estimez l’état réel et les frais éventuels, puis ajustez votre prix de vente d’occasion avec méthode.",eyebrow:"Prix & vente",intro:"Un prix juste dépend du produit, de son état et des offres comparables. Sur Petit Annonces, vous pouvez examiner des annonces proches sans confondre prix affiché et prix réellement payé.",
 sections:[{title:"1. Rechercher des objets vraiment comparables",body:"Identifiez le modèle exact, la capacité ou les dimensions, l’âge approximatif et les accessoires. Recherchez par catégorie, mots-clés ou photo. Écartez les objets incomplets ou les variantes différentes si elles faussent la comparaison.",bullets:["Même marque et modèle lorsque possible","État et fonctionnalités comparables","Prix exprimés dans la même devise"]},{title:"2. Comparer les prix affichés",body:"Sur la page de recherche, sélectionnez deux ou trois annonces avec le bouton Comparer. Notez leur prix, leur localisation, les modalités de livraison et les caractéristiques indiquées. Un prix affiché est une demande du vendeur, pas la preuve d’une vente réalisée."},{title:"3. Choisir un prix de départ réaliste",body:"Supposons que trois objets équivalents soient affichés à 40, 50 et 65 euros. Le prix médian est 50 euros. Si le vôtre présente un défaut ou manque d’accessoires, il peut être pertinent de le proposer moins cher. Ce calcul est un exemple, pas une estimation du marché."},{title:"4. Tenir compte du coût total",body:"Vérifiez les éventuels frais de livraison et de service, ainsi que l’état réel du produit. Le prix de l’objet et le montant total réglé par l’acheteur peuvent être différents. Ne comparez pas directement un prix au mètre carré, un loyer ou une mensualité à un prix de vente."},{title:"5. Ajuster après publication",body:"Consultez les vues et les échanges disponibles dans votre espace personnel. Si les contacts sont rares, vérifiez d’abord les photos, le titre et les caractéristiques. Revoyez le prix seulement si les comparables le justifient. Une réduction ne garantit pas une vente."}],
 links:[{href:"/recherche",label:"Comparer les annonces"},{href:"/recherche/photo",label:"Rechercher avec une photo"},{href:"/deposer-annonce-gratuite",label:"Déposer une annonce gratuite"},{href:"/blog/vendre-objet-occasion",label:"Préparer une vente d’occasion"}],faq:[{q:"Le prix médian est-il le prix de vente garanti ?",a:"Non. Il résume les prix des annonces comparées, qui ne sont pas forcément des ventes conclues."},{q:"Puis-je comparer trois annonces ?",a:"Oui, le comparateur de la recherche permet de choisir jusqu’à trois annonces présentes sur la même page."}]
 },
 "vendre-objet-occasion":{
  title:"Comment vendre un objet d’occasion en ligne ?",
  description:"Checklist pratique pour vendre un objet d’occasion : prix, photos, description, remise, sécurité et publication de l’annonce.",
  eyebrow:"Vendre d’occasion",
  intro:"Vendre d’occasion ne consiste pas seulement à publier une photo et un prix. Une annonce claire, documentée et réaliste réduit les questions inutiles et aide l’acheteur à décider plus vite.",
  sections:[
   {title:"1. Identifier précisément ce que vous vendez",body:"Notez la marque, le modèle, l’état, les dimensions, la date d’achat approximative et les accessoires inclus. Pour un appareil, précisez aussi ce qui fonctionne ou non.",bullets:["Nom exact du produit","État réel et défauts visibles","Accessoires, facture ou emballage si disponibles","Mode de remise ou d’expédition"]},
   {title:"2. Fixer un prix cohérent",body:"Comparez plusieurs annonces réellement proches de votre objet. Un prix trop élevé ralentit les contacts; un prix anormalement bas peut au contraire susciter de la méfiance."},
   {title:"3. Prendre des photos utiles",body:"Utilisez une lumière naturelle, un fond simple et plusieurs angles. Photographiez aussi les défauts : la transparence évite les mauvaises surprises."},
   {title:"4. Rédiger une annonce facile à comprendre",body:"Commencez par l’information principale, puis décrivez l’état, les caractéristiques et les conditions de remise. Évitez les titres vagues et les superlatifs inutiles."},
   {title:"5. Préparer l’échange",body:"Gardez les échanges sur la plateforme lorsque c’est possible, vérifiez les informations importantes avant la remise et ne communiquez pas de données sensibles sans nécessité."}
  ],
  links:[{href:"/deposer-annonce-gratuite",label:"Déposer une annonce gratuite"},{href:"/blog/rediger-annonce-efficace",label:"Rédiger une annonce efficace"},{href:"/blog/fixer-prix-objet-occasion",label:"Fixer un prix d’occasion"},{href:"/blog/acheter-occasion-securite",label:"Conseils de sécurité"}],
  faq:[{q:"Faut-il mettre un prix négociable ?",a:"Vous pouvez le préciser, mais un prix de départ cohérent reste préférable pour attirer des contacts sérieux."},{q:"Combien de photos faut-il ajouter ?",a:"Ajoutez suffisamment de photos pour montrer l’objet, ses détails et ses éventuels défauts. La qualité compte davantage qu’un nombre fixe."}]
 },
 "vendre-entre-particuliers":{
  title:"Vendre entre particuliers : la checklist avant de publier",
  description:"Les étapes à vérifier avant une vente entre particuliers : annonce, prix, contact, remise, paiement et sécurité.",
  eyebrow:"Entre particuliers",
  intro:"Une vente entre particuliers fonctionne mieux lorsque les informations essentielles sont préparées avant le premier message. Cette checklist vous aide à structurer la vente sans compliquer l’échange.",
  sections:[
   {title:"Préparer les informations",body:"Rassemblez les caractéristiques utiles, l’état, les éventuels défauts, les accessoires et les modalités de remise avant de publier."},
   {title:"Choisir le bon prix",body:"Appuyez-vous sur des annonces comparables et sur l’état réel de votre bien. Conservez une marge de négociation uniquement si elle correspond à votre stratégie de vente."},
   {title:"Filtrer les demandes",body:"Privilégiez les échanges cohérents avec l’annonce. Méfiez-vous des demandes pressantes, des changements de canal inhabituels ou des propositions qui ne correspondent pas au bien."},
   {title:"Organiser la remise",body:"Pour une remise en main propre, choisissez un lieu approprié et vérifiez l’objet avec l’acheteur. Pour une expédition, utilisez les modalités prévues par la plateforme lorsqu’elles sont disponibles."},
   {title:"Conserver une trace utile",body:"Gardez les échanges importants et les éléments relatifs à la transaction jusqu’à sa bonne conclusion."}
  ],
  links:[{href:"/categorie/maison-jardin",label:"Maison & jardin"},{href:"/categorie/high-tech",label:"High-tech d’occasion"},{href:"/observatoire",label:"Observatoire des annonces"}],
  faq:[{q:"Peut-on vendre gratuitement entre particuliers ?",a:"Oui, les particuliers peuvent déposer gratuitement une annonce sur Petit Annonces, sous réserve des règles de publication."},{q:"Que faut-il éviter dans une annonce ?",a:"Évitez les informations trompeuses, les descriptions trop vagues et toute donnée personnelle inutile."}]
 },
 "rediger-annonce-efficace":{
  title:"Comment rédiger une annonce efficace qui attire les bons acheteurs ?",
  description:"Titre, description, photos, prix et localisation : méthode simple pour rédiger une petite annonce claire et utile.",
  eyebrow:"Rédaction",
  intro:"Une bonne annonce répond aux principales questions de l’acheteur avant même le premier message. Elle doit être précise, lisible et fidèle à la réalité.",
  sections:[
   {title:"Un titre qui décrit immédiatement le bien",body:"Utilisez le type d’objet, la marque ou le modèle lorsqu’ils sont utiles. Le titre doit rester lisible et éviter les mots génériques comme « superbe » ou « affaire »."},
   {title:"Une description structurée",body:"Présentez d’abord l’état et les caractéristiques principales, puis les détails, accessoires, défauts et modalités de remise.",bullets:["État","Dimensions ou caractéristiques","Ce qui est inclus","Défauts connus","Remise ou livraison"]},
   {title:"Des photos cohérentes avec le texte",body:"La photo principale doit montrer clairement l’objet. Les photos suivantes servent à confirmer les détails décrits."},
   {title:"Une localisation assez précise",body:"La ville aide l’acheteur à savoir si la remise est réaliste et permet aux pages locales de présenter les annonces pertinentes."},
   {title:"Relire avant publication",body:"Vérifiez les chiffres, le modèle, le prix et les fautes qui pourraient modifier le sens d’une information."}
  ],
  links:[{href:"/deposer-annonce-gratuite",label:"Publier gratuitement"},{href:"/blog/vendre-objet-occasion",label:"Vendre un objet d’occasion"},{href:"/professionnels",label:"Solutions pour professionnels"}],
  faq:[{q:"Quelle longueur pour une description ?",a:"Il n’existe pas de longueur idéale. Elle doit surtout répondre clairement aux questions essentielles sur l’objet, son état et la remise."},{q:"Faut-il utiliser beaucoup de mots-clés ?",a:"Non. Écrivez d’abord pour l’acheteur. Une description naturelle et précise est préférable à une répétition artificielle de mots-clés."}]
 },
 "acheter-occasion-securite":{
  title:"Acheter d’occasion en ligne : les vérifications essentielles",
  description:"Guide pratique pour acheter un objet d’occasion : état, prix, vendeur, paiement, remise et signaux d’alerte.",
  eyebrow:"Acheter d’occasion",
  intro:"Acheter d’occasion peut être simple à condition de vérifier quelques éléments avant de payer ou de se déplacer. L’objectif est de confirmer que le bien correspond réellement à l’annonce.",
  sections:[
   {title:"Comparer le prix",body:"Regardez plusieurs annonces comparables. Un écart important mérite une explication claire sur l’état, les accessoires ou les conditions de vente."},
   {title:"Lire toute l’annonce",body:"Vérifiez la description, les photos, la localisation et les éventuels défauts. Posez une question lorsqu’une information importante manque."},
   {title:"Observer la cohérence de l’échange",body:"Un vendeur doit pouvoir répondre à des questions raisonnables sur le bien. Les demandes de paiement inhabituelles ou la pression pour agir très vite sont des signaux à examiner."},
   {title:"Vérifier lors de la remise",body:"Pour un objet technique, testez les fonctions importantes lorsque c’est possible. Contrôlez aussi la correspondance entre l’objet remis et l’annonce."},
   {title:"Protéger ses informations",body:"Ne transmettez que les informations réellement nécessaires à la transaction et utilisez les outils de la plateforme lorsque disponibles."}
  ],
  links:[{href:"/conformite",label:"Sécurité & conformité"},{href:"/categorie/high-tech",label:"High-tech d’occasion"},{href:"/categorie/collection",label:"Objets de collection"}],
  faq:[{q:"Un prix très bas est-il toujours une arnaque ?",a:"Pas nécessairement, mais un prix très éloigné des offres comparables justifie des vérifications supplémentaires."},{q:"Que vérifier pour un appareil électronique ?",a:"Le modèle exact, l’état général, les fonctions principales, les accessoires, le verrouillage éventuel et l’autonomie lorsqu’elle est pertinente."}]
 },
 "rediger-annonce-immobiliere":{
  title:"Comment rédiger une annonce immobilière entre particuliers ?",
  description:"Guide pour structurer une annonce immobilière claire : type de bien, surface, localisation, prix, équipements, photos et informations utiles.",
  eyebrow:"Immobilier",
  intro:"Une annonce immobilière doit permettre au lecteur de comprendre rapidement le type de bien, sa localisation, ses caractéristiques et ses principales conditions avant d’organiser une visite.",
  sections:[
   {title:"Présenter les caractéristiques essentielles",body:"Indiquez le type de bien, la surface, le nombre de pièces, la localisation, le prix ou le loyer et les caractéristiques qui influencent réellement la décision."},
   {title:"Décrire les points forts sans masquer les contraintes",body:"Balcon, jardin, stationnement ou luminosité peuvent être mis en avant, mais les informations importantes comme l’étage ou certaines contraintes doivent rester claires."},
   {title:"Soigner les photos",body:"Présentez les pièces principales avec une lumière correcte et un cadrage lisible. Évitez les images qui donnent une perception trompeuse des volumes."},
   {title:"Ajouter les informations réglementaires applicables",body:"Les obligations varient selon la nature de l’opération et votre situation. Vérifiez les mentions et diagnostics requis au moment de la publication."},
   {title:"Faciliter la recherche locale",body:"Une ville et une catégorie exactes améliorent la pertinence des résultats pour les personnes qui recherchent dans la zone concernée."}
  ],
  links:[{href:"/categorie/immobilier",label:"Annonces immobilières"},{href:"/observatoire",label:"Voir les villes actives"},{href:"/deposer-annonce-gratuite",label:"Déposer une annonce"}],
  faq:[{q:"Doit-on indiquer la surface dans l’annonce ?",a:"La surface fait partie des informations essentielles d’une annonce immobilière et certaines mentions peuvent être obligatoires selon le type de transaction."},{q:"Peut-on publier une annonce immobilière entre particuliers ?",a:"Oui, sous réserve de respecter les règles de publication et les obligations applicables au bien et à la transaction."}]
 },
 "acheter-smartphone-occasion":{
  title:"Acheter un smartphone d’occasion : quoi vérifier avant de payer ?",
  description:"Batterie, écran, compte utilisateur, réseau, IMEI, accessoires et prix : checklist avant l’achat d’un smartphone d’occasion.",
  eyebrow:"High-tech",
  intro:"Un smartphone d’occasion peut être une bonne affaire si son état, son fonctionnement et sa situation sont vérifiés avant le paiement.",
  sections:[
   {title:"Confirmer le modèle exact",body:"Vérifiez la référence, la capacité de stockage, la couleur et les caractéristiques annoncées. Deux versions visuellement proches peuvent avoir une valeur différente."},
   {title:"Tester l’écran, les boutons et les caméras",body:"Contrôlez le tactile, la luminosité, les boutons, les haut-parleurs, le microphone et les caméras lorsque la remise se fait en main propre."},
   {title:"Examiner la batterie",body:"Demandez l’état de santé de la batterie lorsque le système le permet. Une batterie très usée doit être prise en compte dans le prix."},
   {title:"Vérifier le verrouillage et les comptes",body:"Le téléphone doit pouvoir être dissocié du compte de son ancien propriétaire avant la remise. Vérifiez également qu’il peut se connecter normalement au réseau."},
   {title:"Comparer le prix aux offres similaires",body:"Comparez modèle, stockage, état et accessoires. Un prix n’a de sens qu’en comparaison avec des appareils équivalents."}
  ],
  links:[{href:"/categorie/telephones-smartphones",label:"Téléphones & smartphones"},{href:"/blog/acheter-occasion-securite",label:"Acheter d’occasion en sécurité"},{href:"/observatoire",label:"Tendances des catégories"}],
  faq:[{q:"Que faut-il vérifier en priorité sur un smartphone ?",a:"Le modèle, l’écran, les fonctions principales, la batterie, l’absence de verrouillage de compte et la cohérence du prix."},{q:"Faut-il demander l’IMEI ?",a:"L’IMEI peut aider à identifier l’appareil. Ne publiez toutefois pas de données sensibles inutilement dans une annonce publique."}]
 },
 "vendre-voiture-occasion-particulier":{
  title:"Vendre sa voiture d’occasion entre particuliers : les étapes",
  description:"Préparez la vente de votre voiture d’occasion : prix, contrôle technique, documents, annonce, essais et cession en toute sécurité.",
  eyebrow:"Automobile",
  intro:"Vendre sa voiture entre particuliers demande un peu de préparation : un prix cohérent, des documents prêts et une annonce complète attirent des acheteurs sérieux et évitent les négociations interminables.",
  sections:[
   {title:"1. Estimer un prix réaliste",body:"Comparez des modèles équivalents : même motorisation, année proche, kilométrage comparable et finition similaire. Le prix affiché des autres annonces est un repère, pas une garantie de vente au même montant.",bullets:["Année, kilométrage et motorisation","État général et historique d’entretien","Options et équipements réellement présents"]},
   {title:"2. Préparer les documents",body:"Rassemblez la carte grise, le certificat de non-gage, le contrôle technique de moins de six mois lorsque le véhicule y est soumis, et les factures d’entretien disponibles. Un dossier complet rassure l’acheteur."},
   {title:"3. Photographier la voiture",body:"Lavez le véhicule, choisissez une lumière naturelle et photographiez l’extérieur sous plusieurs angles, l’intérieur, le compteur et les éventuels défauts de carrosserie. La transparence évite les déplacements inutiles."},
   {title:"4. Rédiger l’annonce",body:"Indiquez la marque, le modèle, la version, l’année, le kilométrage, le carburant, la boîte de vitesses et l’état général. Mentionnez les réparations récentes et les points à prévoir."},
   {title:"5. Organiser essais et cession",body:"Accompagnez l’acheteur pendant l’essai et vérifiez son permis. Pour le paiement, privilégiez un moyen traçable et vérifiable avant de remettre les clés et les documents de cession."}
  ],
  links:[{href:"/vendre-voiture",label:"Vendre une voiture"},{href:"/categorie/voitures",label:"Voitures d’occasion"},{href:"/blog/fixer-prix-objet-occasion",label:"Fixer un prix cohérent"},{href:"/blog/acheter-occasion-securite",label:"Conseils de sécurité"}],
  faq:[{q:"Le contrôle technique est-il obligatoire pour vendre ?",a:"Pour les véhicules concernés, un contrôle technique de moins de six mois est généralement demandé lors de la vente entre particuliers. Vérifiez les règles applicables à votre véhicule."},{q:"Comment éviter les faux acheteurs ?",a:"Méfiez-vous des paiements par chèque de banque non vérifié, des demandes urgentes et des acheteurs qui refusent de se déplacer ou de s’identifier."}]
 },
 "acheter-velo-electrique-occasion":{
  title:"Acheter un vélo électrique d’occasion : les vérifications",
  description:"Batterie, moteur, kilométrage, facture et essai : les points à contrôler avant d’acheter un vélo électrique d’occasion.",
  eyebrow:"Vélos",
  intro:"Un vélo électrique d’occasion peut être une excellente affaire, à condition de vérifier la batterie et le moteur, qui concentrent l’essentiel de la valeur du vélo.",
  sections:[
   {title:"1. Vérifier la batterie",body:"Demandez l’âge de la batterie, son autonomie réelle et si le chargeur d’origine est fourni. Une batterie en fin de vie peut coûter une part importante du prix du vélo.",bullets:["Autonomie annoncée et constatée","Chargeur et clés de batterie inclus","Temps de charge normal"]},
   {title:"2. Contrôler moteur et assistance",body:"Essayez le vélo sur plusieurs niveaux d’assistance. L’aide doit être régulière, sans à-coups ni bruits anormaux, et le compteur doit afficher des informations cohérentes."},
   {title:"3. Examiner le vélo comme un vélo classique",body:"Freins, pneus, transmission, roues et cadre se vérifient comme sur un vélo mécanique. Recherchez les traces de chute ou de réparation approximative."},
   {title:"4. Demander facture et numéro de série",body:"Une facture d’achat et un numéro de série lisible réduisent le risque d’acheter un vélo volé. Conservez ces éléments après l’achat."},
   {title:"5. Comparer le prix",body:"Comparez modèle, année, kilométrage et état de la batterie avec des annonces similaires. Un prix très bas sans facture doit inciter à la prudence."}
  ],
  links:[{href:"/categorie/velos",label:"Vélos d’occasion"},{href:"/blog/acheter-occasion-securite",label:"Acheter en sécurité"},{href:"/blog/fixer-prix-objet-occasion",label:"Comparer les prix"}],
  faq:[{q:"Quelle autonomie attendre d’une batterie d’occasion ?",a:"Elle dépend de la capacité, de l’âge et de l’usage. Demandez une estimation honnête et, si possible, un essai suffisamment long."},{q:"Faut-il une facture pour acheter un vélo d’occasion ?",a:"Elle n’est pas toujours disponible, mais elle sécurise l’achat et prouve l’origine du vélo."}]
 },
 "dossier-location-appartement":{
  title:"Dossier de location : préparer sa candidature d’appartement",
  description:"Pièces à fournir, garant, revenus et présentation : comment préparer un dossier de location complet et rassurant.",
  eyebrow:"Immobilier",
  intro:"Sur les locations demandées, un dossier complet et prêt à envoyer fait souvent la différence. Préparez vos pièces avant même de visiter, sans jamais transmettre de documents sensibles à un interlocuteur non vérifié.",
  sections:[
   {title:"1. Rassembler les pièces habituelles",body:"Préparez une pièce d’identité, un justificatif de domicile, des justificatifs de revenus récents et, le cas échéant, votre contrat de travail. Les documents demandés doivent rester dans le cadre prévu par la réglementation.",bullets:["Pièce d’identité en cours de validité","Justificatifs de revenus récents","Justificatif de domicile ou dernière quittance"]},
   {title:"2. Vérifier la cohérence revenus / loyer",body:"Les bailleurs comparent généralement les revenus au loyer charges comprises. Si vos revenus sont justes, un garant ou une garantie adaptée peut compléter le dossier."},
   {title:"3. Présenter sa situation clairement",body:"Un court message de présentation — situation professionnelle, composition du foyer, date d’emménagement souhaitée — aide le bailleur à comprendre votre candidature."},
   {title:"4. Protéger ses documents",body:"N’envoyez votre dossier qu’après avoir vérifié l’annonce et l’identité de l’interlocuteur. Méfiez-vous des demandes de paiement avant visite ou signature, signe classique d’arnaque à la location."},
   {title:"5. Réagir vite, sans précipitation",body:"Envoyez le dossier complet dès la visite si le logement vous convient, mais relisez toujours le bail et l’état des lieux avant de signer."}
  ],
  links:[{href:"/categorie/location-immobilier",label:"Locations disponibles"},{href:"/categorie/immobilier",label:"Immobilier"},{href:"/blog/rediger-annonce-immobiliere",label:"Côté bailleur : rédiger l’annonce"}],
  faq:[{q:"Peut-on me demander un paiement avant la visite ?",a:"Non, c’est un signal d’alerte. Ne versez jamais d’argent avant d’avoir visité et signé un bail en bonne et due forme."},{q:"Un garant est-il toujours nécessaire ?",a:"Pas toujours : cela dépend de vos revenus et des garanties acceptées par le bailleur."}]
 },
 "vendre-vetements-occasion":{
  title:"Vendre ses vêtements d’occasion : photos, tailles et prix",
  description:"Triez, photographiez et décrivez vos vêtements d’occasion pour vendre plus vite : état, taille, marque et prix cohérent.",
  eyebrow:"Mode",
  intro:"Les vêtements d’occasion se vendent bien lorsque la taille, l’état et les photos permettent à l’acheteur de se projeter sans poser dix questions.",
  sections:[
   {title:"1. Trier et vérifier l’état",body:"Ne proposez que des pièces propres et en état d’être portées. Signalez honnêtement les défauts : tache, décoloration, bouton manquant ou usure.",bullets:["Vêtement lavé et repassé si besoin","Défauts photographiés","Composition et entretien si connus"]},
   {title:"2. Indiquer taille et mesures",body:"La taille de l’étiquette ne suffit pas toujours : ajoutez les mesures utiles (tour de poitrine, longueur, taille du pantalon) pour limiter les retours et les hésitations."},
   {title:"3. Photographier simplement",body:"Lumière naturelle, fond neutre, vêtement porté ou posé à plat, plus un gros plan sur la matière et l’étiquette. Évitez les filtres qui modifient les couleurs."},
   {title:"4. Fixer un prix cohérent",body:"Comparez des pièces similaires de même marque et état. Les lots peuvent attirer davantage, à condition que le contenu soit clairement décrit."},
   {title:"5. Préparer l’envoi ou la remise",body:"Précisez dès l’annonce si vous expédiez ou préférez une remise en main propre, et emballez proprement la pièce avant envoi."}
  ],
  links:[{href:"/categorie/mode",label:"Mode d’occasion"},{href:"/deposer-annonce-gratuite",label:"Déposer une annonce gratuite"},{href:"/blog/rediger-annonce-efficace",label:"Rédiger une annonce efficace"}],
  faq:[{q:"Faut-il vendre en lot ou à l’unité ?",a:"Les pièces de marque se vendent souvent mieux à l’unité; les lots conviennent aux basiques et aux vêtements d’enfant."},{q:"Comment décrire un défaut sans faire fuir ?",a:"Soyez précis et photographiez-le : la transparence rassure et évite les litiges après réception."}]
 }
,
 "acheter-moto-occasion":{
  title:"Acheter une moto d’occasion : les vérifications avant l’achat",
  description:"Permis, kilométrage, entretien, documents et essai : la checklist pour acheter une moto d’occasion entre particuliers en sécurité.",
  eyebrow:"Motos",
  intro:"Une moto d’occasion se choisit autant sur son état mécanique que sur ses documents. Prendre le temps de vérifier le deux-roues, son historique et la cohérence du prix évite les mauvaises surprises après l’achat.",
  sections:[
   {title:"1. Vérifier que votre permis correspond à la moto",body:"Avant même de contacter le vendeur, vérifiez que votre catégorie de permis autorise la conduite du modèle visé, notamment selon sa puissance et sa cylindrée. Un bridage ou une version différente peut changer la catégorie applicable : demandez les précisions utiles au vendeur et vérifiez les informations sur la carte grise.",bullets:["Catégorie de permis adaptée au modèle","Puissance réelle et bridage éventuel","Carte grise cohérente avec l’annonce"]},
   {title:"2. Examiner l’état général et les signes d’usure",body:"Observez le cadre, la fourche, les pneus, la chaîne ou la courroie, les freins et les éventuelles traces de chute. Des éléments d’usure importants doivent être pris en compte dans le prix, car leur remplacement s’ajoute au coût d’achat."},
   {title:"3. Contrôler les documents et l’entretien",body:"Demandez la carte grise, les factures d’entretien disponibles et, lorsque le véhicule y est soumis, les éléments relatifs au contrôle technique. Un historique suivi et des documents cohérents avec le kilométrage annoncé rassurent sur l’origine de la moto."},
   {title:"4. Essayer la moto dans de bonnes conditions",body:"Si vous êtes titulaire du permis adapté et avec l’accord du vendeur, essayez la moto pour vérifier le démarrage, la boîte de vitesses, le freinage et la tenue de route. Restez prudent lors de l’essai et ne forcez jamais une situation qui vous semble risquée."},
   {title:"5. Comparer le prix et prévoir le coût total",body:"Comparez des modèles équivalents en année, kilométrage, cylindrée et état. Pensez aussi aux frais à prévoir après l’achat : équipement, assurance, immatriculation et entretien courant. Le prix affiché ne représente qu’une partie du budget total."}
  ],
  links:[{href:"/categorie/motos",label:"Motos d’occasion"},{href:"/categorie/vehicules",label:"Véhicules d’occasion"},{href:"/blog/acheter-occasion-securite",label:"Acheter d’occasion en sécurité"},{href:"/blog/fixer-prix-objet-occasion",label:"Comparer les prix"}],
  faq:[{q:"Faut-il essayer une moto d’occasion avant de l’acheter ?",a:"Oui, lorsque vous avez le permis adapté et l’accord du vendeur. L’essai permet de vérifier le démarrage, le freinage et le comportement général."},{q:"Quels documents demander pour une moto d’occasion ?",a:"La carte grise, les factures d’entretien disponibles et tout document permettant de confirmer l’historique et la cohérence du kilométrage."}]
 },
 "acheter-ordinateur-portable-occasion":{
  title:"Acheter un ordinateur portable d’occasion : quoi vérifier ?",
  description:"Écran, batterie, performances, stockage et accessoires : les vérifications essentielles avant d’acheter un ordinateur portable d’occasion.",
  eyebrow:"High-tech",
  intro:"Un ordinateur portable d’occasion peut suffire pour la bureautique, les études ou le travail, à condition de vérifier son état réel, ses performances et l’état de sa batterie avant de payer.",
  sections:[
   {title:"1. Définir votre usage avant de comparer",body:"Bureautique, navigation, études, retouche photo ou jeux n’exigent pas les mêmes performances. Notez les caractéristiques qui comptent pour vous : taille d’écran, mémoire, stockage, processeur et poids si vous devez le transporter souvent.",bullets:["Usage principal : bureautique, études ou création","Taille et résolution de l’écran souhaitées","Mémoire et capacité de stockage nécessaires"]},
   {title:"2. Tester l’écran, le clavier et la connectique",body:"Allumez l’ordinateur et vérifiez l’écran (pixels, luminosité, charnières), toutes les touches du clavier, le pavé tactile, la webcam, le son et les ports que vous utiliserez. Un port ou une touche défaillante peut rendre l’usage quotidien pénible."},
   {title:"3. Vérifier la batterie et le stockage",body:"Demandez l’autonomie constatée et, si le système le permet, l’état de santé de la batterie. Contrôlez aussi la capacité réelle du disque et son type : un stockage presque plein ou très lent doit être pris en compte dans votre décision et dans le prix."},
   {title:"4. Contrôler la réinitialisation et les accessoires",body:"L’ordinateur doit être réinitialisé et dissocié du compte de l’ancien propriétaire avant la remise. Vérifiez que le chargeur d’origine ou un chargeur compatible est inclus et que le système peut être activé et mis à jour normalement."},
   {title:"5. Comparer le prix à configuration égale",body:"Comparez uniquement des modèles proches en génération, mémoire, stockage et état. Un prix bas peut s’expliquer par une batterie usée ou une configuration plus ancienne : assurez-vous de comparer ce qui est réellement comparable."}
  ],
  links:[{href:"/categorie/ordinateurs-portables",label:"Ordinateurs portables d’occasion"},{href:"/categorie/high-tech",label:"High-tech d’occasion"},{href:"/blog/acheter-smartphone-occasion",label:"Acheter un smartphone d’occasion"},{href:"/blog/acheter-occasion-securite",label:"Acheter d’occasion en sécurité"}],
  faq:[{q:"Quelle est la vérification la plus importante sur un portable d’occasion ?",a:"L’état de la batterie, le bon fonctionnement de l’écran et du clavier, ainsi que la réinitialisation complète de l’appareil avant la remise."},{q:"Faut-il demander le chargeur d’origine ?",a:"C’est préférable. À défaut, vérifiez qu’un chargeur compatible adapté au modèle est fourni et fonctionne correctement."}]
 },
 "vendre-canape-occasion":{
  title:"Vendre un canapé d’occasion : photos, mesures et prix",
  description:"Mesures, état, photos et prix : la méthode pour vendre un canapé d’occasion entre particuliers, sans mauvaise surprise lors de la remise.",
  eyebrow:"Maison & jardin",
  intro:"Un canapé se vend d’abord sur des informations précises : dimensions exactes, état réel de l’assise et possibilité de le sortir du logement. Un acheteur qui peut vérifier ces points avant de se déplacer décide plus vite et annule moins souvent.",
  sections:[
   {title:"1. Mesurer le canapé et l’accès au logement",body:"Indiquez la longueur, la profondeur, la hauteur totale et la hauteur d’assise, ainsi que la largeur des portes et, si besoin, de la cage d’escalier ou de l’ascenseur. Précisez si le canapé se démonte, si les pieds se retirent et s’il s’agit d’un canapé fixe ou d’un canapé convertible.",bullets:["Longueur, profondeur et hauteur en centimètres","Canapé démontable ou non, pieds amovibles ou non","Étage, ascenseur et largeur de porte à vérifier"]},
   {title:"2. Décrire l’état sans le minimiser",body:"Précisez la matière du revêtement, la couleur réelle, l’état des coussins et de l’assise, ainsi que les taches, décolorations, accrocs ou odeurs éventuels. Si le logement est fumeur ou accueille un animal, le mentionner évite une déception lors de la remise."},
   {title:"3. Prendre des photos utiles, en lumière naturelle",body:"Photographiez le canapé entier de face, de trois quarts, l’assise de près, les accoudoirs et chaque défaut visible. Évitez les filtres et les photos trop sombres : l’acheteur compare la couleur et l’état à partir de vos images."},
   {title:"4. Fixer un prix cohérent avec l’état et la logistique",body:"Comparez des canapés proches en taille, matière et état, en tenant compte du fait qu’un modèle volumineux coûte plus cher à transporter. Un prix réaliste, qui intègre cette contrainte, attire davantage de demandes sérieuses qu’un prix élevé suivi de longues négociations."},
   {title:"5. Organiser l’enlèvement en toute sécurité",body:"Convenez à l’avance du jour, de l’heure, du nombre de personnes nécessaires et du moyen de paiement. Préparez le passage avant l’arrivée de l’acheteur et ne démontez rien de définitif tant que la vente n’est pas confirmée sur place."}
  ],
  links:[{href:"/categorie/maison-jardin",label:"Maison & jardin d’occasion"},{href:"/blog/fixer-prix-objet-occasion",label:"Fixer un prix d’occasion"},{href:"/blog/vendre-objet-occasion",label:"Vendre un objet d’occasion"},{href:"/blog/rediger-annonce-efficace",label:"Rédiger une annonce efficace"}],
  faq:[{q:"Faut-il indiquer les dimensions exactes d’un canapé ?",a:"Oui. Longueur, profondeur et hauteur permettent à l’acheteur de vérifier qu’il rentre chez lui et dans son véhicule ou son ascenseur."},{q:"Dois-je mentionner une tache ou une usure ?",a:"Oui, avec une photo de près. Une description honnête évite un refus au moment de la remise et des échanges inutiles."}]
 },
 "preparer-demenagement-occasion":{
  title:"Déménagement : vendre, donner et acheter d’occasion",
  description:"Trier, vendre ce qui ne suit pas, acheter d’occasion pour le nouveau logement et organiser les remises : le guide pratique du déménagement.",
  eyebrow:"Déménagement",
  intro:"Un déménagement est le moment où l’on découvre ce que l’on possède vraiment. Trier tôt, vendre ce qui ne suivra pas et acheter d’occasion ce qui manque dans le nouveau logement réduit le volume à transporter et les achats neufs inutiles.",
  sections:[
   {title:"1. Trier pièce par pièce, le plus tôt possible",body:"Commencez par les pièces les moins utilisées et classez chaque objet en trois groupes : à emporter, à vendre ou donner, à recycler. Photographiez dès le tri les meubles et appareils que vous souhaitez vendre, tant qu’ils sont encore installés et faciles à présenter.",bullets:["À emporter : utile et adapté au nouveau logement","À vendre ou donner : en bon état mais inutile ou en double","À recycler : hors d’usage ou incomplet"]},
   {title:"2. Vendre les meubles volumineux avant le jour J",body:"Canapés, armoires, tables et gros électroménager sont plus faciles à vendre lorsque l’acheteur peut venir les chercher sans précipitation. Indiquez les dimensions, l’étage et les conditions d’accès, et prévoyez une marge de temps plutôt qu’une remise la veille du départ."},
   {title:"3. Acheter d’occasion ce qui manque, après avoir mesuré",body:"Mesurez d’abord les pièces, les portes et les emplacements prévus dans le nouveau logement. Recherchez ensuite meubles, électroménager et rangements d’occasion aux dimensions compatibles, au lieu d’acheter dans l’urgence des modèles inadaptés."},
   {title:"4. Regrouper les remises et les enlèvements",body:"Proposez des créneaux regroupés pour les acheteurs et précisez qui démonte, qui porte et quel véhicule est nécessaire. Conservez les messages et les confirmations jusqu’à l’enlèvement effectif, surtout pour les objets volumineux."},
   {title:"5. Prévoir une solution pour les invendus",body:"Si un objet ne trouve pas preneur à temps, envisagez le don à un proche, à une association ou via une annonce à petit prix, plutôt que de le transporter sans utilité. Vérifiez les règles locales pour les encombrants et la déchetterie de votre commune."}
  ],
  links:[{href:"/categorie/maison-jardin",label:"Maison & jardin d’occasion"},{href:"/categorie/electromenager",label:"Électroménager d’occasion"},{href:"/categorie/services",label:"Services entre particuliers"},{href:"/blog/vendre-objet-occasion",label:"Vendre un objet d’occasion"}],
  faq:[{q:"Quand commencer à vendre avant un déménagement ?",a:"Le plus tôt possible, dès le tri. Les meubles volumineux demandent plus de temps, car l’acheteur doit organiser l’enlèvement."},{q:"Vaut-il mieux vendre ou donner un meuble ?",a:"S’il est en bon état et recherché, la vente est possible. S’il est difficile à transporter ou si le délai est court, le don peut être plus réaliste."}]
 }
};


function safe(value:unknown){return JSON.stringify(value).replace(/</g,"\\u003c")}
export function generateStaticParams(){return Object.keys(GUIDES).map(slug=>({slug}))}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const{slug}=await params;const g=GUIDES[slug];if(!g)return{robots:{index:false,follow:true}};return{title:{absolute:`${g.title} | Petit Annonces`},description:g.description,alternates:{canonical:`/blog/${slug}`},openGraph:{type:"article",url:`/blog/${slug}`,title:g.title,description:g.description}}}
export default async function GuidePage({params}:{params:Promise<{slug:string}>}){const{slug}=await params;const g=GUIDES[slug];if(!g)notFound();const faq={"@context":"https://schema.org","@type":"FAQPage",mainEntity:g.faq.map(x=>({"@type":"Question",name:x.q,acceptedAnswer:{"@type":"Answer",text:x.a}}))};const article={"@context":"https://schema.org","@type":"Article",headline:g.title,description:g.description,author:{"@type":"Organization",name:"Petit Annonces"},publisher:{"@type":"Organization",name:"Petit Annonces"},mainEntityOfPage:`https://petitannonces.fr/blog/${slug}`};
 return <div style={{minHeight:"100vh",background:"#f5f7fb",color:"#1e2735"}}><script type="application/ld+json" dangerouslySetInnerHTML={{__html:safe(article)}}/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:safe(faq)}}/><main style={{width:"min(1380px,calc(100% - 24px))",margin:"0 auto",padding:"30px 0 76px"}}><nav style={{fontSize:13,color:"#64748b",marginBottom:14}}><a href="/" style={{color:"#2563eb"}}>Accueil</a> › <a href="/blog" style={{color:"#2563eb"}}>Guides</a> › {g.eyebrow}</nav><header style={{padding:"clamp(28px,5vw,48px)",borderRadius:26,background:"linear-gradient(135deg,#161c25,#2c4770 58%,#2563eb)",color:"#fff"}}><small style={{fontWeight:950,letterSpacing:1.1,textTransform:"uppercase",opacity:.78}}>{g.eyebrow}</small><h1 style={{margin:"10px 0 14px",fontSize:"clamp(34px,5vw,54px)",lineHeight:1.02,letterSpacing:"-.045em"}}>{g.title}</h1><p style={{margin:0,maxWidth:780,fontSize:17,lineHeight:1.72,opacity:.9}}>{g.intro}</p></header><article style={{marginTop:18,padding:"clamp(22px,4vw,38px)",background:"#fff",border:"1px solid #e2e7ef",borderRadius:22}}>{g.sections.map(s=><section key={s.title} style={{marginBottom:30}}><h2 style={{margin:"0 0 9px",fontSize:25,letterSpacing:"-.025em"}}>{s.title}</h2><p style={{margin:0,color:"#566376",lineHeight:1.76}}>{s.body}</p>{s.bullets&&<ul style={{margin:"12px 0 0",paddingLeft:22,color:"#566376",lineHeight:1.75}}>{s.bullets.map(b=><li key={b}>{b}</li>)}</ul>}</section>)}<section style={{padding:20,borderRadius:16,background:"#f3f7fe"}}><strong>À explorer sur Petit Annonces</strong><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:11}}>{g.links.map(l=><a key={l.href} href={l.href} style={{padding:"9px 12px",borderRadius:999,background:"#fff",border:"1px solid #dbeafe",color:"#174bb4",textDecoration:"none",fontWeight:850,fontSize:12}}>{l.label}</a>)}</div></section></article><section style={{marginTop:18,padding:24,background:"#fff",border:"1px solid #e2e7ef",borderRadius:22}}><small style={{color:"#2563eb",fontWeight:950}}>QUESTIONS FRÉQUENTES</small><h2 style={{margin:"6px 0 12px"}}>Questions utiles</h2><div style={{display:"grid",gap:10}}>{g.faq.map(x=><details key={x.q} style={{padding:"13px 14px",border:"1px solid #dbe7f6",borderRadius:14}}><summary style={{cursor:"pointer",fontWeight:850}}>{x.q}</summary><p style={{margin:"9px 0 0",color:"#59667a",lineHeight:1.65}}>{x.a}</p></details>)}</div></section></main></div>
}
