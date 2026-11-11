import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../../',import.meta.url);
export async function resolve(specifier,context,nextResolve){
 let base;
 if(specifier.startsWith('@/'))base=new URL('src/'+specifier.slice(2),root);
 else if(specifier.startsWith('.') && context.parentURL)base=new URL(specifier,context.parentURL);
 if(base?.protocol==='file:')for(const suffix of ['', '.ts', '.tsx', '/index.ts']){
   const url=new URL(base.href+suffix);
   if(existsSync(fileURLToPath(url)))return nextResolve(url.href,context);
 }
 return nextResolve(specifier,context);
}
