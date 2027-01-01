// Package an offline copy without changing the development entry point.
import {build} from 'esbuild'
import {readFile, readdir, writeFile, mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=path=>readFile(path,'utf8')
const embedded={}
for(const name of await readdir('assets')){
  if(!/\.(png|glb)$/.test(name))continue
  const data=await readFile('assets/'+name)
  const mime=name.endsWith('.glb')?'model/gltf-binary':'image/png'
  embedded[name]='data:'+mime+';base64,'+data.toString('base64')
}
const result=await build({
  entryPoints:['src/main.mjs'],bundle:true,minify:true,write:false,
  format:'esm',target:'es2022',legalComments:'inline',
  define:{'globalThis.__offlineAssets':'offlineAssets'}
})
const script='const offlineAssets='+JSON.stringify(embedded)+';\n'+result.outputFiles[0].text
const css=(await read('style.css')+await read('gear.css')).replaceAll(/assets\/([a-z]+\.png)/g,(_,name)=>embedded[name])
const html=(await read('index.html'))
  .replace('<link rel="stylesheet" href="gear.css">','')
  .replace(/<script type="importmap">.*?<\/script>/s,'')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('href="assets/portrait.png"','href="'+embedded['portrait.png']+'"')
  .replace('<script type="module" src="src/main.mjs"></script>',
    ()=>'<script type="module">'+script.replaceAll(/<\/script/gi,'<\\/script')+'</script>')
const license=await read('node_modules/three/LICENSE')
await mkdir('dist',{recursive:true})
await writeFile('dist/听雷渡.html',html+'\n<!-- Three.js\n'+license+'-->\n')
console.log('dist/听雷渡.html',Math.ceil(Buffer.byteLength(html)/1024/1024),'MiB')
