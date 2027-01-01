// Map units are metres. Roads, rivers, bridges and settlements are authored
// once here and shared by the renderer, region map and collision builder.
export const regions=[
  {id:'he',name:'听雷郡',width:768,height:576,min:1,max:15,secret:'gu',realm:'聚灵谷',start:'village',event:'禾丰解围',home:'临川城'},
  {id:'sha',name:'赤砂道',width:640,height:512,min:12,max:25,secret:'ku',realm:'熔骨窟',start:'post-sha',event:'岩峡商队',home:'黄土城'},
  {id:'ze',name:'青冥泽',width:640,height:576,min:22,max:35,secret:'chao',realm:'万蛊巢',start:'post-ze',event:'寻药救人',home:'树屋寨'},
  {id:'xue',name:'朔雪原',width:704,height:512,min:32,max:48,secret:'ta',realm:'寒星塔',start:'post-xue',event:'雪原烽烟',home:'猎户村'},
  {id:'hai',name:'沧海诸屿',width:768,height:576,min:45,max:60,secret:'yan',realm:'归墟眼',start:'post-hai',event:'退潮沉船',home:'听潮村'}
]
export const info=id=>regions.find(r=>r.id===id||r.secret===id)
export function points(coords){
  const line=[]
  for(let i=0;i<coords.length;i+=2)line.push({x:coords[i],y:coords[i+1]})
  return line
}
function pen(m){
  const poi=(id,name,type,x,y,more={})=>m.pois.push({id,name,type,x,y,...more})
  const road=(w,...p)=>m.roads.push({w,points:points(p)})
  const zone=(name,x,y,r,biome='forest')=>m.zones.push({name,x,y,r,biome})
  const river=(w,...p)=>m.rivers.push({w,points:points(p)})
  const pond=(x,y,rx,ry)=>m.pools.push({x,y,rx,ry})
  const bridge=(x,y,w,h,wood=false)=>m.bridges.push({x,y,w,h,wood})
  const town=(id,name,x,y,r=18,style='village')=>{
    poi(id,name,'station',x,y)
    m.settlements.push({id,name,x,y,r,style})
    zone(name,x,y,r+5,style)
  }
  const exit=(id,name,x,y,to,returnId)=>poi(id,name,'exit',x,y,{to,returnId})
  const prop=(type,x,y,w,more={})=>m.props.push({type,x,y,w,...more})
  const site=(id,name,x,y,theme)=>poi(id,name,'landmark',x,y,{theme})
  const event=(x,y)=>poi('event-'+m.id,m.event,'event',x,y)
  const gate=(x,y)=>poi(m.secret,m.realm,'secret',x,y,{to:m.secret})
  const boss=(name,x,y)=>poi('boss-'+m.id,name,'boss',x,y)
  return {poi,road,zone,river,pond,bridge,town,exit,prop,site,event,gate,boss}
}

