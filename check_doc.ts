
import { api } from "./shared/routes";

async function checkDoc() {
    try {
        const res = await fetch("http://localhost:5000/api/documents/8");
        if (!res.ok) {
            console.log("Error status:", res.status);
            return;
        }
        const data = await res.json();
        console.log("structureMap type:", typeof data.structureMap);
        if (data.structureMap) {
            console.log("structureMap is array?", Array.isArray(data.structureMap));
            console.log("structureMap value sample:", JSON.stringify(data.structureMap).substring(0, 100));
        }
    } catch (e) {
        console.error(e);
    }
}

checkDoc();
