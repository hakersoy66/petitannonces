"use client";

import {useId,useState} from "react";
import {AppIcon} from "./app-icon";
import {ListingContactActions} from "./listing-contact-actions";
import {ListingCheckoutLink} from "./listing-checkout-link";
import styles from "../app/annonce/[slug]/page.module.css";

type Mode="hand"|"shipping";
type Props={listingId:string;city:string|null;handAvailable:boolean;shippingAvailable:boolean;canCheckout:boolean;checkoutHref:string;acceptsOffers:boolean};

export function ListingDeliverySelector({listingId,city,handAvailable,shippingAvailable,canCheckout,checkoutHref,acceptsOffers}:Props){
 const group=useId();
 const initial:Mode|null=shippingAvailable&&canCheckout?"shipping":handAvailable?"hand":shippingAvailable?"shipping":null;
 const [choice,setChoice]=useState<Mode|null>(initial);
 const selected=choice==="hand"&&handAvailable?"hand":choice==="shipping"&&shippingAvailable?"shipping":initial;
 const buy=selected==="shipping"&&canCheckout;
 return <div className={styles.handoverBlock}>
  <div className={styles.handoverHeading}><h2>Modes de remise</h2><details className={styles.handoverInfo}><summary aria-label="Informations sur les modes de remise"><AppIcon name="info"/></summary><p>Les modes de remise dépendent des choix du vendeur. En main propre, convenez du rendez-vous dans la messagerie. Pour une livraison éligible, utilisez le paiement sécurisé Petit Annonces.</p></details></div>
  <div className={styles.handoverOptions} role="group" aria-label="Choisir un mode de remise">
   <label className={styles.handoverOption+(!handAvailable?" "+styles.handoverDisabled:"")}>
    <input type="radio" name={group} value="hand" checked={selected==="hand"} disabled={!handAvailable} onChange={()=>setChoice("hand")}/>
    <span className={styles.handoverTile}><span><AppIcon name="handshake"/>Main propre</span><small>{handAvailable?(city?`À ${city}`:"À convenir"):"Indisponible"}</small></span>
   </label>
   <label className={styles.handoverOption+(!shippingAvailable?" "+styles.handoverDisabled:"")}>
    <input type="radio" name={group} value="shipping" checked={selected==="shipping"} disabled={!shippingAvailable} onChange={()=>setChoice("shipping")}/>
    <span className={styles.handoverTile}><span><AppIcon name="truck"/>Livraison</span><small>{shippingAvailable?(canCheckout?"Achat protégé":"À convenir"):"Indisponible"}</small></span>
   </label>
  </div>
  {selected===null&&<p className={styles.handoverNote}>Contactez le vendeur pour connaître les modalités de remise.</p>}
  {buy&&<ListingCheckoutLink className={styles.buyButton} href={checkoutHref}><AppIcon name="shield"/>Acheter en toute sécurité</ListingCheckoutLink>}
  <ListingContactActions listingId={listingId} acceptsOffers={acceptsOffers} classNameMessage={`${buy?styles.offerButton:styles.contactButton} ${styles.handoverDesktopContact}`} wrapperClassName={`${styles.handoverContactActions} ${!acceptsOffers?styles.handoverContactOnly:""}`} classNameOffer={styles.offerButton} messageLabel="Contacter"/>
 </div>;
}
