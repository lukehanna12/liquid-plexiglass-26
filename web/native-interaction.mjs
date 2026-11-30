// Native measured stable button appearance, separated from authored optical interaction.
const validScheme=s=>s==="dark"||s==="light";
function matrix(scheme,a){
 const sign=scheme==="dark"?1:-1;
 return Object.freeze([1,0,0,0,sign,0,1,0,0,sign,0,0,1,0,sign,0,0,0,Math.fround(a),0]);
}
export function nativeButtonAppearance(scheme,pressed){
 if(!validScheme(scheme)||typeof pressed!=="boolean")throw RangeError("Invalid button appearance");
 const text=matrix(scheme,pressed?(scheme==="dark"?.95:1):(scheme==="dark"?.28:.3));
 return Object.freeze({textMatrix:text,overlay:pressed?Object.freeze({rgba:Object.freeze([1,1,1,1]),opacity:1,matrix:matrix(scheme,.08),backdropAware:true,clamp:true}):null,backdropScalarsUnchanged:true});
}
// Host supplies hit testing. Measured mouse down, drag out/in, and release
// behavior. Cancel is an explicit host policy, not a recovered native event.
export function nativeButtonState(state={tracking:false,pressed:false},event,inside){
 if(typeof state.tracking!=="boolean"||typeof state.pressed!=="boolean"||state.pressed&&!state.tracking||typeof inside!=="boolean"||!["down","move","up","cancel"].includes(event))throw RangeError("Invalid button event");
 let tracking=state.tracking,pressed=state.pressed,activate=false;
 if(event==="down"){tracking=inside;pressed=inside;}
 else if(event==="move"){pressed=tracking&&inside;}
 else {activate=event==="up"&&tracking&&inside;tracking=false;pressed=false;}
 return Object.freeze({tracking,pressed,activate});
}
