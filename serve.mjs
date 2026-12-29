import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {parseArgs} from 'node:util'

const {values:{port}}=parseArgs({options:{port:{type:'string',default:'4173'}}})
if (!/^\d+$/.test(port) || Number(port)<1 || Number(port)>65535)
  throw Error('无效的本地端口 '+port)

const types={html:'text/html',css:'text/css',mjs:'text/javascript'}
// 仅发布游戏资源，启动时一次读完，缺失文件立即报告路径。
const files=new Map()
for (const path of ['index.html','styles.css','src/main.mjs','src/core/config.mjs',
  'src/core/finance.mjs','src/core/decor.mjs','src/core/honors.mjs','src/core/social.mjs','src/core/cards.mjs','src/core/mahjong.mjs','src/core/festival.mjs','src/core/nightMarket.mjs',
  'src/core/rush.mjs','src/core/recipesLab.mjs',
  'src/core/engine.mjs','src/core/cameos.mjs','src/core/events.mjs','src/core/market.mjs','src/core/orders.mjs','src/core/format.mjs','src/art/pixels.mjs','src/art/palette.mjs',
  'src/art/sprites.mjs','src/art/cameoSprites.mjs','src/render/layout.mjs','src/render/cutscenes.mjs',
  'src/render/decorSprites.mjs','src/render/decorView.mjs','src/render/rushRenderer.mjs',
  'src/art/festivalSprites.mjs','src/render/festivalRenderer.mjs','src/render/nightRenderer.mjs','src/render/festivalView.mjs','src/render/parlorView.mjs',
  'src/render/honorsView.mjs','src/render/socialView.mjs','src/render/labView.mjs','src/render/tutorial.mjs','src/render/renderer.mjs','src/audio/soundEngine.mjs']) {
  files.set('/'+path,{data:await readFile(new URL(path,import.meta.url)),type:types[path.split('.').at(-1)]})
}
files.set('/',files.get('/index.html'))

// 发送本地资源。req 为浏览器请求，res 为响应流。
function serve(req,res) {
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{Allow:'GET, HEAD'}).end()
  const file=files.get(req.url.split('?')[0])
  if (!file) return res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}).end('未发布的资源')
  res.writeHead(200,{'Content-Type':file.type+'; charset=utf-8','Content-Length':file.data.length,
    'Cache-Control':'no-store'})
  res.end(req.method==='HEAD'?undefined:file.data)
}
// 服务监听成功后输出入口。无参数。
function listening() { console.log('晨光早点铺已开门  http://127.0.0.1:'+port+'/') }
createServer(serve).listen(Number(port),'127.0.0.1',listening)
