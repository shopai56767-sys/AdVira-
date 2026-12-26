// Fixed-time rendering via WebCodecs. Each frame has a precise timestamp,
// so slow phones take longer to export instead of dropping frames.
async function exportCodecs(width,height,fps,withAudio){
 if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined'||!globalThis.Mp4Muxer)return null
 let video=null,vMux
 for(const [codec,key] of [['avc1.640034','avc'],['avc1.640033','avc'],['vp09.00.51.08','vp9'],['vp09.00.50.08','vp9']]){
  const config={codec,width,height,bitrate:width*height>=8000000?24000000:10000000,framerate:fps,latencyMode:'realtime',...(key==='avc'?{avc:{format:'avc'}}:{})}
  try{const check=await VideoEncoder.isConfigSupported(config);if(check.supported){video=check.config;vMux=key;break}}catch{}
 }
 if(!video)return null
 let audio=null,aMux
 if(withAudio){
  if(typeof AudioEncoder==='undefined'||typeof AudioData==='undefined')return null
  for(const [codec,key] of [['mp4a.40.2','aac'],['opus','opus']]){
   const config={codec,sampleRate:48000,numberOfChannels:2,bitrate:160000}
   try{const check=await AudioEncoder.isConfigSupported(config);if(check.supported){audio=check.config;aMux=key;break}}catch{}
  }
  if(!audio)return null
 }
 return {video,vMux,audio,aMux}
}
async function fixedFrameExport(canvas,duration,fps,spec,volume,drawFrame,progress,aborted,codecs){
 const target=new Mp4Muxer.ArrayBufferTarget()
 const mux=new Mp4Muxer.Muxer({target,video:{codec:codecs.vMux,width:canvas.width,height:canvas.height,frameRate:fps},...(codecs.audio?{audio:{codec:codecs.aMux,sampleRate:48000,numberOfChannels:2}}:{}),fastStart:false,firstTimestampBehavior:'offset'})
 let error,ve,ae,encoded=0
 const pause=()=>new Promise(resolve=>setTimeout(resolve,1))
 function check(){if(error)throw error;if(aborted())throw Error('Запись отменена')}
 try{
  ve=new VideoEncoder({output:(chunk,meta)=>{try{mux.addVideoChunk(chunk,meta);encoded++}catch(e){error=e}},error:e=>{error=e}})
  ve.configure(codecs.video)
  if(spec&&codecs.audio){
   ae=new AudioEncoder({output:(chunk,meta)=>{try{mux.addAudioChunk(chunk,meta)}catch(e){error=e}},error:e=>{error=e}})
   ae.configure(codecs.audio)
   const [L,R]=compose(spec,48000)
   for(let i=0;i<L.length;i+=960){
    check();const len=Math.min(960,L.length-i),pcm=new Float32Array(2*len)
    for(let j=0;j<len;j++){pcm[j]=L[i+j]*volume;pcm[j+len]=R[i+j]*volume}
    const audio=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:len,numberOfChannels:2,timestamp:Math.round(i/48000*1e6),data:pcm})
    try{ae.encode(audio)}finally{audio.close()}
    while(ae.encodeQueueSize>8){check();await pause()}
   }
   await ae.flush();check();ae.close();ae=null
  }
  const total=Math.round(duration*fps)
  for(let i=0;i<total;i++){
   check();drawFrame(i/fps)
   const timestamp=Math.round(i*1e6/fps),end=Math.round((i+1)*1e6/fps)
   const frame=new VideoFrame(canvas,{timestamp,duration:end-timestamp})
   try{ve.encode(frame,{keyFrame:i%fps===0})}finally{frame.close()}
   while(ve.encodeQueueSize>3){check();await pause()}
   if(i%3===0){progress(i+1,total);await pause()}
  }
  await ve.flush();check()
  if(encoded!==total)throw Error('Не все кадры закодированы')
  ve.close();ve=null;mux.finalize()
  return new File([target.buffer],'AdVira-AI-'+Date.now()+'.mp4',{type:'video/mp4'})
 }finally{if(ve&&ve.state!=='closed')ve.close();if(ae&&ae.state!=='closed')ae.close()}
}
