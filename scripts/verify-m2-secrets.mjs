import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const privateNames=['SUPABASE_SECRET_KEY','GOOGLE_CLASSROOM_CLIENT_SECRET','GOOGLE_CLASSROOM_TOKEN_KEY'];
const env=Object.fromEntries((await readFile('.env.local','utf8')).split(/\r?\n/).filter(line=>/^[A-Z][A-Z0-9_]*=/.test(line)).map(line=>{const i=line.indexOf('=');return [line.slice(0,i),line.slice(i+1).replace(/^['"]|['"]$/g,'')];}));
const values=privateNames.map(name=>env[name]).filter(value=>value && value.length>15);
if(values.length!==privateNames.length)throw new Error('Required private-value scan inputs missing');
async function files(dir){const list=[];for(const e of await readdir(dir,{withFileTypes:true})){const path=dir+'/'+e.name;if(e.isDirectory())list.push(...await files(path));else if(e.isFile())list.push(path);}return list;}
const sources=[...(await files('src')),...(await files('tests')),...(await files('scripts')),...(await files('supabase/migrations')),...(await files('supabase/tests')),'package.json','pnpm-lock.yaml','next.config.ts','tsconfig.json','eslint.config.mjs','tailwind.config.ts'];
const bundles=await files('.next/static');
const findings=[];
for(const file of [...sources,...bundles]){const text=await readFile(file,'utf8');if(values.some(value=>text.includes(value)))findings.push(file);}
const diff=execFileSync('git',['diff','HEAD','--no-ext-diff'],{encoding:'utf8',maxBuffer:2000000});
if(values.some(value=>diff.includes(value)))findings.push('git-diff');
const ignored=execFileSync('git',['check-ignore','.env.local','docs/evidence/local/m2/setup-dev-config.mjs'],{encoding:'utf8'}).trim().split(/\r?\n/);
if(ignored.length!==2)throw new Error('Private local inputs are not ignored');
const hash=createHash('sha256');for(const file of sources.sort()){hash.update(file+'\0');hash.update(await readFile(file));}
const receipt={at:new Date().toISOString(),sourceInputs:sources.length,sourceDigest:hash.digest('hex'),browserFiles:bundles.length,privateValuesChecked:values.length,findings,privateInputsIgnored:true};
const directory=process.argv[2]??'docs/evidence/local/m2';if(!/^docs\/evidence\/local\/[a-z0-9-]+$/.test(directory))throw new Error('Use a project-local evidence directory');await mkdir(directory,{recursive:true});await writeFile(directory+'/secrets-and-source.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));if(findings.length)process.exitCode=1;
