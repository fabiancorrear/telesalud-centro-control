import {mkdir,rm,copyFile} from "node:fs/promises";
import {join,dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const dist=join(root,"dist");
await rm(dist,{force:true,recursive:true});
await mkdir(dist,{recursive:true});
const allowlist=["index.html","firebase-sync.js","resumen-funcionarios.js","resumen-funcionarios.css"];
for(const name of allowlist){await copyFile(join(root,name),join(dist,name));}
console.log("Hosting preparado: "+allowlist.join(", "));
