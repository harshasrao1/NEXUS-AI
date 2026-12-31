import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'
import {Orbit,Plus,MessageSquare,Library,Settings,Monitor,Search,Mic,ArrowUp,Square,Volume2,VolumeX,Sun,Moon,Trash2,Pencil,Activity,Menu,X,Paperclip,Globe,ExternalLink,Code2,Languages,Lightbulb,RefreshCw,Radio,Camera,Eye,Pause,Play,Cpu,HardDrive,Wifi,BatteryCharging,AlertTriangle,Sparkles,CheckCircle2,Palette,Download,LogOut,Lock,UserRound} from 'lucide-react'
import './style.css'

async function api(path,body,method=body===undefined?'GET':'POST',signal,extraHeaders={}){
 const raw=body instanceof Blob||body instanceof FormData
 const r=await fetch('/api/'+path,{method,signal,headers:{'X-Nexus':'1',...(!raw&&{'Content-Type':'application/json'}),...extraHeaders},body:raw?body:body===undefined?undefined:JSON.stringify(body)})
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Local service error '+r.status)
 return path.startsWith('chat/')?r.body.pipeThrough(new TextDecoderStream()).getReader():path==='screen'?r.blob():r.json()
}
function fmtUptime(sec=0){
 const h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60)
 return h>=24?`${Math.floor(h/24)}d ${h%24}h`:h>0?`${h}h ${m}m`:`${m}m`
}
function Sparkline({values=[],max=100,color='var(--cyan)'}){
 const w=240,h=46
 const top=Math.max(max,...values,1)
 const pts=values.length?values.map((v,i)=>`${values.length===1?w:(i/(values.length-1))*w},${h-4-(Math.min(top,Math.max(0,v))/top)*(h-8)}`).join(' '):`0,${h-4} ${w},${h-4}`
 const area=`0,${h} ${pts} ${w},${h}`
 return <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
  <polygon points={area} fill={color} opacity="0.14"/>
  <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
 </svg>
}
const THEMES={
 cyan:{name:'Nexus Cyan',accent:'#50e3ff',orb1:'#38eaff68',orb2:'#487affcc'},
 gemini:{name:'Gemini Nebula',accent:'#8ab4ff',orb1:'#9b72ff70',orb2:'#4796e3cc'},
 emerald:{name:'Emerald Matrix',accent:'#3ef0b4',orb1:'#34e89e68',orb2:'#0f9b8ecc'},
 amber:{name:'Solar Amber',accent:'#ffbe55',orb1:'#ffb34768',orb2:'#ff7b39cc'},
 rose:{name:'Crimson Pulse',accent:'#ff7597',orb1:'#ff6b9d68',orb2:'#b84dffcc'},
 arctic:{name:'Arctic Frost',accent:'#a5e8ff',orb1:'#b8f0ff68',orb2:'#60a5facc'},
 synthwave:{name:'Synthwave Neon',accent:'#f472b6',orb1:'#f472b670',orb2:'#22d3eecc'},
 lavender:{name:'Royal Lavender',accent:'#c084fc',orb1:'#c084fc68',orb2:'#818cf8cc'},
 sunset:{name:'Sunset Coral',accent:'#fb923c',orb1:'#fb923c68',orb2:'#f43f5ecc'},
 cobalt:{name:'Deep Cobalt',accent:'#60a5fa',orb1:'#60a5fa68',orb2:'#2563ebcc'},
 lime:{name:'Cyber Lime',accent:'#a3e635',orb1:'#a3e63568',orb2:'#22c55ecc'},
 mono:{name:'Obsidian Mono',accent:'#d4dce8',orb1:'#cbd5e160',orb2:'#94a3b8cc'},
 ocean:{name:'Deep Ocean',accent:'#2dd4bf',orb1:'#2dd4bf68',orb2:'#0284c7cc'},
 mint:{name:'Mint Breeze',accent:'#6ee7b7',orb1:'#6ee7b768',orb2:'#10b981cc'},
 gold:{name:'Royal Gold',accent:'#facc15',orb1:'#facc1568',orb2:'#d97706cc'},
 crimson:{name:'Ruby Red',accent:'#fb7185',orb1:'#fb718568',orb2:'#e11d48cc'},
 indigo:{name:'Midnight Indigo',accent:'#818cf8',orb1:'#818cf868',orb2:'#4f46e5cc'},
 peach:{name:'Warm Peach',accent:'#fdba74',orb1:'#fdba7468',orb2:'#f97316cc'},
 aqua:{name:'Electric Aqua',accent:'#22d3ee',orb1:'#22d3ee68',orb2:'#06b6d4cc'},
 violet:{name:'Ultra Violet',accent:'#a78bfa',orb1:'#a78bfa68',orb2:'#7c3aedcc'},
 copper:{name:'Bronze Copper',accent:'#e89f71',orb1:'#e89f7168',orb2:'#b45309cc'},
 forest:{name:'Forest Sage',accent:'#86efac',orb1:'#86efac68',orb2:'#15803dcc'},
 sky:{name:'Sky Horizon',accent:'#38bdf8',orb1:'#38bdf868',orb2:'#0ea5e9cc'},
 cherry:{name:'Cherry Blossom',accent:'#f9a8d4',orb1:'#f9a8d468',orb2:'#db2777cc'},
 slate:{name:'Steel Slate',accent:'#94a3b8',orb1:'#94a3b868',orb2:'#475569cc'},
}
const hosted=location.hostname.endsWith('.vercel.app')
const CLOUD_PROVIDERS={
 gemini:{name:'Google Gemini API (cloud + vision)',models:['gemini-2.5-flash','gemini-2.5-pro','gemini-2.0-flash'],placeholder:'AIza...'},
 groq:{name:'Groq (fast cloud)',models:['llama-3.3-70b-versatile','llama-3.1-8b-instant','meta-llama/llama-4-scout-17b-16e-instruct'],placeholder:'gsk_...'},
 openai:{name:'OpenAI',models:['gpt-4o-mini','gpt-4o','o4-mini'],placeholder:'sk-...'},
 openrouter:{name:'OpenRouter (multi-model)',models:['google/gemini-2.5-flash','anthropic/claude-sonnet-4','deepseek/deepseek-chat-v3-0324:free'],placeholder:'sk-or-...'},
}
const OLLAMA_PRESETS=[
 {tag:'qwen2.5:1.5b',note:'Fast · 1 GB'},
 {tag:'qwen2.5:3b',note:'Smarter · 2 GB'},
 {tag:'llama3.2:3b',note:'General · 2 GB'},
 {tag:'gemma3:4b',note:'Vision + Text · 3.3 GB'},
 {tag:'moondream',note:'Compact Vision · 1.7 GB'},
 {tag:'deepseek-r1:1.5b',note:'Reasoning · 1.1 GB'},
]
function Orb({theme='cyan'}){
 const canvas=useRef(),palette=useRef(THEMES[theme]||THEMES.cyan)
 useEffect(()=>{palette.current=THEMES[theme]||THEMES.cyan},[theme])
 useEffect(()=>{
  const c=canvas.current?.getContext('2d')
  if(!c)return
  let id
  function frame(ms){
   c.clearRect(0,0,600,600)
   const t=ms/1600
   for(let j=0;j<64;j++){
    c.beginPath()
    for(let i=0;i<=160;i++){
     const a=i*Math.PI/80,b=j*Math.PI/32
     const r=195+24*Math.sin(3*a+b+t)+17*Math.cos(5*a-b+t)
     const x=r*Math.cos(a),y=r*Math.sin(a)*Math.cos(b+t*.24)+33*Math.sin(x/58+t+b)
     c.lineTo(300+x*.93-y*.36,300+y*.93+x*.36)
    }
    c.strokeStyle=j%3?palette.current.orb1:palette.current.orb2
    c.lineWidth=1.35;c.stroke()
   }
   id=requestAnimationFrame(frame)
  }
  frame(0)
  return()=>{cancelAnimationFrame(id)}
 },[])
 return <canvas ref={canvas} width="600" height="600"/>
}
function ActivityTrace({steps=[],metrics,live=false,stage='',elapsed=0}){
 if(!live && !steps?.length && !metrics)return null
 return <div className="trace">
  <div className="trace-head">
   {live?<><i className="pulse"/><span>{stage||'Thinking…'}</span><small className="trace-time">{(elapsed/1000).toFixed(1)}s</small></>:
    <><CheckCircle2/><span>{metrics?`${(metrics.elapsed_ms/1000).toFixed(1)}s · ${metrics.tok_per_sec} tok/s · ${metrics.model}`:'Completed'}</span></>}
  </div>
  {steps?.length>0&&<div className="trace-steps">
   {steps.map((s,i)=><span key={i} className={'step '+(s.status||'done')}>
    {s.label}{s.detail?`: ${s.detail}`:''}{s.ms!=null&&s.ms>0?` (${s.ms}ms)`:''}
   </span>)}
  </div>}
 </div>
}
function loadPreferences(){
 const defaults={model:'qwen2.5:1.5b',provider:'ollama',theme:'cyan',geminiKey:'',geminiModel:'gemini-2.5-flash',keys:{},cloudModels:{},rate:170,lang:'',voice:'',web:true}
 if(hosted)return {...defaults,provider:'openrouter',cloudModels:{openrouter:'openrouter/free'},web:false,audio:false}
 try{
  const saved=JSON.parse(localStorage.getItem('nexus')||'{}')
  if(saved && typeof saved.model==='string')return {...defaults,...saved}
 }catch(error){console.warn('Using default preferences',error)}
 return defaults
}
function App({user,onLogout,cfg,setCfg}){
 const set=setCfg
 function pref(k,v){
  set(prev=>{
   const n={...prev,[k]:v}
   if(hosted)return n
   try{localStorage.setItem('nexus',JSON.stringify(n))}
   catch{E('Settings will only last for this session.')}
   return n
  })
 }
 const [page,P]=useState('Assistant'),[drawer,D]=useState(false),[chats,C]=useState([]),[key,K]=useState(''),[query,Q]=useState(''),[draft,T]=useState(''),[pending,A]=useState([]),[status,S]=useState('Idle'),[err,E]=useState(''),[sys,Y]=useState({}),[models,M]=useState(null),[voices,V]=useState([]),[files,F]=useState([]),[docs,B]=useState(false),[wake,W]=useState(false),[task,H]=useState('Ready'),[level,L]=useState(0)
 const [modelError,setModelError]=useState(''),[pullTag,setPullTag]=useState(''),[pullState,setPullState]=useState('')
 // Real-time AI activity state
 const [liveStage,setLiveStage]=useState(''),[liveSteps,setLiveSteps]=useState([]),[liveElapsed,setLiveElapsed]=useState(0),[liveOverview,setLiveOverview]=useState(null)
 // Real-time Live Voice mode (Gemini Live–style)
 const [liveMode,setLiveMode]=useState(false),liveModeRef=useRef(false)
 useEffect(()=>{liveModeRef.current=liveMode},[liveMode])
 // Real-time PC monitor state
 const [mon,setMon]=useState(null),[monPaused,setMonPaused]=useState(false)
 const [hist,setHist]=useState({cpu:[],ram:[],disk:[],down:[],up:[]})
 // Live Vision monitor state
 const [visionSrc,setVisionSrc]=useState('off'),[visionEvery,setVisionEvery]=useState(0),[visionFrame,setVisionFrame]=useState(null),[visionAuto,setVisionAuto]=useState(false),[visionStatus,setVisionStatus]=useState('Off')
 const videoRef=useRef(),camStreamRef=useRef(),visionFrameRef=useRef(null)
 useEffect(()=>{visionFrameRef.current=visionFrame},[visionFrame])

 const current=chats.find(c=>c.id===key),busy=status!=='Idle',end=useRef(),job=useRef(),rec=useRef(),latest=useRef(),statusRef=useRef('Idle'),cfgRef=useRef(cfg)
 useEffect(()=>{statusRef.current=status},[status])
 useEffect(()=>{cfgRef.current=cfg},[cfg])

 const getCloudModel=(c,prov)=>prov==='gemini'?(c.geminiModel||CLOUD_PROVIDERS.gemini.models[0]):(c.cloudModels?.[prov]||CLOUD_PROVIDERS[prov]?.models[0]||'')
 const getCloudKey=(c,prov)=>prov==='gemini'?(c.keys?.gemini||c.geminiKey||''):(c.keys?.[prov]||'')
 const activeModel=cfg.provider==='ollama'?cfg.model:getCloudModel(cfg,cfg.provider)
 const modelReady=cfg.provider==='ollama'?!!models?.includes(cfg.model):!!getCloudKey(cfg,cfg.provider)?.trim()
 const activeTheme=THEMES[cfg.theme]?cfg.theme:'cyan'
 function cycleTheme(){
  const list=Object.keys(THEMES)
  pref('theme',list[(list.indexOf(activeTheme)+1)%list.length])
 }
 async function pullOllamaModel(tag=pullTag){
  const name=tag.trim()
  if(!name||pullState)return
  setPullState(`Pulling ${name}…`);E('')
  try{
   const r=await fetch('/api/models/pull',{method:'POST',headers:{'X-Nexus':'1','Content-Type':'application/json'},body:JSON.stringify({name})})
   if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Pull failed')
   const reader=r.body.pipeThrough(new TextDecoderStream()).getReader()
   let buf=''
   while(true){
    const {value,done}=await reader.read();if(done)break
    buf+=value
    const parts=buf.split('\n\n');buf=parts.pop()
    for(const part of parts){
     const obj=JSON.parse(part.slice(6))
     if(obj.error)throw Error(obj.error)
     if(obj.total&&obj.completed!=null){
      const pct=Math.round((obj.completed/obj.total)*100)
      setPullState(`${obj.status||'Downloading'} ${pct}%`)
     }else if(obj.status){
      setPullState(obj.status)
     }
    }
   }
   await check()
   pref('provider','ollama');pref('model',name);setPullTag('')
   H(`Installed ${name}`)
  }catch(e){fail(e)}
  finally{setPullState('')}
 }

 const refresh=()=>api('chats').then(C), library=()=>api('docs').then(F), check=()=>api('models').then(x=>{M(x.models);setModelError('')}).catch(e=>{M(null);setModelError(e.message)})
 function fail(e){E(e.message||String(e))}

 useEffect(()=>{
  refresh().catch(fail);library().catch(fail);check();api('voice').then(V).catch(()=>E('Windows voices unavailable. Check speech settings.'))
  const poll=()=>api('system').then(Y).catch(()=>Y({}))
  poll();const id=setInterval(poll,3000), modelTimer=setInterval(check,15000)
  return()=>{clearInterval(id);clearInterval(modelTimer)}
 },[])

 useEffect(()=>{end.current?.scrollIntoView()},[pending,key,page])

 // Elapsed timer while thinking
 useEffect(()=>{
  if(status!=='Thinking'){setLiveElapsed(0);return}
  const start=Date.now()
  const id=setInterval(()=>setLiveElapsed(Date.now()-start),100)
  return()=>{clearInterval(id)}
 },[status])

 // Real-time PC Monitor polling (2s when on Monitor tab and not paused)
 useEffect(()=>{
  if(page!=='Monitor'||monPaused)return
  let active=true
  const pull=()=>api('monitor').then(snap=>{
   if(!active)return
   setMon(snap)
   setHist(prev=>({
    cpu:[...prev.cpu,snap.cpu].slice(-30),
    ram:[...prev.ram,snap.ram].slice(-30),
    disk:[...prev.disk,snap.disk].slice(-30),
    down:[...prev.down,snap.net_down_kbps].slice(-30),
    up:[...prev.up,snap.net_up_kbps].slice(-30),
   }))
  }).catch(()=>{})
  pull()
  const id=setInterval(pull,2000)
  return()=>{active=false;clearInterval(id)}
 },[page,monPaused])

 // Camera stream lifecycle
 useEffect(()=>{
  if(visionSrc!=='camera'){
   camStreamRef.current?.getTracks().forEach(t=>t.stop())
   camStreamRef.current=null
   if(videoRef.current)videoRef.current.srcObject=null
   return
  }
  let cancelled=false
  navigator.mediaDevices.getUserMedia({video:{width:{ideal:960},height:{ideal:540}}}).then(stream=>{
   if(cancelled){stream.getTracks().forEach(t=>t.stop());return}
   camStreamRef.current=stream
   if(videoRef.current)videoRef.current.srcObject=stream
   setVisionStatus('Camera live')
  }).catch(e=>{
   setVisionSrc('off')
   setVisionStatus('Camera unavailable')
   fail(e)
  })
  return()=>{
   cancelled=true
   camStreamRef.current?.getTracks().forEach(t=>t.stop())
   camStreamRef.current=null
  }
 },[visionSrc])

 async function captureFrame(quiet=false){
  try{
   if(visionSrc==='screen'){
    const res=await api('screen/frame',{})
    setVisionFrame({image:res.image,label:'Screen frame',ts:res.timestamp})
    setVisionStatus(`Screen · ${res.timestamp}`)
    return {image:res.image,label:'Screen frame'}
   }
   if(visionSrc==='camera'&&videoRef.current?.videoWidth){
    const v=videoRef.current
    const maxW=960
    const scale=v.videoWidth>maxW?maxW/v.videoWidth:1
    const c=document.createElement('canvas')
    c.width=Math.round(v.videoWidth*scale)
    c.height=Math.round(v.videoHeight*scale)
    c.getContext('2d').drawImage(v,0,0,c.width,c.height)
    const image=c.toDataURL('image/jpeg',0.68)
    const ts=new Date().toLocaleTimeString('en-GB',{hour12:false})
    setVisionFrame({image,label:'Camera frame',ts})
    setVisionStatus(`Camera · ${ts}`)
    return {image,label:'Camera frame'}
   }
   return null
  }catch(e){
   if(!quiet)fail(e)
   setVisionStatus('Capture failed')
   return null
  }
 }

 // Periodic screen/camera monitoring
 useEffect(()=>{
  if(visionSrc==='off'||!visionEvery)return
  let stopped=false
  const tick=async()=>{
   if(stopped)return
   const frame=await captureFrame(true)
   if(stopped||!frame)return
   if(visionAuto&&!job.current&&statusRef.current==='Idle'){
    latest.current?.('Briefly monitor this live frame and point out anything important or changed.',false,{image:frame.image,imageLabel:frame.label})
   }
  }
  tick()
  const id=setInterval(tick,visionEvery*1000)
  return()=>{stopped=true;clearInterval(id)}
 },[visionSrc,visionEvery,visionAuto])

 function go(p){if(p!=='Assistant'){rec.current?.(false);setLiveMode(false)}P(p);D(false);E('')}
 function cancel(){
  job.current?.abort();if(job.current?.key)api('cancel/'+job.current.key,{}).catch(fail)
  job.current=null;rec.current?.(false);api('voice',undefined,'DELETE').catch(fail);A([]);setLiveStage('');setLiveSteps([]);S('Idle');refresh().catch(fail)
 }
 function endLive(){
  setLiveMode(false);W(false);cancel()
 }
 function interruptLive(){
  // Barge-in: stop speech/thinking immediately and restart listening
  job.current?.abort()
  if(job.current?.key)api('cancel/'+job.current.key,{}).catch(()=>{})
  job.current=null
  api('voice',undefined,'DELETE').catch(()=>{})
  S('Idle')
  setTimeout(()=>{if(liveModeRef.current&&!rec.current&&!job.current)listen(false,true)},180)
 }
 async function speak(text){
  const ctrl=new AbortController();job.current=ctrl;S('Speaking')
  try{await api('voice',{text,voice:cfgRef.current.voice,rate:cfgRef.current.rate})}catch(e){fail(e)}
  finally{if(job.current===ctrl){job.current=null;S('Idle')}}
 }
 async function openExternal(url){
  try{await api('open_url',{url});H('Opened '+url)}
  catch{window.open(url,'_blank','noopener,noreferrer')}
 }
 async function send(input=draft,retry=false,opts={}){
  const text=input.trim();if(!text||job.current)return
  if(hosted&&!modelReady){go('Settings');E('Enter an OpenRouter API key to send messages.');return}
  if(/^(cancel|stop|stop speaking)$/i.test(text)){cancel();T('');return}
  const app=sys.apps?.find(n=>text.toLowerCase()==='open '+n.toLowerCase())
  if(app){T('');return launch(app)}
  const navMatch=/^(?:open|go to|visit|redirect to)\s+(.+)$/i.exec(text)
  if(navMatch&&!opts.skipNav){
   const siteQ=navMatch[1].trim()
   if(siteQ&&!/\b(pc|settings|monitor|library)\b/i.test(siteQ)){
    try{
     const site=await api('official',{query:siteQ})
     if(site?.url)await openExternal(site.url)
    }catch{}
   }
  }
  const ctrl=new AbortController();job.current=ctrl
  const cnow=cfgRef.current
  const useModel=cnow.provider==='ollama'?cnow.model:getCloudModel(cnow,cnow.provider)
  const apiKey=cnow.provider==='ollama'?'':getCloudKey(cnow,cnow.provider).trim()
  const extraHeaders=apiKey?{'X-Api-Key':apiKey}:{}
  const img=opts.image||(visionSrc!=='off'&&visionFrameRef.current?visionFrameRef.current.image:null)
  const imgLabel=opts.imageLabel||(visionSrc!=='off'&&visionFrameRef.current?visionFrameRef.current.label:'Visual frame')
  E('');T('');setLiveStage(cnow.web?'Searching live sources…':'Preparing request…');setLiveSteps([]);setLiveOverview(null);S('Thinking')
  const user={role:'user',content:text,...(img&&{imageLabel:imgLabel})}
  const prefix=retry?[]:[user]
  A(prefix)
  try{
   const id=key||(await api('chats',{})).id
   if(ctrl.signal.aborted)return
   K(id);ctrl.key=id
   const payload={text,model:useModel,provider:cnow.provider,docs,web:!!cnow.web,retry,monitor_ctx:!!opts.monitorCtx}
   if(img){payload.image=img;payload.image_label=imgLabel}
   const reader=await api('chat/'+id,payload,'POST',ctrl.signal,extraHeaders)
   let buf='',answer='',sources=[],steps=[],metrics=null,finished=false
   while(true){
    const {value,done}=await reader.read();if(done)break
    buf+=value
    const chunks=buf.split('\n\n');buf=chunks.pop()
    for(const part of chunks){
     const obj=JSON.parse(part.slice(6))
     if(obj.error)throw Error(obj.error)
     if(obj.stage)setLiveStage(obj.stage)
     if(obj.step){steps=[...steps,obj.step];setLiveSteps(steps)}
     if(obj.overview)setLiveOverview(obj.overview)
     if(obj.notice)H(obj.notice)
     if(obj.sources){sources=obj.sources;H(sources.length?`Found ${sources.length} source${sources.length>1?'s':''}`:'Ready');if(answer)A([...prefix,{role:'assistant',content:answer,sources,steps,metrics}])}
     if(obj.metrics){metrics=obj.metrics}
     if(obj.done)finished=true
     if(obj.token){answer+=obj.token;A([...prefix,{role:'assistant',content:answer,sources,steps,metrics}])}
    }
   }
   if(!finished)throw Error('Stream interrupted')
   await refresh();if(ctrl.signal.aborted)return
   A([]);setLiveStage('');setLiveSteps([]);setLiveOverview(null)
   if(cnow.audio||liveModeRef.current)await speak(answer)
  }catch(e){if(!ctrl.signal.aborted){if(hosted)T(text);fail(e);await refresh().catch(fail);A([]);setLiveStage('');setLiveSteps([]);setLiveOverview(null)}}
  finally{if(job.current===ctrl){job.current=null;S('Idle')}}
 }
 latest.current=send

 async function listen(auto=false,isLive=false){
  if(rec.current||job.current)return
  let stream,ctx,timer,meter,closed=false,active=!auto,processing=false,final=false,heardSpeech=false,lastVoice=Date.now()
  const parts=[]
  function cleanup(){clearInterval(timer);clearInterval(meter);stream?.getTracks().forEach(t=>t.stop());ctx?.close();L(0)}
  function stop(submit){
   if(closed)return
   if(submit&&stream){stream.getTracks().forEach(t=>t.stop());S('Transcribing');return}
   closed=true;cleanup();rec.current=null;S('Idle')
  }
  rec.current=stop
  try{
   E('');S(auto?'Wake word':'Listening')
   stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(closed){cleanup();return}
   ctx=new AudioContext()
   const analyser=ctx.createAnalyser();ctx.createMediaStreamSource(stream).connect(analyser)
   const bins=new Uint8Array(analyser.frequencyBinCount)
   meter=setInterval(()=>{
    analyser.getByteFrequencyData(bins)
    const lv=Math.max(...bins)/255
    L(lv)
    if(isLive&&lv>0.12){heardSpeech=true;lastVoice=Date.now()}
   },100)
   const recorder=new MediaRecorder(stream)
   recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   let changed=Date.now(),last='',start=changed
   async function preview(){
    if(processing||closed)return
    if(!parts.length){if(final)stop(false);return}
    const complete=final
    processing=true
    try{
     let {text}=await api('transcribe?lang='+cfgRef.current.lang,new Blob(parts,{type:recorder.mimeType}))
     if(closed||(!complete&&final))return
     if(auto){
      const match=/\bhey[ ,]+nexus\b[.,!? ]*/i.exec(text)
      if(match){if(!active)changed=Date.now();active=true;S('Listening');text=text.slice(match.index+match[0].length)}
      else text=''
     }
     if(active&&text!==last){T(text);last=text;changed=Date.now();if(text.trim())heardSpeech=true}
     const silenceDone=isLive&&heardSpeech&&text.trim()&&(Date.now()-lastVoice>1800||Date.now()-changed>2200)
     if(complete||Date.now()-start>45000||(auto&&active&&Date.now()-changed>2200)||silenceDone){
      stop(false)
      if(text&&active)latest.current(text)
     }
    }catch(e){if(!closed){stop(false);W(false);setLiveMode(false);fail(e)}}
    finally{processing=false;if(final&&!complete&&!closed)preview()}
   }
   recorder.onstop=()=>{final=true;preview()}
   recorder.start(500);timer=setInterval(preview,1400)
  }catch(e){stop(false);W(false);setLiveMode(false);fail(e)}
 }

 // Wake word loop
 useEffect(()=>{
  if(wake&&!liveMode&&!busy&&page==='Assistant'&&!draft){
   const id=setTimeout(()=>{listen(true,false)},650)
   return()=>{clearTimeout(id)}
  }
 },[wake,liveMode,status,page,draft])

 // Hands-free Live Mode loop (auto-listen after speaking/thinking completes)
 useEffect(()=>{
  if(liveMode&&!busy&&page==='Assistant'){
   const id=setTimeout(()=>{if(liveModeRef.current&&!rec.current&&!job.current)listen(false,true)},350)
   return()=>{clearTimeout(id)}
  }
 },[liveMode,status,page])

 async function launch(name){
  try{await api('open',{name});H('Opened '+name)}catch(e){fail(e)}
 }
 async function edit(c,del){
  const title=del?confirm('Delete this conversation?'):prompt('Conversation title',c.title)
  if(!title)return
  try{await api('chats/'+c.id,del?undefined:{title},del?'DELETE':'PATCH');if(del&&key===c.id)K('');await refresh()}catch(e){fail(e)}
 }
 async function captureAndAsk(promptText='What is on this screen or camera right now? Give helpful details.'){
  const frame=await captureFrame()
  if(!frame)return
  P('Assistant');D(false)
  setTimeout(()=>{latest.current?.(promptText,false,{image:frame.image,imageLabel:frame.label})},50)
 }
 function askAboutPC(){
  P('Assistant');D(false)
  setTimeout(()=>{latest.current?.('Analyze my current PC health, CPU, RAM, disk, network, and top processes. Highlight any bottlenecks or tips.',false,{monitorCtx:true})},50)
 }
 function select(id){K(id);T('');go('Assistant')}
 const rows=[...(current?.messages||[]),...pending]
 const term=query.trim().toLowerCase()
 const matches=chats.filter(c=>!term||c.title.toLowerCase().includes(term)||c.messages.some(m=>m.content.toLowerCase().includes(term)))
 const last=rows.at(-1)
 const mic=status==='Listening'||status==='Wake word'
 return <div className={'shell theme-'+activeTheme+(cfg.light?' light':'')}>
 <aside className={drawer?'show':''}>
 <h1><Orbit size={32}/> NEXUS <span>AI</span><button className="mobile ml-auto" onClick={()=>D(false)}><X/></button></h1>
 <button className="primary" disabled={busy} onClick={()=>select('')}><Plus/>New chat</button>
 {[[MessageSquare,'Assistant'],[Activity,'Monitor'],[Library,'Library'],[Monitor,'Desktop'],[Settings,'Settings']].map(([Icon,n])=><button key={n} className={page===n?'selected':''} onClick={()=>go(n)}><Icon/>{n}</button>)}
 <small>CONVERSATIONS</small>
 <label className="search"><Search/><input placeholder="Search chats" value={query} onChange={e=>Q(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')Q('')}}/>{query&&<button aria-label="Clear search" onClick={()=>Q('')}><X/></button>}</label>
 <div className="overflow-auto flex-1">
 {!matches.length&&<p role="status" className="text-sm p-2">{term?'No matching chats. Search saved conversations here, or ask a new question in the message box.':'No saved chats yet.'}</p>}
 {matches.map(c=><div key={c.id} className={'history '+(key===c.id?'selected':'')}><button disabled={busy} className="truncate flex-1" onClick={()=>select(c.id)}>{c.title}</button><button title="Rename" disabled={busy} onClick={()=>edit(c,false)}><Pencil/></button><button title="Delete" disabled={busy} onClick={()=>edit(c,true)}><Trash2/></button></div>)}</div>
 <footer><Activity/>System monitor</footer>
 {['cpu','ram','disk'].map(n=><div className="bar" key={n}>{n.toUpperCase()}<progress value={sys[n]||0} max="100"/>{sys[n]??'–'}%</div>)}
 <div className="user-bar">
  <UserRound size={15}/><span className="truncate">{user.username}</span>
  <button title="Sign out" disabled={busy} onClick={onLogout}><LogOut size={15}/>Sign out</button>
 </div>
 </aside>
 <main>
 <header><button className="mobile" onClick={()=>D(true)}><Menu/></button><strong>{page}</strong>
 <button className={'ml-auto '+(liveMode?'live-btn':'')} title="Toggle hands-free Gemini Live voice mode" onClick={()=>{if(liveMode)endLive();else{go('Assistant');setLiveMode(true)}}}><Radio/>{liveMode?'Live ON':'Live'}</button>
 <button onClick={()=>go('Settings')}><i className={modelReady?'on':''}/>{activeModel}</button>
 <button title="Voice output" onClick={()=>{if(status==='Speaking')cancel();pref('audio',!cfg.audio)}}>{cfg.audio?<Volume2/>:<VolumeX/>}</button>
 <button title={`Switch AI theme (${THEMES[activeTheme].name})`} onClick={cycleTheme}><Palette/></button>
 <button title="Theme" onClick={()=>pref('light',!cfg.light)}>{cfg.light?<Moon/>:<Sun/>}</button></header>
 {err&&<div className="error">{err}<button onClick={()=>E('')}><X/></button></div>}
 {page==='Assistant'?<>
 <section className="flex-1 overflow-auto">
 {!rows.length?<div className="hero">
 <Orb theme={activeTheme}/><div className="tracking-[.23em] text-xs accent">NEXUS AI</div>
 <h2>How can I help you?</h2>
 <p>{hosted?(modelReady?'Text chat · OpenRouter Free':'Open Settings to enter an OpenRouter key.'):modelReady?(cfg.web?'Live web, Wikipedia, news & real-time monitoring ready':'Local intelligence • Offline mode'):(cfg.provider==='ollama'?'Connect or install a local model in Settings to start chatting.':`Enter your ${CLOUD_PROVIDERS[cfg.provider]?.name||cfg.provider} API key in Settings to start.`)}</p>
 <div className="flex flex-wrap justify-center gap-2 mt-6">{[[Lightbulb,'Explain a topic','Explain how '],[Code2,'Write code','Write a Python function that '],[Languages,'Translate','Translate into Hindi: '],[Activity,'Check PC health','__PC__']].map(([Icon,n,v])=><button key={n} onClick={()=>v==='__PC__'?askAboutPC():T(v)}><Icon/>{n}</button>)}</div>
 </div>:<article>{rows.map((m,i)=><div key={i} className={m.role}>{m.role==='assistant'?<><b><Orbit/>NEXUS AI<button disabled={busy} onClick={()=>speak(m.content)}><Volume2/></button></b>
 <ActivityTrace steps={m.steps} metrics={m.metrics}/>
 <Markdown skipHtml components={{img:()=>null,a:({children})=><span>{children}</span>}}>{m.content}</Markdown>
 {m.sources?.length>0&&<div className="sources">{m.sources.map((s,j)=><a key={j} className={s.type==='Official'?'official':''} href={s.url} target="_blank" rel="noopener noreferrer" title={s.url} onClick={e=>{e.preventDefault();openExternal(s.url)}}><span>{s.type}</span>{s.title}<ExternalLink/></a>)}</div>}</>:<>
 {m.imageLabel&&<div className="img-tag"><Eye/>{m.imageLabel}</div>}{m.content}</>}</div>)}
 {last?.role==='user'&&(status==='Thinking'?<>
 <ActivityTrace live stage={liveStage} steps={liveSteps} elapsed={liveElapsed}/>
 {liveOverview&&<div className="overview-card">
  {liveOverview.official&&<a className="official-btn" href={liveOverview.official.url} target="_blank" rel="noopener noreferrer" onClick={e=>{e.preventDefault();openExternal(liveOverview.official.url)}}><Globe size={14}/>{liveOverview.official.title} · {liveOverview.official.url}<ExternalLink size={13}/></a>}
  {liveOverview.snippet&&<p>{liveOverview.snippet}</p>}
 </div>}
 </>:!busy&&<>
 <p role="status">{err||(modelReady?'No reply was saved for this message.':cfg.provider==='gemini'?'Enter your Gemini API key in Settings.':(modelError||'Checking Ollama...'))}</p>
 <button onClick={()=>{check();send(last.content,true)}}><RefreshCw/>Retry</button>
 <button onClick={()=>go('Settings')}>Model settings</button></>)}
 <div ref={end}/></article>}
 </section>
 <div className="dock">
 {liveMode&&<div className="live-banner">
  <i className="pulse"/>
  <div><strong>Live Voice Mode</strong><small>{status==='Listening'?'Listening — pause to send':status==='Speaking'?'Speaking — tap Interrupt to talk':status}</small></div>
  <div className="live-meter"><span style={{width:Math.min(100,Math.round(level*140))+'%'}}/></div>
  {status==='Speaking'||status==='Thinking'?<button onClick={interruptLive}><Mic/>Interrupt</button>:mic&&<button onClick={()=>rec.current?.(true)}><ArrowUp/>Send</button>}
  <button onClick={endLive}><Square/>End</button>
 </div>}
 {visionSrc!=='off'&&visionFrame&&<div className="vision-chip">
  <img src={visionFrame.image} alt={visionFrame.label}/>
  <span><Eye/>{visionFrame.label} · {visionFrame.ts}</span>
  <button onClick={()=>captureAndAsk()}><Sparkles/>Ask</button>
  <button title="Turn off live vision" onClick={()=>{setVisionSrc('off');setVisionFrame(null);setVisionEvery(0);setVisionAuto(false)}}><X/></button>
 </div>}
 <div className="wave">{Array.from({length:27},(_,i)=><em key={i} style={{height:3+Math.abs(Math.sin(i*31))*(mic?level*28:busy?18:6),animationDelay:i*.08+'s'}}/>)} {status}</div>
 <div className="composer">
 <button title="Live web & Wikipedia search" className={cfg.web?'selected':''} onClick={()=>pref('web',!cfg.web)}><Globe/>{cfg.web?'Web':''}</button>
 <button title="Use library" className={docs?'selected':''} onClick={()=>B(!docs)}><Paperclip/>{docs?'Library':''}</button>
 <textarea aria-label="Message" rows="2" value={draft} disabled={busy&&!mic} placeholder="Ask Nexus anything…" onChange={e=>T(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!busy){e.preventDefault();send()}}}/>
 <button title="Start or finish recording" disabled={busy&&!mic} className={mic?'selected':''} onClick={()=>mic?rec.current?.(true):listen()}><Mic/></button>
 <button className="primary" title={busy?'Cancel':'Send'} onClick={()=>{if(busy){W(false);setLiveMode(false);cancel()}else send()}}>{busy?<Square/>:<ArrowUp/>}</button>
 </div><p className="text-center text-xs mt-3">{task} · {liveMode?'Live hands-free':wake?'Wake word enabled':'Push to talk'} · {hosted?'OpenRouter Free':cfg.provider==='gemini'?'Gemini API':'Local Ollama'}</p></div></>:<section className="overflow-auto"><article>
{page==='Monitor'?<>
 <div className="mon-head">
  <div><h2>Real-time Monitor</h2><p>{mon?`Live telemetry · Updated ${mon.timestamp} · Uptime ${fmtUptime(mon.uptime_sec)}`:'Connecting to system telemetry…'}</p></div>
  <div className="mon-actions">
   <button onClick={()=>setMonPaused(!monPaused)}>{monPaused?<Play/>:<Pause/>}{monPaused?'Resume':'Pause'}</button>
   <button className="primary" onClick={askAboutPC}><Sparkles/>Ask AI about PC</button>
  </div>
 </div>
 {mon?.alerts?.length>0&&<div className="alerts">{mon.alerts.map((a,i)=><div key={i} className={'alert '+a.level}><AlertTriangle/>{a.message}</div>)}</div>}
 <div className="mon-grid">
  <div className="kpi"><div><Cpu/>CPU<span>{mon?`${mon.cpu}%`:'–'}</span></div><small>{mon?`${mon.cpu_cores} logical threads`:'Waiting…'}</small><Sparkline values={hist.cpu} max={100} color="#50e3ff"/></div>
  <div className="kpi"><div><Activity/>RAM<span>{mon?`${mon.ram}%`:'–'}</span></div><small>{mon?`${mon.ram_used_gb} / ${mon.ram_total_gb} GB`:'Waiting…'}</small><Sparkline values={hist.ram} max={100} color="#7c8cff"/></div>
  <div className="kpi"><div><HardDrive/>Disk<span>{mon?`${mon.disk}%`:'–'}</span></div><small>{mon?`${mon.disk_used_gb} / ${mon.disk_total_gb} GB`:'Waiting…'}</small><Sparkline values={hist.disk} max={100} color="#42edbf"/></div>
  <div className="kpi"><div><Wifi/>Network<span>{mon?`${mon.net_down_kbps}`:'–'}</span></div><small>{mon?`↓ ${mon.net_down_kbps} KB/s · ↑ ${mon.net_up_kbps} KB/s`:'Waiting…'}</small><Sparkline values={hist.down} max={50} color="#ffb85a"/></div>
 </div>
 {mon?.battery&&<p className="mt-3 text-sm inline-flex items-center gap-2"><BatteryCharging size={16}/>Battery: <strong>{mon.battery.percent}%</strong> ({mon.battery.plugged?'Plugged in / Charging':'On battery'})</p>}
 <h2>Live Screen &amp; Camera Vision</h2>
 <p>Capture frames explicitly to preview and ask AI about what is happening. {cfg.provider==='ollama'&&cfg.model.includes('qwen2.5:1.5b')?'Note: qwen2.5:1.5b is text-only—switch to Gemini API or a local Ollama vision model (e.g. llava / gemma3:4b) in Settings for image understanding.':cfg.provider==='gemini'?'Frames are sent to Gemini API only when you click Capture & Ask or enable Auto-analyze.':'Frames stay local on this PC.'}</p>
 <div className="vision-controls">
  <select value={visionSrc} onChange={e=>{setVisionSrc(e.target.value);if(e.target.value==='off'){setVisionFrame(null);setVisionAuto(false);setVisionStatus('Off')}}}>
   <option value="off">Vision Off</option>
   <option value="screen">Screen Capture</option>
   <option value="camera">Camera</option>
  </select>
  <select value={visionEvery} onChange={e=>setVisionEvery(+e.target.value)} disabled={visionSrc==='off'}>
   <option value={0}>Manual capture</option>
   <option value={5}>Every 5s</option>
   <option value={10}>Every 10s</option>
   <option value={30}>Every 30s</option>
  </select>
  <button disabled={visionSrc==='off'} onClick={()=>captureFrame()}><Camera/>Capture now</button>
  <button className="primary" disabled={visionSrc==='off'} onClick={()=>captureAndAsk()}><Sparkles/>Capture &amp; Ask</button>
 </div>
 {visionSrc!=='off'&&<label><input type="checkbox" checked={visionAuto} onChange={e=>setVisionAuto(e.target.checked)} disabled={!visionEvery}/>Auto-analyze every interval ({visionStatus})</label>}
 {visionSrc==='camera'&&<video ref={videoRef} autoPlay playsInline muted className="vision-preview"/>}
 {visionSrc==='screen'&&visionFrame&&<img src={visionFrame.image} alt="Live screen preview" className="vision-preview"/>}
 <h2>Top Processes by Memory</h2>
 <div className="proc-table">
  <div className="proc-row proc-head"><span>Process</span><span>PID</span><span>RAM</span></div>
  {(mon?.processes||[]).map(p=><div className="proc-row" key={p.pid}><span className="truncate">{p.name}</span><span>{p.pid}</span><span>{p.ram_mb} MB</span></div>)}
 </div>
</>:page==='Settings'?<>
<h2>AI Theme &amp; Appearance</h2>
<div className="theme-grid">
 {Object.entries(THEMES).map(([id,th])=><button key={id} className={'theme-card '+(activeTheme===id?'selected':'')} onClick={()=>pref('theme',id)}><span className="swatch" style={{background:th.accent}}/>{th.name}</button>)}
</div>
<label>Light mode<input type="checkbox" checked={!!cfg.light} onChange={e=>pref('light',e.target.checked)}/></label>
<h2>AI Provider &amp; Models</h2>
{hosted?<><h3>Text chat · OpenRouter Free</h3><p>Messages are saved to your account. Your recent conversation goes to OpenRouter and its selected model provider.</p><a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">Get an OpenRouter key ↗</a><label>OpenRouter API key<input type="password" autoComplete="off" placeholder="sk-or-…" value={cfg.keys.openrouter||''} onChange={e=>pref('keys',{openrouter:e.target.value})}/></label><p>The key passes through the backend and is cleared on refresh or logout.</p><button className="primary" disabled={!modelReady} onClick={()=>go('Assistant')}>Back to chat</button></>:<>
<label>AI Provider<select value={cfg.provider} onChange={e=>pref('provider',e.target.value)}>
 <option value="ollama">Ollama (local &amp; offline)</option>
 {Object.entries(CLOUD_PROVIDERS).map(([id,info])=><option key={id} value={id}>{info.name}</option>)}
</select></label>
{cfg.provider!=='ollama'?<>
 <label>Model<input list="cloud-models" value={getCloudModel(cfg,cfg.provider)} onChange={e=>{const val=e.target.value;if(cfg.provider==='gemini')pref('geminiModel',val);else pref('cloudModels',{...cfg.cloudModels,[cfg.provider]:val})}}/></label>
 <datalist id="cloud-models">{CLOUD_PROVIDERS[cfg.provider]?.models.map(m=><option key={m}>{m}</option>)}</datalist>
 <div className="preset-row">
  {CLOUD_PROVIDERS[cfg.provider]?.models.map(m=><button key={m} className={getCloudModel(cfg,cfg.provider)===m?'selected':''} onClick={()=>{if(cfg.provider==='gemini')pref('geminiModel',m);else pref('cloudModels',{...cfg.cloudModels,[cfg.provider]:m})}}>{m}</button>)}
 </div>
 <label>API key<input type="password" placeholder={CLOUD_PROVIDERS[cfg.provider]?.placeholder} value={getCloudKey(cfg,cfg.provider)} onChange={e=>pref('keys',{...cfg.keys,[cfg.provider]:e.target.value})}/></label>
 <p>Your API key is stored only in this browser's local storage and sent directly via header when you use this provider. It is never written to the SQLite chat database.</p>
</>:<>
 <label>Installed Ollama model<input list="models" value={cfg.model} onChange={e=>pref('model',e.target.value)}/></label>
 <datalist id="models">{models?.map(n=><option key={n}>{n}</option>)}</datalist>
 {models?.length>0&&<div className="preset-row">{models.map(n=><button key={n} className={cfg.model===n?'selected':''} onClick={()=>pref('model',n)}>{n}</button>)}</div>}
 <button onClick={check}><RefreshCw/>Refresh models</button>
 {!models?<p role="status">{modelError||'Checking Ollama...'}</p>:models.length===0?<p>Install a model below or run <code>ollama pull qwen2.5:1.5b</code>.</p>:!models.includes(cfg.model)&&<p>Select an installed model above or install it below.</p>}
 <h3 className="subhead">Add local Ollama model</h3>
 <div className="preset-row">
  {OLLAMA_PRESETS.map(p=><button key={p.tag} disabled={!!pullState} onClick={()=>pullOllamaModel(p.tag)}><Download size={14}/>{p.tag}<small>{p.note}</small></button>)}
 </div>
 <div className="pull-row">
  <input placeholder="Or enter any Ollama tag (e.g. phi3:mini)" value={pullTag} disabled={!!pullState} onChange={e=>setPullTag(e.target.value)}/>
  <button className="primary" disabled={!pullTag.trim()||!!pullState} onClick={()=>pullOllamaModel()}>{pullState||'Pull model'}</button>
 </div>
</>}
<label>Search web, Wikipedia, news &amp; weather<input type="checkbox" checked={!!cfg.web} onChange={e=>pref('web',e.target.checked)}/></label>
<p>When enabled, NEXUS looks up live Wikipedia, DuckDuckGo Instant Answer, Google News, and Open-Meteo weather (no API key needed) and cites sources under each reply.</p>
</>}
<h2>Voice</h2>
<label>Recognition<select value={cfg.lang} onChange={e=>pref('lang',e.target.value)}><option value="">Automatic</option><option value="en">English</option><option value="hi">Hindi</option><option value="kn">Kannada</option></select></label>
<label>Windows voice<select value={cfg.voice} onChange={e=>pref('voice',e.target.value)}><option value="">System default</option>{voices.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
<label>Speed · {cfg.rate} wpm<input type="range" min="90" max="260" value={cfg.rate} onChange={e=>pref('rate',+e.target.value)}/></label>
<label>Read answers aloud<input type="checkbox" checked={!!cfg.audio} onChange={e=>pref('audio',e.target.checked)}/></label>
<label>Listen for “Hey Nexus” this session<input type="checkbox" checked={wake} onChange={e=>{W(e.target.checked);if(!e.target.checked)rec.current?.(false)}}/></label>
<p>When enabled, the microphone uses local Whisper while the assistant is idle. Say “Hey Nexus” followed by your request. First use downloads model files.</p>
</>:page==='Library'?<>
<h2>Document library</h2><p>Index a text PDF or DOCX locally. First use downloads the embedding model. Enable the paperclip in chat to search all indexed documents.</p>
<label>{task}<input type="file" accept=".pdf,.docx" disabled={task==='Indexing…'} onChange={async e=>{const f=e.target.files[0];if(!f)return;const form=new FormData();form.append('file',f);H('Indexing…');try{await api('docs',form);await library();H('Indexed '+f.name);B(true)}catch(e){fail(e);H('Index failed')}}}/></label>
{files.map(f=><label key={f.id}>{f.name}<button onClick={async()=>{if(confirm('Remove index for '+f.name+'?'))try{await api('docs/'+f.id,undefined,'DELETE');await library()}catch(e){fail(e)}}}><Trash2/></button></label>)}
</>:<>
<h2>Desktop controls</h2><p>{task}</p>
{sys.apps?.map(n=><button key={n} onClick={()=>launch(n)}><Monitor/>Open {n}</button>)}
<button onClick={async()=>{try{const a=document.createElement('a');a.href=URL.createObjectURL(await api('screen',{}));a.download='nexus.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}catch(e){fail(e)}}}>Save screenshot</button>
</>}
{busy&&<button onClick={()=>{W(false);setLiveMode(false);cancel()}}>Cancel {status}</button>}
</article></section>}
</main></div>
}
function LoginPage({hasUsers,onAuth,cfg}){
 const [mode,setMode]=useState(hasUsers?'login':'register')
 const [username,setUsername]=useState('')
 const [password,setPassword]=useState('')
 const [showPw,setShowPw]=useState(false)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const activeTheme=THEMES[cfg.theme]?cfg.theme:'cyan'

 async function submit(e){
  e.preventDefault()
  if(busy)return
  setError('');setBusy(true)
  try{
   const res=await api(mode==='login'?'auth/login':'auth/register',{username,password})
   onAuth(res.user)
  }catch(err){
   setError(err.message||String(err))
  }finally{
   setBusy(false)
  }
 }

 return <div className={'shell auth-shell theme-'+activeTheme+(cfg.light?' light':'')}>
  <div className="auth-orb"><Orb theme={activeTheme}/></div>
  <form className="auth-card" onSubmit={submit}>
   <div className="auth-brand"><Orbit size={30}/><span>NEXUS <b>AI</b></span></div>
   <h2>{mode==='login'?'Welcome back':'Create your account'}</h2>
   <p>{mode==='login'?'Sign in to your local NEXUS workspace.':'Set up a local account to keep your chats private.'}</p>
   <div className="auth-tabs">
    <button type="button" className={mode==='login'?'selected':''} onClick={()=>{setMode('login');setError('')}}>Sign in</button>
    <button type="button" className={mode==='register'?'selected':''} onClick={()=>{setMode('register');setError('')}}>Create account</button>
   </div>
   {error&&<div className="auth-err" role="alert">{error}</div>}
   <label className="auth-field">
    <UserRound size={16}/>
    <input autoFocus autoComplete="username" placeholder="Username (3-32 chars)" value={username} onChange={e=>setUsername(e.target.value)} required/>
   </label>
   <label className="auth-field">
    <Lock size={16}/>
    <input type={showPw?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} placeholder="Password (12+ chars)" value={password} onChange={e=>setPassword(e.target.value)} required/>
    <button type="button" className="auth-eye" onClick={()=>setShowPw(!showPw)}>{showPw?'Hide':'Show'}</button>
   </label>
   <button className="primary auth-submit" type="submit" disabled={busy}>{busy?'Please wait…':(mode==='login'?'Sign in':'Create account')}</button>
  </form>
 </div>
}

function Root(){
 const [cfg,setCfg]=useState(loadPreferences)
 const [auth,setAuth]=useState({loading:true,user:null,hasUsers:true})
 useEffect(()=>{
  api('auth/me').then(res=>setAuth({loading:false,user:res.user,hasUsers:res.has_users})).catch(()=>setAuth({loading:false,user:null,hasUsers:true}))
 },[])
 async function logout(){
  await api('auth/logout',{}).catch(()=>{})
  if(hosted)setCfg(loadPreferences())
  setAuth(prev=>({loading:false,user:null,hasUsers:true}))
 }
 const activeTheme=THEMES[cfg.theme]?cfg.theme:'cyan'
 if(auth.loading){
  return <div className={'shell auth-shell theme-'+activeTheme+(cfg.light?' light':'')}><p>Loading NEXUS AI…</p></div>
 }
 if(!auth.user){
  return <LoginPage hasUsers={auth.hasUsers} cfg={cfg} onAuth={user=>setAuth({loading:false,user,hasUsers:true})}/>
 }
 return <App user={auth.user} onLogout={logout} cfg={cfg} setCfg={setCfg}/>
}

class AppBoundary extends React.Component{
 state={error:null}
 static getDerivedStateFromError(error){return {error}}
 render(){
  if(!this.state.error)return this.props.children
  return <div className="startup" role="alert">
   <h2>NEXUS AI could not display this page</h2>
   <p>{String(this.state.error)}</p>
   <button onClick={()=>location.reload()}>Reload</button>
  </div>
 }
}
createRoot(document.getElementById('root')).render(<AppBoundary><Root/></AppBoundary>)