import type {Metadata} from "next";
import {PhotoSearch} from "./photo-search";
export const metadata:Metadata={title:"Recherche par photo",description:"Retrouvez des annonces dont les photos ressemblent à votre image.",robots:{index:false,follow:true}};
export default function Page(){return <PhotoSearch/>}
