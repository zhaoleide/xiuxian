// Rectangles are measured inside the transparent gutters of our illustrated sheets.
export const sprites={}
function atlas(sheet,names,...rects){
  names.split(' ').forEach((name,i)=>sprites[name]={sheet,rect:rects[i]})
}
atlas('village','house smithy inn cottage shop pavilion',
  [4,12,508,477],[517,33,507,442],[1045,0,491,494],
  [15,538,485,434],[519,556,499,420],[1034,512,489,490])
atlas('trees','willow blossom ginkgo pine bamboo broadleaf fir maple',
  [6,11,376,469],[386,10,379,466],[768,11,382,468],[1152,13,380,466],
  [6,514,374,496],[384,516,384,491],[768,510,357,499],[1126,520,403,485])
atlas('town','gate tower palace arch shopRed portal',
  [0,22,567,454],[619,7,295,486],[1001,13,535,463],
  [11,538,499,459],[516,584,498,404],[1033,514,476,481])
atlas('props','post sign wheel boat wagon well shrine banner basket stoneLight chest fire',
  [121,4,175,334],[464,4,222,328],[805,5,295,334],[1150,67,384,222],
  [9,390,375,243],[431,346,304,327],[834,341,257,338],[1209,339,319,342],
  [7,714,375,290],[475,683,201,331],[780,735,351,246],[1169,696,347,313])
atlas('wild','cliff stones redCliff spire flower bush reeds wheat mushroom palm lotus crystal',
  [10,4,354,337],[400,152,350,180],[776,67,366,265],[1229,4,227,337],
  [10,383,346,262],[393,368,365,268],[797,361,335,278],[1178,368,335,268],
  [23,694,320,296],[409,656,326,356],[771,692,370,291],[1163,658,360,350])
atlas('frontier','sandHouse tent snowHome treeHome ship tea',
  [9,4,502,460],[515,8,506,446],[1033,49,497,401],
  [6,464,499,538],[505,466,516,520],[1030,468,497,519])

export const sheets=Array.from(new Set(Object.values(sprites).map(s=>s.sheet)))
export async function loadImage(src){
  const img=new Image()
  // A published sheet must never be paired with an older row layout.
  const revision=globalThis.__SHANHE_POSES__
  img.src=globalThis.__offlineAssets?.[src]||(revision&&src.endsWith('.webp')?src+'?v='+revision:src)
  await img.decode()
  return typeof createImageBitmap==='function'?createImageBitmap(img):img
}
export async function loadArt(progress=()=>{}){
  const art={}
  const names=['ground',...sheets]
  const ext=globalThis.__SHANHE_SHEET_EXT__||'.png'
  let n=0
  await Promise.all(names.map(async name=>{
    art[name]=await loadImage('assets/'+name+ext)
    progress(++n/names.length)
  }))
  return art
}
export function paint(ctx,art,name,x,y,w,flip=false,base=.94){
  const {sheet,rect}=sprites[name]
  const h=rect[3]*w/rect[2]
  if(flip){ctx.save();ctx.translate(x,0);ctx.scale(-1,1);x=0}
  ctx.drawImage(art[sheet],...rect,x-w/2,y-h*base,w,h)
  if(flip)ctx.restore()
}
