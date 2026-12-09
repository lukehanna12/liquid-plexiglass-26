#include <dlfcn.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <mach/mach.h>
#include <mach/mach_vm.h>
#include <inttypes.h>
#include <string.h>
static void check(uintptr_t a, size_t n) {
 mach_vm_address_t base=a; mach_vm_size_t size=0; vm_region_basic_info_data_64_t ri;
 mach_msg_type_number_t count=VM_REGION_BASIC_INFO_COUNT_64; mach_port_t object=MACH_PORT_NULL;
 Dl_info info={0}; 
 if(mach_vm_region(mach_task_self(),&base,&size,VM_REGION_BASIC_INFO_64,(vm_region_info_t)&ri,&count,&object)!=KERN_SUCCESS || !(ri.protection&VM_PROT_READ) || a<base || n>base+size-a || !dladdr((void*)a,&info) || !strstr(info.dli_fname,"libsystem_m.dylib")) exit(3);
}
static uintptr_t page(uintptr_t pc,uint32_t ins) {
 if((ins&0x9f000000)!=0x90000000)exit(4);
 int64_t imm=((ins>>29)&3)|(((ins>>5)&0x7ffff)<<2);
 if(imm&(1<<20))imm-=1<<21;
 return (pc&~(uintptr_t)4095)+imm*4096;
}
static void dump(const char*name,uintptr_t a,size_t n) {
 check(a,n*8);
 printf("%s",name);
 for(size_t i=0;i<n;i++){uint64_t u;memcpy(&u,(void*)(a+8*i),8);printf(" %016" PRIx64,u);}
 puts("");
}
int main(void) {
 uintptr_t a=(uintptr_t)dlsym(RTLD_DEFAULT,"powf");
 check(a,0x280);
 uint32_t *w=(void*)a;
 if(w[0x68/4]!=0xb0000161 && (w[0x68/4]&0x9f00001f)!=0x90000001) return 4;
 if((w[0x6c/4]&0xffc003ff)!=0x91000021 || (w[0xd8/4]&0xffc003ff)!=0x91000000)return 5;
 uintptr_t log=page(a+0x68,w[0x68/4])+((w[0x6c/4]>>10)&0xfff);
 uintptr_t exp=page(a+0xd4,w[0xd4/4])+((w[0xd8/4]>>10)&0xfff);
 printf("guard %08x %08x\n",w[0x25c/4],w[0x260/4]);
 dump("clamp",a+0x270,2);
 dump("logPolynomial",log-32,4);
 dump("logTable",log,256);
 dump("expPolynomial",exp-16,2);
 dump("expTable",exp,128);
 return 0;
}
