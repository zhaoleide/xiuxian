// Keep the V0.2 entry points intact. Produce both a relocatable web directory
// and a standalone file, using the same production bundle and local artwork.
import {build} from 'esbuild'
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=p=>readFile(p,'utf8')
const out='../dist/xiuxian/shanhe'
await mkdir(out+'/assets',{recursive:true})
// The sources stay lossless. Optionally encode the production atlases as
// WebP, preserving the same alpha, dimensions, cuts and texture coordinates.
function sheetFormat(){
  if(process.env.SHANHE_PNG)return '.png'
  try{
    const encoders=execFileSync('ffmpeg',['-hide_banner','-encoders'],{encoding:'utf8'})
    if(encoders.includes(' libwebp '))return '.webp'
  }catch{/* Plain Node installations keep the source PNGs. */}
  return '.png'
}
const ext=sheetFormat()
const assetPath=name=>name.replace(/\.png$/,ext)
const rig='assets/qingzhou.glb'
const mesh=await readFile('../assets/bridge.glb')
const all=(await readdir('assets')).filter(n=>/\.(png|webp)$/.test(n)).sort()
const images=createHash('sha256')
for(const name of all)if(name.endsWith('.webp'))images.update(await readFile('assets/'+name))
const revision=images.digest('hex').slice(0,12)
const result=await build({
  absWorkingDir:process.cwd(),entryPoints:['main.mjs'],bundle:true,write:false,format:'esm',target:'es2022',
  minify:true,legalComments:'inline',define:{'globalThis.__SHANHE_DEV__':'false','globalThis.__SHANHE_SHEET_EXT__':JSON.stringify(ext),
    'globalThis.__SHANHE_RIG__':JSON.stringify(rig),'globalThis.__SHANHE_POSES__':JSON.stringify(revision)}
})
const script=result.outputFiles[0].text
const css=((await read('style.css'))+'\n'+await read('panels.css')).replaceAll('../assets/','assets/').replaceAll('.png',ext)
const page=(await read('index.html')).replace('../assets/portrait.png','assets/portrait'+ext)
  .replace('<link rel="stylesheet" href="panels.css">','').replace('main.mjs','game.js')
const common=['portrait.png','skills.png']
await writeFile(out+'/'+rig,mesh)
const embedded={[rig]:'data:model/gltf-binary;base64,'+mesh.toString('base64')}
for(const name of [...all,...common]){
  const src=(common.includes(name)?'../':'')+'assets/'+name
  const path='assets/'+assetPath(name)
  const dst=out+'/'+path
  let data
  if(path.endsWith('.webp')&&name.endsWith('.png')){
    execFileSync('ffmpeg',['-v','error','-y','-i',src,'-c:v','libwebp','-q:v','92',dst])
    data=await readFile(dst)
  }else{
    data=await readFile(src)
    await writeFile(dst,data)
  }
  embedded[path]='data:image/'+path.split('.').at(-1)+';base64,'+data.toString('base64')
}
await writeFile(out+'/game.js',script)
await writeFile(out+'/style.css',css)
await writeFile(out+'/index.html',page)
// The Pages build copies exactly this run's output, even if dist also holds older PNGs.
export const webRoot=new URL('../dist/xiuxian/shanhe/',import.meta.url)
export const webAssets=Object.keys(embedded)
const inline=css.replaceAll(/url\(['"]?(assets\/[\w-]+\.(?:png|webp))['"]?\)/g,(_,src)=>{
  if(!embedded[src])throw Error('Missing '+src)
  const url=embedded[src]
  delete embedded[src]
  return 'url("'+url+'")'
})
const body='globalThis.__offlineAssets='+JSON.stringify(embedded)+';\n'+script
const standalone=page.replace('<link rel="icon" href="assets/portrait'+ext+'">','')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+inline+'</style>')
  .replace('<script type="module" src="game.js"></script>',()=>'<script type="module">'+body.replaceAll(/<\/script/gi,'<\\/script')+'</script>')
await writeFile('../dist/山河篇.html',standalone)
console.log('V0.3 web',out,'| offline dist/山河篇.html',(Buffer.byteLength(standalone)/1048576).toFixed(1),'MiB')
