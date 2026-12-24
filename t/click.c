// click X Y (desktop units): move the pointer there and press the left button, through KWin's test input
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <wayland-client.h>
#include "fake-input.h"
static struct org_kde_kwin_fake_input *f;
static void g(void*d,struct wl_registry*r,uint32_t n,const char*i,uint32_t v){if(!strcmp(i,"org_kde_kwin_fake_input"))f=wl_registry_bind(r,n,&org_kde_kwin_fake_input_interface,v<4?v:4);}
static void gr(void*d,struct wl_registry*r,uint32_t n){}
static const struct wl_registry_listener L={g,gr};
int main(int c,char**a){struct wl_display*d=wl_display_connect(0);if(!d)return puts("click: no display"),1;struct wl_registry*r=wl_display_get_registry(d);wl_registry_add_listener(r,&L,0);wl_display_roundtrip(d);if(!f)return puts("click: no fake input"),1;
org_kde_kwin_fake_input_authenticate(f,"test","test");
if(strstr(a[0],"key")){for(int i=1;i<c;i++){org_kde_kwin_fake_input_keyboard_key(f,atoi(a[i]),1);wl_display_roundtrip(d);usleep(30000);}for(int i=c-1;i>0;i--){org_kde_kwin_fake_input_keyboard_key(f,atoi(a[i]),0);wl_display_roundtrip(d);usleep(30000);}return 0;}
double x=atof(a[1]),y=atof(a[2]);
org_kde_kwin_fake_input_pointer_motion_absolute(f,wl_fixed_from_double(x-3),wl_fixed_from_double(y));wl_display_roundtrip(d);usleep(100000);
org_kde_kwin_fake_input_pointer_motion_absolute(f,wl_fixed_from_double(x),wl_fixed_from_double(y));wl_display_roundtrip(d);usleep(150000);
org_kde_kwin_fake_input_button(f,0x110,1);wl_display_roundtrip(d);usleep(60000);org_kde_kwin_fake_input_button(f,0x110,0);wl_display_roundtrip(d);usleep(100000);return 0;}
