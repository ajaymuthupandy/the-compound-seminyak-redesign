import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const clamp=THREE.MathUtils.clamp;
const CAPTURE=new URLSearchParams(location.search).has('t');
const REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches;
let manager;

export function getSceneManager(){
  if(!manager)manager=createManager();
  return manager;
}

function fallbackManager(){
  window.__SCENE_READY__='fallback';
  window.__SCENE_STATS__={fallback:true,calls:0,triangles:0};
  window.__seek=()=>{};window.__play=()=>{};window.__SCENE_CAPTURE__=()=>null;
  return {mountTo(mount){if(mount){mount.classList.remove('scene-ready');mount.classList.add('scene-fallback');}},setRoute(){},setProgress(){},resize(){},draw(){},dispose(){}};
}

function createManager(){
  const probe=document.createElement('canvas');
  const supported=probe.getContext('webgl2')||probe.getContext('webgl');
  if(!supported)return fallbackManager();
  const lowPower=innerWidth<700||(navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||navigator.connection?.saveData;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x171813);
  scene.fog=new THREE.Fog(0x171813,15,36);
  let renderer;
  try{
    renderer=new THREE.WebGLRenderer({antialias:!lowPower,alpha:false,powerPreference:lowPower?'low-power':'high-performance',preserveDrawingBuffer:false});
  }catch{
    return fallbackManager();
  }
  let quality=lowPower?0:1;
  renderer.setPixelRatio(Math.min(devicePixelRatio,quality?1.5:1.1));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden','true');
  renderer.domElement.style.pointerEvents='none';
  const pmrem=new THREE.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;
  scene.environmentIntensity=quality?.55:.35;
  pmrem.dispose();

  const camera=new THREE.PerspectiveCamera(35,1,.1,80);
  const hemi=new THREE.HemisphereLight(0xf7efe2,0x25271f,1.8);
  scene.add(hemi);
  const key=new THREE.DirectionalLight(0xfff0dc,4.1);
  key.position.set(-5,9,7);
  key.castShadow=true;
  const shadowSize=quality?1024:512;
  key.shadow.mapSize.set(shadowSize,shadowSize);
  key.shadow.camera.left=-9;key.shadow.camera.right=9;key.shadow.camera.top=8;key.shadow.camera.bottom=-4;
  key.shadow.camera.near=.5;key.shadow.camera.far=28;
  key.shadow.bias=-.0004;key.shadow.normalBias=.02;
  scene.add(key);
  const rim=new THREE.PointLight(0xe75a31,16,18,2);
  rim.position.set(5,3,3);scene.add(rim);
  const fill=new THREE.PointLight(0xd9e3df,12,20,2);
  fill.position.set(-5,3,4);scene.add(fill);

  const floor=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.MeshStandardMaterial({color:0x20211c,roughness:.3,metalness:.22}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.03;floor.receiveShadow=true;scene.add(floor);
  const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(32,14),new THREE.MeshStandardMaterial({color:0x1d1e19,roughness:.92}));
  backdrop.position.set(0,5,-4);backdrop.receiveShadow=true;scene.add(backdrop);

  const installation=new THREE.Group();scene.add(installation);
  const frameMaterial=new THREE.MeshStandardMaterial({color:0x2d2f29,roughness:.32,metalness:.72});
  const trimMaterial=new THREE.MeshStandardMaterial({color:0xe75a31,roughness:.38,metalness:.35});
  const pedestalMaterial=new THREE.MeshStandardMaterial({color:0x24251f,roughness:.48,metalness:.32});
  const panelDefinitions=[
    {name:'main',url:'/images/gym-hero.webp',width:5.6,height:3.733,position:[0,2.25,0],rotation:-.035},
    {name:'left',url:'/images/recovery-lounge.webp',width:2.5,height:3.4,position:[-4.25,1.9,-.85],rotation:.22},
    {name:'right',url:'/images/rooftop.webp',width:2.5,height:3.4,position:[4.25,1.9,-1.05],rotation:-.24}
  ];
  const panels={};
  const photoMaterials={};
  panelDefinitions.forEach(definition=>{
    const group=new THREE.Group();
    group.position.set(...definition.position);group.rotation.y=definition.rotation;
    const frame=new THREE.Mesh(new RoundedBoxGeometry(definition.width+.16,definition.height+.16,.16,2,.055),frameMaterial);
    frame.castShadow=true;frame.receiveShadow=true;group.add(frame);
    const photoMaterial=new THREE.MeshStandardMaterial({color:0x55564f,roughness:.36,metalness:.02});
    const photo=new THREE.Mesh(new THREE.PlaneGeometry(definition.width,definition.height),photoMaterial);
    photo.position.z=.086;group.add(photo);
    const trim=new THREE.Mesh(new THREE.BoxGeometry(definition.width+.12,.025,.04),trimMaterial);
    trim.position.set(0,-definition.height/2-.045,.105);group.add(trim);
    installation.add(group);
    panels[definition.name]={group,base:definition.position.slice()};
    photoMaterials[definition.name]=photoMaterial;
    const pedestal=new THREE.Mesh(new RoundedBoxGeometry(definition.width+.35,.18,1.05,1,.035),pedestalMaterial);
    pedestal.position.set(definition.position[0],.09,definition.position[2]);pedestal.castShadow=true;pedestal.receiveShadow=true;installation.add(pedestal);
  });

  const loader=new THREE.TextureLoader();
  function prepareTexture(texture,definition){
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=Math.min(quality?4:2,renderer.capabilities.getMaxAnisotropy());
    const imageAspect=texture.image.width/texture.image.height;
    const panelAspect=definition.width/definition.height;
    if(imageAspect>panelAspect){
      texture.repeat.x=panelAspect/imageAspect;texture.offset.x=(1-texture.repeat.x)/2;
    }else{
      texture.repeat.y=imageAspect/panelAspect;texture.offset.y=(1-texture.repeat.y)/2;
    }
    return texture;
  }
  let assetsReady=false;
  const assets=Promise.all(panelDefinitions.map(async definition=>{
    const texture=prepareTexture(await loader.loadAsync(definition.url),definition);
    photoMaterials[definition.name].map=texture;
    photoMaterials[definition.name].color.set(0xffffff);
    photoMaterials[definition.name].needsUpdate=true;
  })).then(()=>{assetsReady=true;}).catch(()=>{assetsReady=false;mount?.classList.add('scene-fallback');window.__SCENE_READY__='fallback';window.__SCENE_STATS__={fallback:true,calls:0,triangles:0};});

  let mount=null,progress=0,paused=CAPTURE||REDUCED,hidden=document.hidden,inView=true,contextLost=false;
  let pointer={x:0,y:0},tilt={x:0,y:0},smoothPointer={x:0,y:0};
  let rafId=0,lastTime=performance.now(),lastRender=0,slowFrames=0,simT=0;

  function applyPose(){
    const mobile=mount?mount.clientWidth<600:innerWidth<700;
    const distance=mobile?1.34:1;
    camera.position.set(smoothPointer.x*.28,2.65+smoothPointer.y*.14+progress*.16,11.8*distance-progress*.4);
    camera.lookAt(0,2.05+progress*.12,0);
    installation.rotation.y=smoothPointer.x*.018+progress*.075;
    panels.main.group.position.y=panels.main.base[1]+progress*.22;
    panels.left.group.position.x=panels.left.base[0]-progress*.18;
    panels.right.group.position.x=panels.right.base[0]+progress*.18;
    rim.intensity=16+Math.sin(simT*.35)*1.2;
  }
  function draw(){
    if(contextLost||!mount)return;
    applyPose();renderer.render(scene,camera);
    window.__SCENE_STATS__={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,route:'club',progress:Number(progress.toFixed(3)),quality,pixelRatio:renderer.getPixelRatio(),inView,assetsReady};
  }
  function markReady(){
    if(!assetsReady||!mount||contextLost)return;
    draw();mount.classList.add('scene-ready');window.__SCENE_READY__=true;syncLoop();
  }
  function resize(){
    if(!mount||contextLost)return;
    const width=Math.max(1,mount.clientWidth),height=Math.max(1,mount.clientHeight);
    renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();draw();
  }
  function shouldAnimate(){return assetsReady&&!paused&&!hidden&&inView&&!contextLost&&!REDUCED&&!CAPTURE;}
  function tick(now){
    rafId=0;
    if(!shouldAnimate())return;
    const dt=Math.min((now-lastTime)/1000,.1);lastTime=now;
    const frameInterval=1000/(quality?45:30);
    if(now-lastRender>=frameInterval){
      simT+=dt;
      smoothPointer.x+=(pointer.x+tilt.x-smoothPointer.x)*.07;
      smoothPointer.y+=(pointer.y+tilt.y-smoothPointer.y)*.07;
      draw();lastRender=now;
      if(quality&&dt>.045)slowFrames++;else slowFrames=Math.max(0,slowFrames-1);
      if(slowFrames>45){quality=0;slowFrames=0;renderer.setPixelRatio(Math.min(devicePixelRatio,1.1));renderer.shadowMap.enabled=false;resize();}
    }
    rafId=requestAnimationFrame(tick);
  }
  function syncLoop(){
    if(shouldAnimate()&&!rafId){lastTime=performance.now();rafId=requestAnimationFrame(tick);}
    else if(!shouldAnimate()&&rafId){cancelAnimationFrame(rafId);rafId=0;}
  }
  const observer=new IntersectionObserver(entries=>{
    inView=entries[0]?.isIntersecting??true;
    if(window.__SCENE_STATS__)window.__SCENE_STATS__.inView=inView;
    if(inView)draw();syncLoop();
  },{rootMargin:'100px 0px',threshold:.01});
  function mountTo(next){
    if(mount){observer.unobserve(mount);mount.classList.remove('scene-ready','scene-fallback');}
    mount=next;
    if(!mount)return;
    mount.classList.remove('scene-fallback');
    mount.appendChild(renderer.domElement);observer.observe(mount);resize();assets.then(markReady);
  }

  document.addEventListener('visibilitychange',()=>{hidden=document.hidden;syncLoop();});
  addEventListener('resize',resize,{passive:true});
  addEventListener('pointermove',event=>{
    if(REDUCED||CAPTURE||event.pointerType==='touch')return;
    pointer.x=(event.clientX/innerWidth-.5)*2;pointer.y=-(event.clientY/innerHeight-.5)*2;
  },{passive:true});
  addEventListener('deviceorientation',event=>{
    if(REDUCED||CAPTURE||event.gamma===null||event.beta===null)return;
    tilt.x=clamp(event.gamma/35,-1,1)*.65;tilt.y=clamp((event.beta-45)/35,-1,1)*.4;
  },{passive:true});
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault();contextLost=true;mount?.classList.remove('scene-ready');mount?.classList.add('scene-fallback');window.__SCENE_READY__='fallback';syncLoop();
  });
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    contextLost=false;mount?.classList.remove('scene-fallback');resize();markReady();
  });
  window.__seek=()=>{paused=true;smoothPointer={x:0,y:0};draw();syncLoop();};
  window.__play=()=>{paused=false;syncLoop();};
  window.__SCENE_CAPTURE__=()=>{if(!assetsReady)return null;draw();return renderer.domElement.toDataURL('image/webp',.84);};

  return {
    mountTo,
    setRoute(){},
    setProgress(value){progress=clamp(Number(value)||0,0,1);if(inView&&!hidden)draw();},
    resize,
    draw,
    dispose(){cancelAnimationFrame(rafId);observer.disconnect();renderer.dispose();}
  };
}
