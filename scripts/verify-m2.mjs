import {spawn} from 'node:child_process';
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const directory=process.argv[2]??'docs/evidence/local/m2';if(!/^docs\/evidence\/local\/[a-z0-9-]+$/.test(directory))throw new Error('Use a project-local evidence directory');await mkdir(directory,{recursive:true});
async function files(dir){const output=[];for(const entry of await readdir(dir,{withFileTypes:true})){const file=dir+'/'+entry.name;if(entry.isDirectory())output.push(...await files(file));else if(entry.isFile())output.push(file);}return output;}
async function snapshot(){const paths=[...(await files('src')),...(await files('tests')),...(await files('scripts')),...(await files('supabase/migrations')),...(await files('supabase/tests')),'package.json','pnpm-lock.yaml','next.config.ts','tsconfig.json','eslint.config.mjs','tailwind.config.ts'];const hash=createHash('sha256');for(const path of paths.sort()){hash.update(path+'\0');hash.update(await readFile(path));}return {inputs:paths.length,digest:hash.digest('hex')};}
const before=await snapshot();const evidence={startedAt:new Date().toISOString(),source:before,checks:[]};
async function run(name,args){
 console.log('RUN: '+name);const startedAt=new Date().toISOString();
 const result=await new Promise(resolve=>{const child=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe'],windowsHide:true});let stdout='',stderr='';child.stdout.on('data',data=>stdout+=data);child.stderr.on('data',data=>stderr+=data);child.on('error',error=>resolve({code:1,stdout,stderr:stderr+error.message}));child.on('close',code=>resolve({code,stdout,stderr}));});
 await writeFile(directory+'/'+name+'.log',result.stdout+result.stderr);
 evidence.checks.push({name,args,startedAt,finishedAt:new Date().toISOString(),exitCode:result.code,log:directory+'/'+name+'.log'});
 await writeFile(directory+'/verification.json',JSON.stringify(evidence,null,2)+'\n');
 console.log((result.code===0?'PASS: ':'FAIL: ')+name);
 if(result.code!==0){console.log((result.stdout+result.stderr).slice(-6000));process.exitCode=1;return false;}return true;
}
const contracts=(await readdir('tests/contracts')).filter(name=>name.endsWith('.test.mjs')).map(name=>'tests/contracts/'+name);
const databases=(await readdir('tests/database')).filter(name=>name.endsWith('.test.mjs')).map(name=>'tests/database/'+name);
for(const [name,args] of [
 ['contracts',['--experimental-strip-types','--import','./tests/helpers/register-paths.mjs','--test',...contracts]],
 ['database',['--test',...databases]],
 ['typescript',['node_modules/typescript/bin/tsc','--noEmit','--incremental','false']],
 ['lint',['scripts/verify-lint-baseline.mjs',directory+'/lint-comparison.json','18f4ed28f6cb3e0a07e2124747e1ec4074ceb549']],
 ['build',['node_modules/next/dist/bin/next','build']],
 ['secrets',['scripts/verify-m2-secrets.mjs',directory]]
]){if(!await run(name,args))break;}
evidence.after=await snapshot();evidence.sourceUnchanged=evidence.after.digest===before.digest;evidence.finishedAt=new Date().toISOString();await writeFile(directory+'/verification.json',JSON.stringify(evidence,null,2)+'\n');
if(!evidence.sourceUnchanged)throw new Error('Verification source changed during execution; retain limits and rerun affected checks');
console.log('Source: '+before.digest+' ('+before.inputs+' inputs). Live HTTP and Terra browser checks are separate.');
