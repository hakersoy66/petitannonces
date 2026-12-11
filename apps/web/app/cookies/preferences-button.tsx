"use client";

export function CookiePreferencesButton({className}:{className?:string}) {
  return <button
    type="button"
    className={className}
    onClick={()=>window.dispatchEvent(new Event("pa:open-cookie-settings"))}
    style={className?undefined:{border:0,borderRadius:999,padding:"12px 18px",background:"#5b4cf0",color:"#fff",fontWeight:900,cursor:"pointer"}}
  >
    Gérer mes préférences de cookies
  </button>;
}
