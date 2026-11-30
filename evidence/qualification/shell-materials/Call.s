.text
.globl _shell_variant_call
.p2align 2
_shell_variant_call:
 stp x20,x30,[sp,#-16]!
 mov x9,x0
 mov x20,x1
 mov x0,x2
 mov x8,x3
 blr x9
 ldp x20,x30,[sp],#16
 ret
