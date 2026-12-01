import type {Metadata} from "next";
import LoyaltyClient from "./loyalty-client";
export const metadata:Metadata={title:"Fidélité & avantages | Petit Annonces",robots:{index:false,follow:false}};
export default function Page(){return <LoyaltyClient/>}
