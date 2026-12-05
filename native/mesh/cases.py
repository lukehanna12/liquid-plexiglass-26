"""Previous public producer controls plus transformed/overlapping held-outs."""
import importlib.util,pathlib
p=pathlib.Path(__file__).resolve().parents[1]/'prefix/cases.py'
s=importlib.util.spec_from_file_location('prefix_cases',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
def cases():
    for i,a in enumerate(m.cases()):yield ('prior',list(a)+[1,1,0,0,0,0,1])
    for a in [
        [3,4.75,37.125,23.625,'clear',2,0,0,1.25,.75,0,.125,-.375,0,1],
        [4,7.25,63.5,31.125,'regular',2,0,0,.75,1.5,17,.375,-.625,0,1],
        [3,7.25,63.5,31.125,'regular',2,0,0,.75,1.5,17,.375,-.625,0,2],
        [3,4.75,37.125,23.625,'clear',2,0,0,1.25,.75,0,.125,-.375,1,1],
        [4,7.25,63.5,31.125,'regular',2,0,0,.75,1.5,-19,.375,-.625,1,2],
        [1,0,22.25,22.25,'clear',2,0,1,1.125,.875,33,1.25,.875,1,1],
        [0,0,1.125,1.375,'regular',2,0,0,1.125,1.375,0,-.25,.125,0,2],
        [3,25,83.125,74.375,'clear',1.25,1,1,1.125,.875,3,.125,.375,1,1],
        [3,10,45.25,21.75,'regular',2,0,0,-1,1,0,.5,-.5,0,1],
        [3,3,25.25,29.75,'clear',2,0,0,1,1,0,0,0,1,2],
    ]:yield ('heldout',a)
