/* Two ways to be connected, one interface.
   LiveNet: the real video room (LiveKit).  MockNet: seven tabs or frames on this computer, for rehearsing the logic.
   on(event,fn): people [{sid,me,owner,name,pid,mic,cam,video,audio}] · msg (data,person) · waiting [{id,name}] · talk (sid) · state (name,info) */
class Net{
  constructor(){this.h={};}
  on(e,f){this.h[e]=f;return this;}
  emit(e,...a){if(this.h[e])this.h[e](...a);}
}

class LiveNet extends Net{
  static lib(){
    return window.LivekitClient?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');
      s.src='https://cdn.jsdelivr.net/npm/livekit-client@2.26.3/dist/livekit-client.umd.min.js';s.onload=ok;s.onerror=()=>no(new Error('lib'));document.head.appendChild(s);});
  }
  /* door(body) asks our own server: it lets a waiting person in or removes someone */
  async join({url,token,name,door}){
    await LiveNet.lib();const L=this.L=window.LivekitClient,E=L.RoomEvent;this.door=door;this.inside=false;this.big=false;
    try{this.local=await L.createLocalTracks({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:{facingMode:'user',resolution:L.VideoPresets.h360.resolution}});}
    catch(e){this.emit('state','nocam');return;}
    const v=this.local.find(t=>t.kind==='video');if(v)this.emit('state','camera',v.mediaStreamTrack);
    const r=this.r=new L.Room({adaptiveStream:false,dynacast:true});
    const all=()=>this.tell();
    [E.ParticipantConnected,E.ParticipantDisconnected,E.TrackSubscribed,E.TrackUnsubscribed,E.TrackMuted,E.TrackUnmuted,E.LocalTrackPublished,E.LocalTrackUnpublished].forEach(e=>r.on(e,all));
    r.on(E.TrackPublished,p=>{if(this.inside)this.want(p);});
    r.on(E.ParticipantPermissionsChanged,(_,p)=>{if(p===r.localParticipant)this.open();else this.tell();});
    r.on(E.ActiveSpeakersChanged,s=>this.emit('talk',s[0]&&s[0].identity));
    r.on(E.DataReceived,(b,p)=>{if(!this.inside||!p||!this.admitted(p))return;let d;try{d=JSON.parse(new TextDecoder().decode(b));}catch(e){return;}
      if(d.k==='hush'){if(this.isHost(p))this.mic(false);return;}
      this.emit('msg',d,this.person(p));});
    r.on(E.Reconnecting,()=>this.emit('state','lost'));r.on(E.Reconnected,()=>{this.emit('state','back');this.tell();});
    r.on(E.Disconnected,why=>{if(this.closing)return;this.inside=false;this.free();const D=L.DisconnectReason;
      this.emit('state',why===D.PARTICIPANT_REMOVED||why===D.ROOM_DELETED?'refused':'error');});
    await r.connect(url,token);
    if(r.localParticipant.permissions&&r.localParticipant.permissions.canPublish)await this.open();else this.emit('state','lobby');
  }
  async open(){ // the host has let us in
    const me=this.r.localParticipant;if(this.inside||!me.permissions||!me.permissions.canPublish)return;this.inside=true;
    this.emit('state','in');
    for(const p of this.r.remoteParticipants.values())for(const t of p.trackPublications.values())this.want(t);
    for(const t of this.local)try{await me.publishTrack(t);}catch(e){this.emit('state','nocam');}
    this.tell();
  }
  want(pub){try{pub.setSubscribed(true);if(pub.kind==='video')pub.setVideoQuality(this.big?this.L.VideoQuality.MEDIUM:this.L.VideoQuality.LOW);}catch(e){}}
  isHost(p){return p.identity.startsWith('host-');}
  admitted(p){return this.isHost(p)||!!(p.permissions&&p.permissions.canPublish);}
  person(p){
    const me=p===this.r.localParticipant,S=this.L.Track.Source,live=s=>{const t=p.getTrackPublication(s);return t&&t.track&&!t.isMuted?t.track.mediaStreamTrack:null;};
    const m=p.getTrackPublication(S.Microphone),v=live(S.Camera);
    return {sid:p.identity,me,owner:this.isHost(p),name:p.name||'',pid:p.identity.replace(/^(host|guest)-/,''),mic:!!m&&!m.isMuted,cam:!!v,video:v,audio:me?null:live(S.Microphone)};
  }
  tell(){if(!this.inside)return;const o=[...this.r.remoteParticipants.values()];
    this.emit('people',[this.r.localParticipant,...o.filter(p=>this.admitted(p))].map(p=>this.person(p)));
    if(this.isHost(this.r.localParticipant))this.emit('waiting',o.filter(p=>!this.admitted(p)).map(p=>({id:p.identity,name:p.name||'?',pid:p.identity.replace(/^guest-/,'')})));}
  /* always by name, so a person who is still at the door receives nothing */
  send(d,sid){if(!this.inside)return;const to=sid?[sid]:[...this.r.remoteParticipants.values()].filter(p=>this.admitted(p)).map(p=>p.identity);
    if(to.length)this.r.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(d)),{reliable:true,destinationIdentities:to}).catch(()=>{});}
  mic(on){this.r.localParticipant.setMicrophoneEnabled(on).then(()=>this.tell(),()=>this.emit('state','nocam'));}
  cam(on){this.r.localParticipant.setCameraEnabled(on).then(()=>this.tell(),()=>this.emit('state','nocam'));}
  quality(big){this.big=big;if(this.inside)for(const p of this.r.remoteParticipants.values())for(const t of p.trackPublications.values())if(t.kind==='video')this.want(t);}
  admit(id,ok){return this.door({action:ok?'admit':'remove',identity:id});}
  mute(sid){this.send({k:'hush'},sid);}
  remove(sid){return this.door({action:'remove',identity:sid});}
  free(){(this.local||[]).forEach(t=>t.stop());}
  async close(){this.closing=true;this.inside=false;this.free();if(this.r)try{await this.r.disconnect();}catch(e){}}
}

