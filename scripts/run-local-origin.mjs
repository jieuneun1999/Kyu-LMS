// Fixed same-origin local reverse proxy. Never accepts an upstream from requests.
import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';
installSafeDiagnostics();
import { createServer, request as upstreamRequest } from 'node:http';
const host='127.0.0.1:3444';
const upstreamPort=process.argv.includes('--catalogue-local')?3449:process.argv.includes('--preview')?3447:3445;
const hop=new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade']);
const server=createServer((req,res)=>{
  if(req.headers.host!==host) {res.writeHead(421,{'Cache-Control':'no-store'});res.end();return;}
  if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\')) {res.writeHead(400,{'Cache-Control':'no-store'});res.end();return;}
  const headers={};
  const connectionHeaders=new Set(String(req.headers.connection??'').toLowerCase().split(',').map(v=>v.trim()));
  for(const [key,value] of Object.entries(req.headers)) {
    if(!hop.has(key)&&!connectionHeaders.has(key)&&!key.startsWith('x-forwarded-')&&!key.startsWith('cf-')
      &&!['forwarded','x-real-ip','host'].includes(key)) headers[key]=value;
  }
  headers.host=host;
  headers['x-forwarded-host']=host;
  headers['x-forwarded-proto']='http';
  const upstream=upstreamRequest({host:'127.0.0.1',port:upstreamPort,path:req.url,method:req.method,headers},response=>{
    const responseHeaders={...response.headers};
    for(const key of hop) delete responseHeaders[key];
    res.writeHead(response.statusCode??502,responseHeaders);response.pipe(res);
  });
  upstream.setTimeout(65_000,()=>upstream.destroy());
  upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502,{'Cache-Control':'no-store'});res.end();});
  req.on('aborted',()=>upstream.destroy());res.on('close',()=>{if(!res.writableEnded)upstream.destroy();});
  req.pipe(upstream);
});
server.listen(3444,'127.0.0.1',()=>console.log(JSON.stringify({ready:true,port:3444,upstream:upstreamPort,publicDeployment:false})));
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>server.close());
