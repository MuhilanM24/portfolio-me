import {mkdirSync, cpSync, readFileSync, rmSync} from 'node:fs';
import {renderHome, validate} from './assets/render.js';

// Check the outage fallback at build time. Vercel serves the actual HTML
// through the homepage function so the first paint uses the published theme.
const template=readFileSync('templates/home.html','utf8');
const seed=validate(JSON.parse(readFileSync('initial.json','utf8')));
renderHome(template,seed,'build');
mkdirSync('dist',{recursive:true});
cpSync('assets','dist/assets',{recursive:true});
// Clean up generated files left by the previous static build.
rmSync('dist/index.html',{force:true});
rmSync('dist/assets/boot.js',{force:true});
