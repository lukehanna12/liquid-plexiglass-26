// Internal serial mounted-control resource lifetime. No rendered sample cache.
export const controlExecution=Symbol("mounted control execution");
export function createControlExecution(){
 const slots=new Map();let busy=false,closed=false;
 const clear=()=>{for(const slot of slots.values())slot.value.dispose();slots.clear();};
 return Object.freeze({
  async frame(render){
   if(closed||busy)throw Error("Control execution unavailable");
   busy=true;
   try{return await render();}
   catch(error){clear();throw error;}
   finally{busy=false;if(closed)clear();}
  },
  async get(kind,key,create){
   if(!busy)throw Error("Control execution requires an active frame");
   const old=slots.get(kind);
   if(old&&old.key===key)return old.value;
   if(old){slots.delete(kind);old.value.dispose();}
   const value=await create();slots.set(kind,{key,value});return value;
  },
  dispose(){closed=true;if(!busy)clear();}
 });
}
