import struct
M64 = (1 << 64) - 1
def f32(x): return struct.unpack('<f', struct.pack('<f', x))[0]
def inputs(mode, seed, n=32):
    s = seed
    def nxt():
        nonlocal s
        s = (s * 6364136223846793005 + 1442695040888963407) & M64
        return f32(float((s >> 33) & 0xFFFFFFFF)) / 2147483648.0
    tex = b''.join(struct.pack('<e', nxt()) for _ in range(n * n * 4))
    u = [f32(f32(nxt() * 2.0) - 1.0) for _ in range(32)]
    u[0] = f32(0.5 + f32(f32(0.4) * nxt())); u[1] = f32(0.5 + f32(f32(0.4) * nxt()))
    u[2] = float(mode); u[3] = f32(f32(0.1) + f32(f32(0.5) * nxt()))
    h = struct.pack('<e', f32(f32(0.25) + f32(f32(0.75) * nxt())))
    return tex, struct.pack('<32f', *u), h
