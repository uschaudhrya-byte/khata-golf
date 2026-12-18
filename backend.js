import {firebaseConfig} from './firebase-config.js';
import {collections,emptyState,changes,verifyExpected} from './cloud-sync.js';
export async function connectCloud({onData,onAccess,onStatus}){
 if(!firebaseConfig)throw new Error('Backend has not been configured.');
 const base='https://www.gstatic.com/firebasejs/11.10.0/';
 const [A,F,U]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-firestore.js'),import(base+'firebase-auth.js')]);
 const app=A.initializeApp(firebaseConfig),db=F.initializeFirestore(app,{localCache:F.memoryLocalCache()}),auth=U.getAuth(app);
 await U.setPersistence(auth,U.inMemoryPersistence);
 let state=emptyState(),loaded=new Set(),canEdit=false,user=null,permissionWatch=null,online=false,queue=Promise.resolve(),pending=0,failed=false,baseline=emptyState();
 const status=()=>onStatus({online,loaded:loaded.size===3,pending,failed});
 const publish=()=>{status();if(loaded.size===3&&!pending){baseline=structuredClone(state);onData(structuredClone(state));}};
 for(const col of collections)F.onSnapshot(F.collection(db,col),{includeMetadataChanges:true},snap=>{
   if(snap.metadata.fromCache){online=false;status();return;}
   try{state[col]=snap.docs.map(d=>{const x=JSON.parse(d.data().payload);if(x.id!==d.id)throw Error('Invalid record');return x;});loaded.add(col);online=true;publish();}
   catch(e){online=false;onStatus({online:false,loaded:false,pending,failed:true,error:e.message});}
 },e=>{online=false;onStatus({online:false,loaded:false,pending,failed:true,error:e.message});});
 U.onAuthStateChanged(auth,u=>{
  permissionWatch?.();user=u;canEdit=false;onAccess({user,canEdit});
  if(u?.emailVerified&&u.email)permissionWatch=F.onSnapshot(F.doc(db,'editors',u.email),{includeMetadataChanges:true},s=>{
   canEdit=!s.metadata.fromCache&&s.exists()&&s.data().enabled===true;onAccess({user,canEdit});
  },()=>{canEdit=false;onAccess({user,canEdit});});
 });
 async function refresh(){
  const snaps=await Promise.all(collections.map(c=>F.getDocsFromServer(F.collection(db,c))));
  snaps.forEach((s,i)=>{state[collections[i]]=s.docs.map(d=>JSON.parse(d.data().payload));loaded.add(collections[i]);});online=true;
 }
 return {
  get canEdit(){return canEdit&&online&&loaded.size===3&&!failed;},
  signIn:()=>U.signInWithPopup(auth,new U.GoogleAuthProvider()),
  signOut:()=>U.signOut(auth),
  save(next){
   if(!this.canEdit){onStatus({online,loaded:loaded.size===3,pending,failed:true,error:'Editing is unavailable. Sign in or reconnect.'});return Promise.reject(Error('Editing unavailable'));}
   const diff=changes(baseline,next);if(!diff.length)return Promise.resolve();
   if(diff.length>450)return Promise.reject(Error('Import too large. Split backup into smaller batches.'));
   baseline=structuredClone(next);pending++;status();
   const run=queue.then(async()=>{
    if(failed)throw Error('Previous edit failed; reload required.');
    await F.runTransaction(db,async tx=>{
     const refs=diff.map(c=>F.doc(db,c.col,c.id));
     const docs=await Promise.all(refs.map(ref=>tx.get(ref)));
     docs.forEach((d,i)=>verifyExpected(diff[i],d.exists()?d.data().payload:null));
     diff.forEach((c,i)=>c.payload===null?tx.delete(refs[i]):tx.set(refs[i],{payload:c.payload}));
    });
    for(const c of diff){state[c.col]=state[c.col].filter(x=>x.id!==c.id);if(c.payload!==null)state[c.col].push(JSON.parse(c.payload));}
   }).catch(async e=>{failed=true;try{await refresh();}catch{}onStatus({online,loaded:loaded.size===3,pending,failed,error:e.message});throw e;}).finally(()=>{pending--;publish();});
   queue=run.catch(()=>{});return run;
  }
 };
}
