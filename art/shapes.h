#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <pthread.h>
typedef struct{float x,y,z;}V;
#define I static inline
I V v(float x,float y,float z){V a={x,y,z};return a;}
I V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} I V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
I V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);} I V had(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);} I float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
I float mn(float a,float b){return a<b?a:b;} I float mx(float a,float b){return a>b?a:b;} I float cl(float a){return a<0?0:a>1?1:a;} I float ss(float a,float b,float x){x=cl((x-a)/(b-a));return x*x*(3-2*x);}
I V norm(V a){return mul(a,1/sqrtf(dot(a,a)+1e-12f));} I V mixv(V a,V b,float t){return add(mul(a,1-t),mul(b,t));}
enum{BOX,CYL,ELL};
/* Materials. The numbers are used by build.py as well. */
enum{ARM,ARM2,ACC,STL,DRK,GLS,GLO,LMP,CONT,CONC,RUST,TYRE,BARR,BLD,ROAD,GREEN,WATER,DECK,LEAF,SIGN};
/* Parts of a mech, so that the game can show damage. */
enum{NOPART,HEAD,TORSO,LEFT,RIGHT,LEGS};
typedef struct{V c,h;float R[9];float r,taper,br;int type,mat,obj,team,flag,prio,hue,part,side;}P;
#define MAXP 6000
static P ps[MAXP];static int np=0,nobj=0,team=0,hue=0,prio=0,part=0,side=0;static V O;static float OS=1,OR=0;
static P*prim(int type,V c,V h,float pitch,float yaw,float roll,float taper,float r,int mat,int flag){
 P*p=&ps[np++];if(np>=MAXP)exit(3);p->type=type;p->mat=mat;p->obj=nobj;p->team=team;p->flag=flag;p->hue=hue;p->prio=prio;p->part=part;p->side=side;p->r=r*OS;p->taper=taper;p->h=mul(h,OS);
 float co=cosf(OR),so=sinf(OR);V w=mul(c,OS);p->c=add(O,v(co*w.x-so*w.y,so*w.x+co*w.y,w.z));
 float cy=cosf(yaw),sy=sinf(yaw),cx=cosf(pitch),sx=sinf(pitch),cz=cosf(roll),sz=sinf(roll);
 float A[9]={cy,-sy,0,sy,cy,0,0,0,1},B[9]={1,0,0,0,cx,-sx,0,sx,cx},C[9]={cz,0,sz,0,1,0,-sz,0,cz},D[9]={co,-so,0,so,co,0,0,0,1},T[9],U[9],W[9];
 #define MM(X,Y,Z) for(int i=0;i<3;i++)for(int j=0;j<3;j++)Z[i*3+j]=X[i*3]*Y[j]+X[i*3+1]*Y[3+j]+X[i*3+2]*Y[6+j];
 MM(B,C,T) MM(A,T,U) MM(D,U,W) for(int i=0;i<3;i++)for(int j=0;j<3;j++)p->R[j*3+i]=W[i*3+j];
 float b=mx(1,taper);V q=p->h;p->br=sqrtf(q.x*q.x*b*b+q.y*q.y*b*b+q.z*q.z)+.01f;return p;}
#define box(x,y,z,hx,hy,hz,pi,ro,ta,r,m,f) prim(BOX,v(x,y,z),v(hx,hy,hz),pi,0,ro,ta,r,m,f)
#define cylz(x,y,z,r,h,m,f) prim(CYL,v(x,y,z),v(r,r,h),0,0,0,1,.008,m,f)
#define cyly(x,y,z,r,h,m,f) prim(CYL,v(x,y,z),v(r,r,h),-(float)M_PI/2,0,0,1,.008,m,f)
#define cylx(x,y,z,r,h,m,f) prim(CYL,v(x,y,z),v(r,r,h),0,0,(float)M_PI/2,1,.008,m,f)
static void rod(V a,V b,float r,int m){V d=sub(b,a);float L=sqrtf(dot(d,d));V n=mul(d,1/L);float pitch=-acosf(n.z),yaw=atan2f(-n.x,n.y);prim(CYL,mul(add(a,b),.5),v(r,r,L/2),pitch,yaw,0,1,.002,m,0);}
I V rot(const P*p,V d){return v(p->R[0]*d.x+p->R[1]*d.y+p->R[2]*d.z,p->R[3]*d.x+p->R[4]*d.y+p->R[5]*d.z,p->R[6]*d.x+p->R[7]*d.y+p->R[8]*d.z);}
static float hash(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u;h=(h^(h>>13))*1274126177u;return ((h^(h>>16))&0xffffff)/16777215.f;}
static float noise(V p){int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z);float fx=p.x-x,fy=p.y-y,fz=p.z-z;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);float s=0;
 for(int i=0;i<8;i++){int a=i&1,b=i>>1&1,c=i>>2;s+=hash(x+a,y+b,z+c)*(a?fx:1-fx)*(b?fy:1-fy)*(c?fz:1-fz);}return s;}
static float fbm(V p){return .55f*noise(p)+.3f*noise(mul(p,2.1f))+.15f*noise(mul(p,4.3f));}
static float sdf(const P*p,V q){V l=rot(p,sub(q,p->c));V h=p->h;
 if(p->type==BOX){float k=1;if(p->taper!=1){float t=cl((l.z+h.z)/(2*h.z));k=1+(p->taper-1)*t;l.x/=k;l.y/=k;}float m=mn(1,k)*(p->taper!=1?.85f:1);
  float x=fabsf(l.x)-h.x+p->r,y=fabsf(l.y)-h.y+p->r,z=fabsf(l.z)-h.z+p->r;
  return m*(mn(mx(x,mx(y,z)),0)+sqrtf(mx(x,0)*mx(x,0)+mx(y,0)*mx(y,0)+mx(z,0)*mx(z,0))-p->r);}
 if(p->type==CYL){float d=sqrtf(l.x*l.x+l.y*l.y)-h.x+p->r,e=fabsf(l.z)-h.z+p->r;return mn(mx(d,e),0)+sqrtf(mx(d,0)*mx(d,0)+mx(e,0)*mx(e,0))-p->r;}
 V s=v(l.x/h.x,l.y/h.y,l.z/h.z);float k0=sqrtf(dot(s,s));V s2=v(s.x/h.x,s.y/h.y,s.z/h.z);float d=k0*(k0-1)/(sqrtf(dot(s2,s2))+1e-6f);if(p->flag==9&&d<.12f)d-=.045f*(noise(mul(q,17))-.35f)+.02f*(noise(mul(q,37))-.5f);return d*.65f;}
