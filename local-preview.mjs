import './build-portfolio.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import portfolio from './api/portfolio.js';
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2','.jpg':'image/jpeg'};
export function preview(){
  return createServer(async(req,res)=>{
    try{
      const path=new URL(req.url,'http://localhost').pathname;
      if(path.startsWith('/api/')||path==='/admin'||path==='/login')return await portfolio(req,res);
      const file=path==='/'?'/index.html':path;
      if(file!=='/index.html'&&!/^\/assets\/[a-z0-9._-]+$/i.test(file))return res.writeHead(404).end();
      if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
      const body=await readFile(new URL('./dist'+file,import.meta.url));
      res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
      res.end(body);
    }catch{res.writeHead(404).end();}
  });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||3000);
  preview().listen(port,'127.0.0.1',()=>console.log('Portfolio preview at http://127.0.0.1:'+port));
}
