import test from 'node:test';
import assert from 'node:assert/strict';
import {preview} from './local-preview.mjs';
test('Public site and private routes',async t=>{
  const server=preview();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const get=path=>fetch('http://127.0.0.1:'+server.address().port+path,{redirect:'manual'});
  const page=await get('/');
  assert.equal(page.status,200);
  const html=await page.text();
  for(const part of ['id="cform"','id="pair-form"','/assets/boot.js','github.com/MuhilanM24/'])assert.ok(html.includes(part),part);
  for(const path of ['/assets/photo.jpg','/assets/boot.js','/assets/site.js','/assets/editor.js','/assets/projects.js','/assets/style.css'])assert.equal((await get(path)).status,200,path);
  for(const path of ['/.env','/initial.json','/templates/admin.html','/package.json'])assert.equal((await get(path)).status,404);
  assert.equal((await get('/admin')).status,303);
  assert.ok([401,503].includes((await get('/api/content')).status));
});