export function tinglei(m){
  const {poi,road,zone,river,pond,bridge,town,exit,prop,site,event,gate,boss}=pen(m)
  town('village','听雷渡',120,458,23)
  poi('smith','陆铁匠','smith',116,455)
  poi('doctor','何郎中','supply',127,455)
  poi('practice','试剑桩','practice',130,463)
  poi('trial','问心台','trial',111,464,{to:'trial'})
  site('stoneBridge','石拱桥',214,436,'bridge')
  town('farm','禾丰村',354,421,20,'farm')
  poi('farmer','禾丰村医','supply',360,418)
  poi('farm-herbs','村医药畦','herb',348,423,{minor:true})
  event(313,449)
  town('city','临川城',392,285,34,'city')
  poi('market','南市','supply',400,317)
  poi('citySmith','铁匠街','smith',363,305)
  poi('blade','剑庐','sword',350,254)
  poi('storm','引雷院','thunder',434,254)
  poi('court','演武场','practice',425,298)
  poi('southGate','临川南门','landmark',392,342,{theme:'gates'})
  site('parapet','西城楼',316,301,'wall')
  site('eastWall','东城楼',468,259,'wall')
  town('forge','旧铸剑坊',159,85,17,'forge')
  poi('ling','阿绫','story',163,82)
  poi('dummy','废剑桩','practice',155,89)
  poi('mill','旧水磨','wind',65,181)
  site('ginkgo','银杏岭',141,158,'ginkgo')
  site('sentry','驭狼人哨台',156,139,'camp')
  site('bamboo','青竹林',94,319,'bamboo')
  poi('herbs','隐竹药圃','herb',56,338)
  gate(101,281)
  town('harbor','潮生港',668,263,24,'port')
  poi('sailor','渡口船家','supply',676,260)
  poi('harbor-spare','船坞余料','chest',662,265,{minor:true})
  site('egret','白鹭洲',567,442,'marsh')
  site('pass','雁回关',394,68,'gate')
  boss('沉剑潭 · 雷角兽',628,106)
  exit('north','北往朔雪原',393,15,'xue','back-xue')
  exit('west','西往赤砂道',16,253,'sha','back-sha')
  exit('south','南入青冥泽',443,561,'ze','back-ze')
  exit('east','东渡沧海诸屿',733,269,'hai','back-hai')
  m.cities.push({x:392,y:280,w:152,h:124})
  // The riverside landing directly below the smith, then the real ford and bridge.
  river(16,221,-30,224,78,209,148,199,220,200,278,184,348,215,397,215,464,195,500,192,595)
  river(4,124,388,146,388,168,380,207,388)
  river(20,209,481,158,482,126,481,87,487,52,501,-20,504)
  pond(650,80,39,18);pond(663,102,14,24);pond(606,75,26,12)
  pond(575,459,50,10);pond(636,437,30,38);pond(532,418,22,13)
  river(34,750,100,736,144,727,206,752,268,740,328,714,358,686,420,716,465,760,500,800,507)
  bridge(215,436,34,8)
  bridge(200,255,36,8,true)
  bridge(225,79,34,7,true)
  bridge(125,482,6,30,true)
  bridge(580,459,6,33,true)
  bridge(636,441,76,5,true)
  bridge(696,441,66,5,true)
  site('saltern','海盐滩',735,436,'coast')
  bridge(729,269,36,8,true)
  road(6.2,16,253,60,220,106,223,144,255,223,255,254,298,284,278,316,278,338,278,392,278,468,278,516,277,553,217,590,226,620,277,668,263,705,269,733,269)
  road(6,393,15,394,68,392,121,409,163,392,199,392,218,392,342,392,375,368,393,354,421,382,452,419,480,433,521,443,561)
  road(5.6,120,458,145,458,177,436,240,436,280,448,313,449,354,421)
  road(4,120,458,120,417,95,379,100,346,94,319,101,281,110,249,137,212,141,158,156,139,159,85,190,79,251,79,283,88,333,68,394,68)
  road(3.6,119,319,56,338,50,268,65,181,89,160,159,85)
  road(4,141,158,65,181)
  road(5,394,68,453,85,499,76,551,115,582,121,628,106)
  road(4,628,106,625,155,646,202,668,263,652,321,594,372,567,442,580,447,580,486,503,504,443,561)
  road(4,392,375,463,396,510,446,567,442,684,441,736,441)
  road(3,125,459,125,524,175,551)
  road(4.5,346,245,346,309,435,309,435,245,346,245)
  road(4,357,278,357,327,392,327,448,327,448,278)
  for(const x of [328,456])road(3.3,x,238,x,322)
  for(const [x,y,w,h] of [[310,419,37,22],[353,459,33,23],[406,425,36,26],[448,445,35,29],[296,472,44,19],[303,495,35,20],[487,418,29,24]])m.plots.push({x,y,w,h})
  for(const [x,y,w] of [[110,479,7],[136,484,6],[704,403,10],[747,283,9],[730,232,10]])prop('boat',x,y,w)
  prop('wheel',63,179,5)
  zone('沉剑潭',628,106,45,'pool')
  zone('青竹林',99,307,102,'bamboo')
  zone('银杏岭',128,127,89,'ginkgo')
  zone('雁回关',400,67,56,'rock')
  zone('白鹭洲',572,447,84,'marsh')
  zone('千顷田',359,446,123,'farmfield')
  zone('潮生湾',696,276,84,'coast')
  zone('柳堤',137,450,77,'willow')
  zone('落霞道',260,317,96)
  zone('十里坡',497,173,108)
}

