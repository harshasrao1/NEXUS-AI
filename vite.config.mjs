import tailwind from '@tailwindcss/vite'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
const target='http://127.0.0.1:8765'
async function ready(){
  try{
    const r=await fetch(target+'/api/system',{headers:{'X-Nexus':'1'},signal:AbortSignal.timeout(3000)})
    return r.ok && Array.isArray((await r.json()).apps)
  }catch{return false}
}
const backend={
  name:'nexus-backend',
  async configureServer(server){
    if(await ready())return
    console.log('Starting NEXUS Flask API on '+target)
    const child=spawn('.venv/Scripts/python.exe',['app.py','--browser'],{stdio:'inherit',windowsHide:true})
    let failure
    child.on('error',e=>{failure=e})
    const stop=()=>{if(child.exitCode===null&&!child.killed)child.kill()}
    process.once('exit',stop)
    server.httpServer?.once('close',stop)
    for(let i=0;i<300;i++){
      await delay(1000)
      if(await ready()){console.log('NEXUS API ready');return}
      if(failure||child.exitCode!==null)break
    }
    stop()
    throw failure||new Error('Flask failed to start. Check the Python output above and run setup.cmd if dependencies are missing.')
  }
}
export default {plugins:[backend,tailwind()],server:{proxy:{'/api':{target,changeOrigin:true,headers:{Origin:target}}}}}
