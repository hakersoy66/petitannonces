export const blueBrandIcons={svg:"/icons/blue-v1/icon.svg",apple:"/icons/blue-v1/icon-180.png",small:"/icons/blue-v1/icon-192.png",large:"/icons/blue-v1/icon-512.png",maskable:"/icons/blue-v1/icon-maskable-512.png"} as const;
export function resolveBrandIcon(url:string|null|undefined,fallback:string):string{
 if(!url)return fallback;
 if(url.includes("/site/branding/pwaIcon/8ec1872a-b077-4763-be07-d3a1f820d524-180.png"))return blueBrandIcons.apple;
 if(url.includes("/site/branding/pwaIcon/8ec1872a-b077-4763-be07-d3a1f820d524-192.png"))return blueBrandIcons.small;
 if(url.includes("/site/branding/pwaIcon/8ec1872a-b077-4763-be07-d3a1f820d524-512.png"))return blueBrandIcons.large;
 if(url.includes("/site/branding/pwaIcon/e12da90a-ab6c-48b8-aa3f-290b87b62f4c.svg")||url.includes("/site/branding/favicon/fb143e61-7df1-4fc2-8ded-92423513a474.svg"))return blueBrandIcons.svg;
 return url;
}
