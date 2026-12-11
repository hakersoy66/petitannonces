/** Only resize first-party protected listing images; keep full-resolution detail media untouched. */
export function listingCardImage(url:string):string{
  const match=url.match(/^(?:https:\/\/petitannonces\.fr)?(\/api\/media\/watermark\/[0-9a-f-]{36})(?:\?[^#]*)?$/i);
  return match?`${match[1]}?size=640`:url;
}

/** Share the exact gallery request URL between SSR preload and the client. */
export function listingGalleryImage(url:string,size?:640|960):string{
  const thumb=listingCardImage(url);
  if(!thumb.startsWith("/api/media/watermark/")||!thumb.endsWith("?size=640"))return url;
  return thumb.replace(/\?size=640$/,size?`?size=${size}&render=corner`:"?render=corner");
}