const outskirts={
  sha:{
    town:[524,242],back:[624,248,'west'],other:[170,310,'绿洲村'],secret:[113,403],boss:[106,89,'火山口 · 熔岩巨灵'],event:[320,236],
    sites:[[369,154,'岩拱峡','rock'],[244,431,'古沙海','sand'],[411,339,'商队驿站','camp']],
    paths:[[624,248,524,242,472,242,459,218,393,226,320,236,267,257,170,310,113,403],[524,242,524,288,411,339,303,359,244,431,113,403],[393,226,369,154,261,99,106,89,144,172,170,310]],
    ponds:[[138,326,16,22],[126,304,13,9]],style:'desert'
  },
  ze:{
    town:[310,91],back:[306,15,'south'],other:[174,324,'百草村'],secret:[125,454],boss:[527,442,'蛇神石祠 · 九首泽蛟'],event:[381,368],
    sites:[[469,259,'断魂桥','bridge'],[457,160,'雾松台','shrine'],[273,468,'百毒林','bamboo']],
    paths:[[306,15,310,91,263,177,222,228,222,280,174,324,125,454,273,468,381,368,527,442],[310,91,457,160,469,231,469,280,381,368],[174,324,240,347,381,368]],
    rivers:[[28,-36,248,94,240,222,254,348,264,470,256,568,248,683,275]],
    bridges:[[222,255,7,48],[469,257,8,45]],
    ponds:[[86,195,52,28],[354,162,34,27],[271,380,42,15],[580,387,27,62],[465,522,87,19]],style:'swamp'
  },
  xue:{
    town:[344,421],back:[355,497,'north'],other:[159,187,'松雪驿'],secret:[566,117],boss:[345,74,'冰原绝顶 · 霜背巨猿'],event:[493,291],
    sites:[[137,351,'猎场','pine'],[307,257,'冻河','bridge'],[619,288,'长城烽台','tower']],
    paths:[[355,497,344,421,305,340,307,257,307,203,345,74,428,123,566,117],[344,421,421,368,493,291,540,264,540,231,568,173,566,117],[344,421,137,351,158,262,159,187,303,191],[493,291,619,288]],
    rivers:[[19,-30,252,112,253,158,261,307,257,446,232,546,249,728,255]],
    bridges:[[158,261,7,32],[307,257,8,35],[540,249,10,37]],ponds:[[244,124,45,14],[596,374,30,43]],style:'frost'
  },
  hai:{
    town:[106,281],back:[17,279,'east'],other:[432,287,'潮汐神殿'],secret:[628,427],boss:[610,122,'沧浪礁 · 覆海龙王'],event:[334,138],
    sites:[[174,426,'渔火湾','port'],[479,442,'海角灯塔','tower'],[512,130,'珊瑚礁','coast']],
    paths:[[17,279,106,281,184,278,256,278,337,275,432,287,523,285,617,285,610,122],[106,281,173,173,224,141,334,138,419,130,512,130,610,122],[106,281,174,426,252,426,366,418,479,442,628,427,617,285],[432,287,450,234,450,161,419,130],[432,287,479,442]],
    rivers:[[44,250,-20,250,194,245,276,250,436,257,596],[51,548,-20,546,152,562,282,551,429,538,596],[23,-20,351,135,354,267,362,465,356,620,354,810,360]],
    bridges:[[250,140,61,7],[245,278,65,8],[250,426,66,7],[546,130,68,7],[562,285,72,8],[551,435,72,7],[148,354,9,50],[455,357,10,49],[621,354,9,47]],
    ponds:[[387,199,43,19],[154,75,61,21],[363,500,25,30],[670,244,32,18]],style:'port'
  }
}

export function outer(m){
  const {poi,road,zone,river,pond,bridge,town,exit,site,event,gate,boss}=pen(m),d=outskirts[m.id]
  const [x,y]=d.town
  town(m.start,m.home,x,y,24,d.style)
  town('retreat-'+m.id,d.other[2],d.other[0],d.other[1],18,d.style)
  poi('vendor-'+m.id,'行脚商人','supply',x+6,y-3)
  poi('hermit-'+m.id,'游方郎中','supply',d.other[0]+6,d.other[1]-3)
  const work={
    sha:[['刀阵木人','practice'],['商队余料','chest']],
    ze:[['树屋药篓','herb'],['百草园','herb']],
    xue:[['猎户练武桩','practice'],['驿站炭火','campfire']],
    hai:[['渔行旧匣','chest'],['潮汐灵草','herb']]
  }[m.id]
  for(const [n,[name,type]] of work.entries()){
    const s=m.settlements[n]
    poi('craft-'+s.id,name,type,s.x-6,s.y+2,{minor:type!=='practice'})
  }
  if(m.id==='sha')m.cities.push({x,y,w:82,h:76})
  exit('back-'+m.id,'返回听雷郡',d.back[0],d.back[1],'he',d.back[2])
  for(const [sx,sy,name,biome] of d.sites){
    site(m.id+'-'+sx,name,sx,sy,biome)
    zone(name,sx,sy,77,biome)
  }
  const [bx,by,bossName]=d.boss
  gate(...d.secret);boss(bossName,bx,by);event(...d.event)
  d.paths.forEach((p,i)=>road(i?4:6,...p))
  d.rivers?.forEach(r=>river(...r))
  d.ponds?.forEach(p=>pond(...p))
  d.bridges?.forEach(p=>bridge(...p,true))
  zone(m.realm+'外',...d.secret,46,d.style)
  zone(bossName.split(' · ')[0],bx,by,58,d.style)
}

export function sanctum(m){
  const {poi,road,pond,prop}=pen(m)
  poi('leave','离开'+m.name,'leave',24,42)
  poi('spring','疗伤泉','spring',24,34)
  road(4,24,42,24,24)
  if(m.id==='trial')return
  if(m.id==='gu'){
    for(const x of [8,24,40])road(4,x,4,24,24)
    pond(10,35,4,6);pond(38,35,4,6)
  }else if(m.id==='ku'){
    road(3,2,15,17,15,24,24,31,33,46,33)
    road(3,2,33,17,33,24,24,31,15,46,15)
    for(const x of [13,35])prop('cliff',x,24,8,{solid:true})
  }else if(m.id==='chao'){
    for(const x of [8,40])for(const y of [9,39])prop('mushroom',x,y,5,{solid:true})
  }else if(m.id==='ta'){
    for(const x of [11,37])for(const y of [11,37])prop('spire',x,y,3,{solid:true})
    for(const q of [14,34]){road(3,q,4,q,44);road(3,4,q,44,q)}
  }else if(m.id==='yan'){
    for(const x of [2,46])pond(x,24,6,16)
    for(const y of [2,46])for(const x of [12,36])pond(x,y,9,6)
  }
}
