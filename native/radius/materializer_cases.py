"""One public shape per owned CARenderer process. No descriptor mutation."""
def cases():
    for i in range(14):
        yield [i,12,48,24,"clear",2,0,0]
    yield from [
        [0,0,48,24,"regular",1,0,1],
        [1,0,64,23.75,"regular",1.25,1,1],
        [2,0,24.375,51.25,"clear",.625,1,0],
        [3,0,48,24,"regular",2,0,1],
        [3,.001,48,24,"clear",2,1,0],
        [3,.125,48,24,"regular",1.6,1,1],
        [3,100,48,24,"regular",1,0,0],
        [4,100,48,24,"clear",1.25,0,1],
        [5,0,48,24,"regular",2,1,0],
        [8,100,48,24,"clear",1,0,1],
        [7,0,64,24,"clear",1,1,0],
        [12,0,48,24,"regular",1,0,0],
        [13,100,64,24,"regular",1.25,1,1],
        [3,12,.125,.25,"clear",1,0,0],
        [6,0,0,24,"clear",2,0,0],
    ]
