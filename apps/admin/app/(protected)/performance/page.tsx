import {adminServerFetch} from "../../../lib/server-api";
import PerformanceClient,{type PerformanceData} from "./performance-client";
export const metadata={title:"Pilotage & performance"};
export default async function Page(){const initial=await adminServerFetch<PerformanceData>("/admin/performance?days=7");return <PerformanceClient initial={initial}/>}