class MockNet extends Net{
  async join({token,name,pid}){
    this.me={sid:'s'+Math.random().toString(36).slice(2),owner:!!token,name,pid,mic:true,cam:true,inside:!!token};
    this.all=new Map();this.bc=new BroadcastChannel('stardust-rehearsal');this.pics=new Map();
    this.bc.onmessage=({data:d})=>{
      if(d.to&&d.to!==this.me.sid)return;
      if(d.k==='here'){const n=!this.all.has(d.p.sid);this.all.set(d.p.sid,{...d.p,at:Date.now()});if(n)this.here();this.tell();}
      if(d.k==='bye'){this.all.delete(d.sid);this.tell();}
      if(d.k==='msg'&&this.me.inside){const p=this.all.get(d.from);if(p&&p.inside)this.emit('msg',d.data,p);}
      if(d.k==='admit'){if(d.ok){this.me.inside=true;this.here();this.emit('state','in');this.tell();}else{this.stop();this.emit('state','refused');}}
      if(d.k==='mute'){this.me.mic=false;this.here();this.tell();}
      if(d.k==='out'){this.stop();this.emit('state','refused');}
    };
    this.emit('state','camera',this.pic(this.me));
    this.t=setInterval(()=>{this.here();for(const[k,p]of this.all)if(Date.now()-p.at>5000){this.all.delete(k);this.tell();}},1000);
    this.here();this.emit('state',this.me.inside?'in':'lobby');this.tell();
  }
  here(){this.bc.postMessage({k:'here',p:this.me});}
  pic(p){ // a drawn face instead of a camera
    if(!this.pics.has(p.sid)){const c=document.createElement('canvas');c.width=240;c.height=320;const x=c.getContext('2d');let h=0;for(const ch of p.name)h=(h*31+ch.charCodeAt(0))%360;
      const d=()=>{x.fillStyle=`hsl(${h} 45% 34%)`;x.fillRect(0,0,240,320);x.fillStyle=`hsl(${h} 50% 72%)`;x.beginPath();x.arc(120,135,58,0,7);x.fill();x.beginPath();x.ellipse(120,320,100,105,0,0,7);x.fill();};
      d();setInterval(d,1000);this.pics.set(p.sid,c.captureStream(2).getVideoTracks()[0]);}
    return this.pics.get(p.sid);
  }
  people(){return [this.me,...this.all.values()].filter(p=>p.inside).map(p=>({...p,me:p===this.me,video:p.cam?this.pic(p):null,audio:null}));}
  tell(){if(!this.me.inside)return;this.emit('people',this.people());if(this.me.owner)this.emit('waiting',[...this.all.values()].filter(p=>!p.inside).map(p=>({id:p.sid,name:p.name,pid:p.pid})));}
  send(data,sid){this.bc.postMessage({k:'msg',from:this.me.sid,to:sid,data});}
  mic(on){this.me.mic=on;this.here();this.tell();}
  cam(on){this.me.cam=on;this.here();this.tell();}
  quality(){}
  async admit(id,ok){this.bc.postMessage({k:'admit',to:id,ok});}
  mute(sid){this.bc.postMessage({k:'mute',to:sid});}
  remove(sid){this.bc.postMessage({k:'out',to:sid});}
  stop(){clearInterval(this.t);if(this.bc){this.bc.postMessage({k:'bye',sid:this.me.sid});this.bc.close();}}
  async close(){this.stop();}
}
