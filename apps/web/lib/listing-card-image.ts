/** Only resize first-party protected listing images; keep full-resolution detail media untouched. */
export function listingCardImage(url:string):string{
  const match=url.match(/^(?:https:\/\/petitannonces\.fr)?(\/api\/media\/watermark\/[0-9a-f-]{36})(?:\?[^#]*)?$/i);
  return match?`${match[1]}?size=640`:url;
}
