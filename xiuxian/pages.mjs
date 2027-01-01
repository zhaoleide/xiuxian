// Production web build, relocatable to a GitHub Pages project subdirectory.
import {build} from 'esbuild'
import {mkdir,readFile,writeFile,copyFile,readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='dist/xiuxian/tingleidu-v2'
await mkdir(out+'/assets',{recursive:true})
await build({entryPoints:['src/main.mjs'],bundle:true,minify:true,format:'esm',
  target:'es2022',outfile:out+'/src/game.js',legalComments:'inline'})
const html=(await readFile('index.html','utf8')).replace(/<script type="importmap">.*?<\/script>/s,'')
  .replace('src/main.mjs','src/game.js')
await writeFile(out+'/index.html',html)
for(const name of ['style.css','gear.css'])await copyFile(name,out+'/'+name)
for(const name of await readdir('assets')){
  if(/\.(png|glb)$/.test(name))await copyFile('assets/'+name,out+'/assets/'+name)
}
await copyFile('node_modules/three/LICENSE',out+'/THREE-LICENSE.txt')
console.log(out)
