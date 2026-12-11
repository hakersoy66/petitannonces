"use client";
import dynamic from "next/dynamic";
import {useEffect,useState} from "react";
import {AppIcon} from "./app-icon";
import styles from "./listing-create-entry.module.css";

function WizardLoading(){return <div className={styles.wizardLoading} role="status"><span/><strong>Préparation de votre annonce…</strong><small>Chargement du formulaire sécurisé.</small></div>}
const ListingWizard=dynamic(()=>import("./listing-wizard").then(module=>module.ListingWizard),{loading:WizardLoading});

type EntryMode="choose"|"import"|"manual";

export function ListingCreateEntry({initialListingId,initialMode,initialResumeStep,initialCategorySlug}:{initialListingId?:string;initialMode?:string;initialResumeStep?:number;initialCategorySlug?:string}){
 const initial:EntryMode=initialListingId||initialMode==="manual"?"manual":initialMode==="import"?"import":"choose";
 const [entryMode,setEntryMode]=useState<EntryMode>(initial);
 const [launchingManual,setLaunchingManual]=useState(false);
 const [navigationError,setNavigationError]=useState("");
 useEffect(()=>{
  if(entryMode==="import"){
   const target="/importer-une-annonce?from=create-entry";
   const fallback=window.setTimeout(()=>{
    if(window.location.pathname==="/deposer-une-annonce"){
     setEntryMode("choose");setLaunchingManual(false);setNavigationError("La page d’import n’a pas pu s’ouvrir. Touchez de nouveau « Importer une annonce ».");
    }
   },4500);
   window.location.replace(target);
   return()=>window.clearTimeout(fallback);
  }
  if(entryMode==="manual")return;
  const warm=()=>void import("./listing-wizard");
  if(typeof window.requestIdleCallback==="function"){const id=window.requestIdleCallback(warm,{timeout:1800});return()=>window.cancelIdleCallback(id)}
  const id=window.setTimeout(warm,1000);return()=>window.clearTimeout(id);
 },[entryMode]);
 function openManual(){setNavigationError("");setLaunchingManual(true);window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>setEntryMode("manual")))}
 function openImport(){setNavigationError("");setLaunchingManual(true);setEntryMode("import")}
 if(entryMode==="manual")return <ListingWizard initialListingId={initialListingId} initialResumeStep={initialResumeStep} initialCategorySlug={initialCategorySlug}/>;
 if(launchingManual)return <WizardLoading/>;
 if(entryMode==="import")return <WizardLoading/>;
 return <section className={`${styles.card} ${styles.modern}`}>
  <div className={styles.intro}><div className={styles.introCopy}><span className={styles.kicker}><AppIcon name="sparkles"/> Déposer une annonce</span><h1>Publiez votre annonce en quelques minutes.</h1><p>Donnez une seconde vie à vos objets ou développez votre activité. Choisissez comment commencer.</p></div><div className={styles.introArt} aria-hidden="true"><AppIcon name="box"/><span><AppIcon name="plus"/></span></div></div>
  {navigationError&&<div className={styles.helper} role="alert"><AppIcon name="info"/><span>{navigationError}</span></div>}
  <div className={styles.choiceGrid}>
   <button type="button" className={`${styles.choiceCard} ${styles.newChoice}`} onClick={openManual}><span className={styles.choiceIcon}><AppIcon name="plus"/></span><div><span className={styles.choiceTag}>Création guidée · 6 étapes</span><strong>Créer une nouvelle annonce</strong><small>Ajoutez vos photos, décrivez votre article et choisissez votre prix.</small><span className={styles.choiceAction}>Commencer <AppIcon name="arrow-right"/></span></div></button>
   <button type="button" className={`${styles.choiceCard} ${styles.importChoice}`} onClick={openImport}><span className={styles.choiceIcon}><AppIcon name="share"/></span><div><span className={styles.choiceTag}>Import rapide</span><strong>Importer une annonce</strong><small>Récupérez votre propre annonce déjà publiée sur un site compatible.</small><span className={styles.sourceTags}><span>Leboncoin</span><span>Facebook Marketplace</span><span>Autres sites</span></span><span className={styles.choiceAction}>Importer <AppIcon name="arrow-right"/></span></div></button>
  </div>
  <div className={styles.helper}><span className={styles.helperIcon}><AppIcon name="shield"/></span><div><strong>Gardez le contrôle de votre annonce</strong><span>Vérifiez et modifiez toutes les informations avant la mise en ligne.</span></div></div>
 </section>;
}
