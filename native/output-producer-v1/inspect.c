#include <dlfcn.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <mach/mach.h>
#include <mach/mach_vm.h>
#include <math.h>
int main(void) {
 void *p=dlsym(RTLD_DEFAULT,"powf");
 Dl_info info={0};
 if(!p || !dladdr(p,&info))return 2;
 mach_vm_address_t a=(mach_vm_address_t)p, base=a; mach_vm_size_t size=0;
 vm_region_basic_info_data_64_t ri; mach_msg_type_number_t n=VM_REGION_BASIC_INFO_COUNT_64; mach_port_t object=MACH_PORT_NULL;
 if(mach_vm_region(mach_task_self(),&base,&size,VM_REGION_BASIC_INFO_64,(vm_region_info_t)&ri,&n,&object)!=KERN_SUCCESS || !(ri.protection&VM_PROT_READ) || a<base || a+512>base+size)return 3;
 printf("%s %s\n",info.dli_fname,info.dli_sname);
 const uint32_t *w=p;
 for(int i=0;i<128;i++)printf(".long 0x%08x\n",w[i]);
 return 0;
}
