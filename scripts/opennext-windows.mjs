// Build-only compatibility for directory links copied by OpenNext on non-elevated Windows.
// Native junctions preserve directory-link semantics without changing Windows privileges.
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repository=fileURLToPath(new URL('../',import.meta.url));
const cwd=resolve(process.cwd());
if(process.platform==='win32') {
  if(![resolve(repository),resolve(repository,'coursebridge')].includes(cwd) ||
    !process.argv.some(arg=>arg.replaceAll('\\','/').endsWith('@opennextjs/cloudflare/dist/cli/index.js')) ||
    !process.argv.includes('build')) throw new Error('The Windows link adapter is restricted to the local OpenNext build');
  const original=fs.symlinkSync;
  const inside=(path,base)=>path.startsWith(resolve(cwd,base)+sep);
  let junctions=0;
  fs.symlinkSync=function(target,path,type) {
    try {return original(target,path,type);}
    catch(error) {
      const destination=resolve(String(path));
      const source=resolve(dirname(destination),String(target));
      if(error.code!=='EPERM' || !inside(destination,'.open-next') ||
        !(inside(source,'.next/standalone')||inside(source,'.open-next')||inside(source,'node_modules'))) throw error;
      const actual=fs.realpathSync(source);
      if(!(inside(actual,'.next/standalone')||inside(actual,'.open-next')||inside(actual,'node_modules')) ||
        !fs.statSync(actual).isDirectory()) throw error;
      const result=original(source,destination,'junction');
      junctions++;
      return result;
    }
  };
  syncBuiltinESMExports();
  process.on('exit',()=>console.info(`OpenNext Windows build: ${junctions} scoped directory junctions used.`));
}
