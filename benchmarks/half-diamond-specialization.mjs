const original="export function halfDiamond(sample){\n const sums=GROUPS.map(g=>g.map(([a,b])=>half(sample(a,b))).reduce((x,y)=>half(x+y)));\n let v=half(sums[3]*WEIGHTS[3]);\n for(const i of [1,2,0])v=half(v+sums[i]*WEIGHTS[i]);\n return v;\n}\n";
const sparse="export function halfDiamond(sample){\n // Fixed tap order and binary16 operation boundaries are unchanged.\n // Avoid allocating temporary arrays for each sampled channel.\n const outer=half(half(half(half(sample(0,-2))+half(sample(-2,0)))+half(sample(2,0)))+half(sample(0,2)));\n const diagonal=half(half(half(half(sample(-1,-1))+half(sample(1,-1)))+half(sample(-1,1)))+half(sample(1,1)));\n const inner=half(half(half(half(sample(0,-1))+half(sample(-1,0)))+half(sample(1,0)))+half(sample(0,1)));\n let v=half(half(sample(0,0))*WEIGHTS[3]);\n v=half(v+diagonal*WEIGHTS[1]);\n v=half(v+inner*WEIGHTS[2]);\n return half(v+outer*WEIGHTS[0]);\n}\n";
export function specializeHalfDiamond(source){
 if(source.split(original).length!==2)throw Error("Pinned diamond source mismatch");
 return source.replace(original,sparse);
}
