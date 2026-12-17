import {mkdir,rm,copyFile} from "node:fs/promises";
import {join,resolve} from "node:path";
const root=resolve(import.meta.dirname,"..");
const dist=join(root,"dist");
await rm(dist,{force:true,recursive:true});
await mkdir(dist,{recursive:true});
const allowlist=["index.html","firebase-sync.js","resumen-funcionarios.js","resumen-funcionarios.css"];
for(const name of allowlist){await copyFile(join(root,name),join(dist,name));}
console.log("Hosting preparado: "+allowlist.join(", "));
