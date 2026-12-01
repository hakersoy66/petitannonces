import {prisma} from "@pa/database";
import {scanVisualModeration} from "../src/visual-moderation.js";
try{const {pairs,...stats}=await scanVisualModeration();console.log(JSON.stringify({...stats,storedPairs:pairs.length}))}finally{await prisma.$disconnect()}
