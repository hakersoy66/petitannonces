"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import styles from "../auth.module.css";

function apiBase(){return (process.env.NEXT_PUBLIC_API_URL??"/api").replace(/\/$/,"")}

const TURNSTILE_SITE_KEY=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY??"";
function TurnstileField({onToken}:{onToken:(token:string)=>void}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!TURNSTILE_SITE_KEY||!ref.current)return;
  let cancelled=false;
  const render=()=>{const w=(window as unknown as {turnstile?:{render:(el:HTMLElement,o:Record<string,unknown>)=>void}}).turnstile;if(cancelled||!w||!ref.current)return;ref.current.innerHTML="";w.render(ref.current,{sitekey:TURNSTILE_SITE_KEY,callback:(token:string)=>onToken(token),"expired-callback":()=>onToken(""),"error-callback":()=>onToken("")})};
  if((window as unknown as {turnstile?:unknown}).turnstile){render()}
  else{const existing=document.querySelector<HTMLScriptElement>("script[data-turnstile]");if(existing){existing.addEventListener("load",render)}else{const sc=document.createElement("script");sc.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";sc.async=true;sc.dataset.turnstile="1";sc.onload=render;document.head.appendChild(sc)}}
  return()=>{cancelled=true};
 },[onToken]);
 if(!TURNSTILE_SITE_KEY)return null;
 return <div ref={ref} style={{margin:"12px 0"}} aria-label="Vérification de sécurité"/>;
}

export default function ForgotPasswordPage(){
  const [email,setEmail]=useState("");const [busy,setBusy]=useState(false);const [sent,setSent]=useState(false);const [devToken,setDevToken]=useState("");const [error,setError]=useState("");const [turnstileToken,setTurnstileToken]=useState("");
  useEffect(()=>{const value=new URLSearchParams(window.location.search).get("email");if(value)setEmail(value)},[]);
  async function submit(e:FormEvent){e.preventDefault();setError("");if(TURNSTILE_SITE_KEY&&!turnstileToken){setError("Veuillez compléter la vérification de sécurité.");return}setBusy(true);try{const r=await fetch(`${apiBase()}/auth/forgot-password`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email,turnstileToken:turnstileToken||undefined})});const p=await r.json().catch(()=>({}));if(!r.ok)throw new Error(p.error??"request_failed");setDevToken(p.devResetToken??"");setSent(true)}catch(err){const code=err instanceof Error?err.message:"";setError(code==="turnstile_failed"?"La vérification de sécurité a échoué. Veuillez réessayer.":code==="rate_limited"?"Trop de demandes. Réessayez un peu plus tard.":"Impossible d’envoyer la demande pour le moment.")}finally{setBusy(false)}}
  return <div className={styles.page}><main className={styles.main}><div className={styles.authGrid}><section className={styles.formCard}><span className={styles.eyebrow}>Sécurité du compte</span><h1 className={styles.title}>Mot de passe oublié ?</h1><p className={styles.lead}>Indiquez votre adresse e-mail. Si un compte existe, vous recevrez un lien sécurisé pour choisir un nouveau mot de passe.</p>{error&&<div className={styles.error}>{error}</div>}{sent?<div className={styles.success}><strong>Demande enregistrée.</strong><br/>Consultez votre boîte e-mail et suivez le lien de réinitialisation.{devToken&&<><br/><a className={styles.inlineLink} href={`/reinitialiser-mot-de-passe?token=${devToken}`}>Lien de développement</a></>}</div>:<form className={styles.form} onSubmit={submit}><label className={styles.field}>Adresse e-mail<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.fr" required/></label><TurnstileField onToken={setTurnstileToken}/><button className={styles.primary} disabled={busy}>{busy?"Envoi…":"Recevoir le lien"}</button></form>}<p className={styles.footText}><a href="/connexion">← Retour à la connexion</a></p></section><aside className={styles.benefitCard}><span className={styles.eyebrow}>Protection</span><h2 className={styles.title}>Votre sécurité reste prioritaire.</h2><p className={styles.lead}>Le lien de réinitialisation est temporaire et ne peut être utilisé qu’une seule fois.</p><div className={styles.benefits}><div className={styles.benefit}><div className={styles.benefitIcon}>⏱</div><div><strong>Lien temporaire</strong><p>Le jeton expire automatiquement après 30 minutes.</p></div></div><div className={styles.benefit}><div className={styles.benefitIcon}>✓</div><div><strong>Usage unique</strong><p>Après changement du mot de passe, le lien devient inutilisable.</p></div></div><div className={styles.benefit}><div className={styles.benefitIcon}>⌁</div><div><strong>Sessions protégées</strong><p>Les autres sessions actives sont révoquées après la réinitialisation.</p></div></div></div></aside></div></main></div>
}
