"""Independent exact rational IEEE nearest-even evaluator, not host float math."""
from fractions import Fraction
from math import isqrt

FORMATS = {16: (5, 10), 32: (8, 23), 64: (11, 52)}


def unpack(word, width):
    eb, fb = FORMATS[width]
    sign = word >> (width - 1)
    exp = (word >> fb) & ((1 << eb) - 1)
    frac = word & ((1 << fb) - 1)
    if exp == (1 << eb) - 1:
        return ("nan" if frac else "inf", sign)
    bias = (1 << (eb - 1)) - 1
    n = (1 << fb) + frac if exp else frac
    e = (exp if exp else 1) - bias - fb
    return (Fraction((-1 if sign else 1) * n) * Fraction(2) ** e, sign)


def rne(n):
    q, r = divmod(n.numerator, n.denominator)
    return q + (2*r > n.denominator or 2*r == n.denominator and q % 2)


def pack(value, width, zero_sign=0):
    eb, fb = FORMATS[width]
    bias = (1 << (eb - 1)) - 1
    sign = (value < 0 or value == 0 and zero_sign) << (width-1)
    x = abs(value)
    if not x:
        return sign
    e = x.numerator.bit_length() - x.denominator.bit_length()
    if x < Fraction(2)**e:
        e -= 1
    if e > bias:
        return sign | (((1 << eb)-1) << fb)
    if e < 1-bias:
        return sign | rne(x / Fraction(2)**(1-bias-fb))
    m = rne(x / Fraction(2)**(e-fb))
    if m == 1 << (fb+1):
        m >>= 1
        e += 1
    if e > bias:
        return sign | (((1 << eb)-1) << fb)
    return sign | ((e+bias) << fb) | (m-(1 << fb))


def sqrt_word(a, width):
    x, sign = unpack(a,width)
    if not x:
        return sign << (width-1)
    assert x > 0
    # Search adjacent representable numbers; compare squared midpoint exactly.
    lo, hi = 0, ((1 << (width-1))-1)
    while hi-lo>1:
        m = (lo+hi)//2
        y,_ = unpack(m,width)
        if isinstance(y,str) or y*y>x:
            hi=m
        else:
            lo=m
    l,_=unpack(lo,width); h,_=unpack(hi,width)
    mid=(l+h)/2
    return hi if x>mid*mid or x==mid*mid and lo&1 else lo


def evaluate(op,a,b,c):
    width=64 if op in (1,2,6,8) else 32
    if op==7:
        return pack(Fraction(a),32)
    x,sx=unpack(a,width)
    if op in (2,8,9):
        assert not isinstance(x,str)
        return pack(x,32 if op==2 else 16,sx)
    if op==6:
        assert not isinstance(x,str)
        q=abs(x)
        n=(q+Fraction(1,2)).__floor__()
        return pack(Fraction(-n if sx else n),64,sx)
    if op==10:
        return sqrt_word(a,32)
    y,sy=unpack(b,width)
    assert not isinstance(x,str) and not isinstance(y,str)
    if op in (0,1):
        z,sz=unpack(c,width); assert not isinstance(z,str)
        p=x*y
        return pack(p+z,width,(sx^sy)&sz if not p and not z else 0)
    if op==3:
        return pack(x+y,width,sx&sy if not x and not y else 0)
    if op==4:
        return pack(x*y,width,sx^sy)
    if op==5:
        assert y
        return pack(x/y,width,sx^sy)
    raise ValueError(op)
