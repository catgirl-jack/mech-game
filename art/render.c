/*
 * Draws the game's models as layers of pixels: colour, surface direction, depth and so on. The game lights them live.
 * Shapes are signed distance fields, so every curve is exact at any size.
 *
 *   render map   <plan.txt> <turn 0-3> <out>          one field, from one of four sides
 *   render tops  <plan.txt> <out>                     how high everything is, for shadows
 *   render lamps <plan.txt>                           prints the lights
 *   render mech  <S|M|L|XL> <team 1|2> <direction 0-7> <frame> <out>
 */
#include "shapes.h"
#include "mechs.h"
#include "town.h"
enum{KEY=4,AO,EM,MET,NX,NY,NZ,OBJ,PID,DEPTH,EDGE,PART,CH};
static int W_,H_,SS=3;static float SC=101.8234f,CX,CY;static V r_,f_,u_,L_;static float*G;static int TURN=0;
static V spin(V a){for(int i=0;i<TURN;i++)a=v(-a.y,a.x,a.z);return a;}
static V unspin(V a){for(int i=0;i<TURN;i++)a=v(a.y,-a.x,a.z);return a;}
static V albedo(const P*p,int mat,V l,V nl,V n,V q,float*em,float*met){
 if(p->team){V d=sub(q,O);q=v(cosf(OR)*d.x+sinf(OR)*d.y,cosf(OR)*d.y-sinf(OR)*d.x,d.z);} // wear and scratches turn with the mech
 static const V T[3][3]={{{.5,.5,.5},{.4,.4,.4},{.7,.3,.1}},{{.80,.76,.66},{.24,.33,.40},{.93,.33,.07}},{{.20,.21,.27},{.42,.10,.13},{.90,.13,.20}}};
 V c;*met=0;*em=0;int tm=p?p->team:0,h=p?p->hue:0;float n1=fbm(mul(q,9)),n2=fbm(mul(q,3.1f));
 switch(mat){case ARM:c=T[tm][0];break;case ARM2:c=T[tm][1];break;case ACC:c=T[tm][2];break;case STL:c=v(.36,.39,.45);*met=1;break;case DRK:c=v(.13,.14,.18);*met=.5;break;
 case GLS:c=tm==2?v(.9,.25,.12):v(.12,.55,.62);*em=tm==2?.7:.35;*met=.9;break;case GLO:c=v(1,.45,.10);*em=1;break;case LMP:c=v(1,.92,.7);*em=1.3;break;
 case CONT:{static const V C[4]={{.13,.36,.38},{.52,.17,.10},{.66,.44,.12},{.27,.31,.38}};c=C[h];break;}case CONC:c=v(.42,.41,.43);break;case RUST:c=v(.38,.17,.09);break;case TYRE:c=v(.09,.09,.11);break;
 case BLD:{static const V C[4]={{.47,.27,.21},{.60,.55,.46},{.40,.45,.47},{.16,.17,.20}};c=C[h];break;}case BARR:c=h==0?v(.62,.16,.10):h==1?v(.14,.32,.42):v(.66,.46,.12);break;case ROAD:case GREEN:case WATER:case DECK:return ground(mat,n,q);case LEAF:{float k=fbm(mul(q,14));return k>.56f?v(.30,.44,.16):k>.44f?v(.19,.33,.14):v(.10,.21,.12);}case SIGN:{static const V S[3]={{.10,.85,.80},{1,.20,.45},{1,.62,.18}};*em=1;return S[h];}default:c=v(.3,.3,.3);}
 if(!p)return c;V hh=p->h;float ax=fabsf(nl.x),ay=fabsf(nl.y),az=fabsf(nl.z);int face=az>=ax&&az>=ay?2:(ax>ay?0:1);float U,Q,hu,hv;if(face==2){U=l.x;Q=l.y;hu=hh.x;hv=hh.y;}else if(face==0){U=l.y;Q=l.z;hu=hh.y;hv=hh.z;}else{U=l.x;Q=l.z;hu=hh.x;hv=hh.z;}
 float lw=.0085f;V dk=mul(c,.38f);
 if(p->flag==1){if(fabsf(Q-hv*.30f)<lw&&hv>.09f)c=dk;if(fabsf(U+hu*.25f)<lw&&hu>.10f&&Q<hv*.3f)c=dk;}
 if(p->flag==2){float k=fmodf(Q+10,.052f);if(k<.024f&&fabsf(U)<hu*.78f&&fabsf(Q)<hv*.85f)c=mul(c,.25f);}
 if(p->flag==3&&(face!=2||mat==CONC)){if(mat==CONC){if(face==2&&l.x>hh.x-.13f){float k=fmodf(l.y+q.y*0+l.x+10,.25f);c=k<.125f?v(.72,.50,.10):v(.12,.12,.14);}}else{float k=fmodf(U+Q+10,.13f);if(Q<hv*.1f&&hv>.05f)c=k<.065f?T[tm][2]:v(.10,.10,.13);}}
 if(p->flag==4){float a=fabsf(fabsf(U)-hu*.72f),b=fabsf(fabsf(Q)-hv*.66f);if(a<.011f&&b<.011f)c=mul(c,1.9f);}
 if(p->flag==5&&face==2){float a=sqrtf(l.x*l.x+l.y*l.y);if(a<hh.x*.62f){if(mat==GLO){}else{c=mul(c,.18f);*met=0;}}else if(mat==GLO){c=v(.3,.3,.35);*em=0;}}
 if(p->flag==6&&hv>.05f&&face!=2){if(mat==CONC){float k=fmodf(U+Q+10,.22f);if(Q>-hv*.2f&&Q<hv*.6f)c=k<.11f?v(.75,.22,.10):v(.62,.60,.56);}else if(fabsf(Q-hv*.2f)<.02f)c=T[tm][2];}
 if(p->flag==9&&face!=2){ // stencilled bars
  if(Q>-.06f&&Q<.06f){float k=(U+.075f)/.05f;if(k>0&&k<3&&fmodf(k,1)<.58f)c=T[tm][2];}}
 if(mat==CONT){int al=hh.x>hh.y;if(face==2){float k=fmodf((al?l.x:l.y)+10,.16f);if(k<.05f)c=mul(c,.72f);c=mul(c,1.05f);}else{int end=(al&&face==0)||(!al&&face==1);float eu=hu-fabsf(U),ev=hv-fabsf(Q);if(eu<.05f||ev<.045f)c=mul(c,.92f);else if(end){if(fabsf(U)<.012f)c=mul(c,.3f);else if(fabsf(fabsf(U)-.2f)<.012f)c=v(.5,.5,.52);else if(fmodf(Q+10,.2f)<.02f)c=mul(c,.65f);}else{float k=fmodf(U+10,.118f);c=mul(c,k<.03f?.48f:k<.06f?.8f:k>.103f?1.35f:1);
   if(U>.25f&&U<.8f&&Q>.02f&&Q<.2f){float kk=fmodf((U-.25f)/.14f,1);if(kk<.62f&&!(kk>.2f&&kk<.42f&&Q<.13f&&Q>.07f))c=mixv(c,v(.8,.78,.7),.75f);}}}
  float ru=n2*.6f+n1*.5f+(hv-Q>1.4f*hv&&face!=2?.12f:0);if(ru>.70f)c=mixv(v(.30,.13,.07),c,.15f);else if(ru>.665f)c=mul(c,.75f);}
 if(mat==CONC){float cr=fabsf(fbm(mul(q,2.3f))-.5f);c=mul(c,.86f+.28f*(n1>.52f)-.12f*(n2<.42f));if(cr<.006f)c=mul(c,.55f);if(face==2&&(hh.x-fabsf(l.x)<.014f||hh.y-fabsf(l.y)<.014f))c=mul(c,.62f);if(face!=2&&hh.z>.4f){if(Q<-.0f+.12f*n1)c=mixv(c,v(.10,.20,.16),.75f);}}
 if(mat==ARM||mat==ARM2||mat==ACC){if(n1>.665f)c=mul(c,.62f);if(q.z-O.z<9&&n2>.61f)c=mul(c,.86f);}
 if(mat==BARR){if(fabsf(fabsf(l.z)-.05f)<.012f)c=mul(c,.55f);if(n1>.62f)c=v(.28,.13,.08);}
 if(mat==BLD&&p->flag==11){if(face==2){c=v(.27,.27,.30);if(n2>.55f)c=mul(c,.86f);}else{float z=l.z+hh.z,fl=fmodf(z,.34f),k=fmodf(U+hu+.5f*.21f-fmodf(hu,.105f),.21f)-.105f;int f0=z<.34f;float md=fmodf(floorf((U+hu)/.21f)*7+floorf(z/.34f)*5+h*3,11);if(fl<.022f&&z>.1f)c=mul(c,.6f);else if(f0&&fabsf(U)<.055f&&z<.24f)c=fabsf(U)<.045f&&z<.23f?v(.15,.22,.25):v(.65,.62,.55);else if(fabsf(k)<.056f&&fl>.10f&&fl<.27f&&hu-fabsf(U)>.05f){if(fabsf(k)<.045f&&fl>.113f&&fl<.258f){c=md<3?v(1,.62,.25):v(.10,.15,.21);if(md<3)*em=.55f;if(fabsf(k)<.006f)c=mul(c,.4f);}else c=mul(c,1.35f);}else if(n1>.60f)c=mul(c,.86f);if(z<.05f)c=mul(c,.6f);}}
 if(mat==BLD&&p->flag==11&&face!=2){ // ivy, thickest at the top and the corners
  float z=l.z+hh.z,k=fbm(v(q.x*2.6f+9,q.y*2.6f,q.z*1.5f))+.16f*z/(2*hh.z)+.10f*(hu-fabsf(U)<.12f);if(k>.665f){float s=fbm(mul(q,15));c=s>.55f?v(.27,.40,.15):s>.45f?v(.17,.30,.13):v(.10,.20,.11);*em=0;}else if(k>.65f){c=mul(c,.6f);*em=0;}}
 if(mat==BLD&&p->flag==11&&face==2&&fbm(mul(q,2.1f))>.54f)c=noise(mul(q,20))>.5f?v(.25,.36,.16):v(.18,.29,.14);
 if(mat==RUST){c=mul(c,.7f+.7f*n1);}
 return c;}
static int gather(V o,V d,float ext,int*out,float maxt){int n=0;for(int i=0;i<np;i++){V c=sub(ps[i].c,o);float a=dot(c,d),R=ps[i].br+ext;if(a>-R&&a<maxt+R&&dot(c,c)-a*a<R*R)out[n++]=i;}return n;}
static int march(V o,V d,const int*c,int nc,float t0,float maxt,float*tt,float*soft){float t=t0;for(int s=0;s<170&&t<maxt;s++){V q=add(o,mul(d,t));float m=1e9;int b=-1;for(int k=0;k<nc;k++){const P*p=ps+c[k];V e=sub(q,p->c);float far=sqrtf(dot(e,e))-p->br;if(far>m)continue;float z=far>.4f?far:sdf(p,q);if(z<m){m=z;b=c[k];}}
  if(m<.0009f){*tt=t;return b;}if(soft)*soft=mn(*soft,22*m/t);t+=mx(m,.0012f);}*tt=1e9;return -1;}
static V nrm(const P*p,V q){float e=.0014f;return norm(v(sdf(p,add(q,v(e,0,0)))-sdf(p,sub(q,v(e,0,0))),sdf(p,add(q,v(0,e,0)))-sdf(p,sub(q,v(0,e,0))),sdf(p,add(q,v(0,0,e)))-sdf(p,sub(q,v(0,0,e)))));}
static void shade(V q,V n,const P*p,int hit,int*buf,float*g){float em=0,met=0,edge=1;V l=rot(p,sub(q,p->c)),nl=rot(p,n);V c=albedo(p,p->mat,l,nl,n,q,&em,&met);
  if(p->type==BOX){float k=1;if(p->taper!=1)k=1+(p->taper-1)*cl((l.z+p->h.z)/(2*p->h.z));float a[3]={(p->h.x-fabsf(l.x/k))*k,(p->h.y-fabsf(l.y/k))*k,p->h.z-fabsf(l.z)};float m1=1e9,m2=1e9;for(int i=0;i<3;i++){if(a[i]<m1){m2=m1;m1=a[i];}else if(a[i]<m2)m2=a[i];}edge=m2;}
  if(p->type==CYL){float a=p->h.x-sqrtf(l.x*l.x+l.y*l.y),b=p->h.z-fabsf(l.z);edge=mx(a,b);}
 V s0=add(q,mul(n,.008f));float occ=0,sc=1;int na=0;for(int i=0;i<np;i++){V e=sub(ps[i].c,s0);float R=ps[i].br+.35f;if(dot(e,e)<R*R)buf[na++]=i;}
 for(int k=1;k<=4;k++){float h=.02f+.08f*k*k/4.f,d=h;V a=add(q,mul(n,h));for(int i=0;i<na;i++){float z=sdf(ps+buf[i],a);if(z<d)d=z;}occ+=(h-d)*sc;sc*=.7f;}
 float key=0,nd=dot(n,L_);if(nd>0){float t,sf=1;int nc=gather(s0,L_,.1f,buf,16);if(march(s0,L_,buf,nc,.012f,16,&t,&sf)<0)key=nd*cl(sf);}
 V nv=unspin(n);g[0]=p->mat;g[1]=c.x;g[2]=c.y;g[3]=c.z;g[KEY]=key;g[AO]=mx(0,1-2.0f*occ)*(.62f+.38f*n.z);g[EM]=em;g[MET]=met;g[NX]=nv.x;g[NY]=nv.y;g[NZ]=nv.z;g[OBJ]=p->obj;g[PID]=hit;g[EDGE]=edge;g[PART]=p->part;}
static int nextb=0;static pthread_mutex_t mu=PTHREAD_MUTEX_INITIALIZER;
static void*work(void*z){(void)z;int*cand=malloc(sizeof(int)*MAXP),*buf=malloc(sizeof(int)*MAXP);float*sm=malloc(sizeof(float)*CH*SS*SS);
 for(;;){pthread_mutex_lock(&mu);int by=nextb;nextb+=8;pthread_mutex_unlock(&mu);if(by>=H_)break;
 for(int bx=0;bx<W_;bx+=8){int nc=0;float a0=(bx+4-W_*.5f)/SC+CX,b0=-(by+4-H_*.5f)/SC+CY,rad=6.f/SC;for(int i=0;i<np;i++){float a=dot(ps[i].c,r_)-a0,b=dot(ps[i].c,u_)-b0,R=ps[i].br+rad;if(a*a+b*b<R*R)cand[nc++]=i;}
  for(int y=by;y<by+8&&y<H_;y++)for(int x=bx;x<bx+8&&x<W_;x++){
   for(int s=0;s<SS*SS;s++){float*g=sm+s*CH;memset(g,0,CH*4);float sx=(x+(s%SS+.5f)/SS-W_*.5f)/SC+CX,sy=-(y+(s/SS+.5f)/SS-H_*.5f)/SC+CY;V o=add(add(mul(r_,sx),mul(u_,sy)),mul(f_,-30));float t;int h=march(o,f_,cand,nc,8,70,&t,0);
    if(h>=0){V q=add(o,mul(f_,t));shade(q,nrm(ps+h,q),ps+h,h,buf,g);g[DEPTH]=t;}else{g[0]=-1;g[PID]=-2;}}
   int best=0,bs=-1;for(int i=0;i<SS*SS;i++){int id=sm[i*CH+PID],c=0;for(int j=0;j<SS*SS;j++)c+=(int)sm[j*CH+PID]==id&&(int)sm[j*CH]==(int)sm[i*CH];if(id>=0&&ps[id].prio&&c>=2)c+=20;if(c>bs){bs=c;best=i;}}
   float*G0=G+(size_t)(y*W_+x)*CH;float*bb=sm+best*CH;int c=0;for(int j=0;j<SS*SS;j++){float*g=sm+j*CH;if((int)g[PID]==(int)bb[PID]&&(int)g[0]==(int)bb[0]){c++;for(int k=0;k<CH;k++)G0[k]+=g[k];}}for(int k=0;k<CH;k++)G0[k]/=c;if(bb[PID]>=0){int m=-1;float md=1e9;for(int j=0;j<SS*SS;j++){float*g=sm+j*CH;if((int)g[PID]!=(int)bb[PID]||(int)g[0]!=(int)bb[0])continue;float e=0;for(int i=0;i<SS*SS;i++){float*h=sm+i*CH;if((int)h[PID]!=(int)bb[PID]||(int)h[0]!=(int)bb[0])continue;e+=fabsf(g[1]-h[1])+fabsf(g[2]-h[2])+fabsf(g[3]-h[3])+.5f*fabsf(g[4]-h[4])+.5f*fabsf(g[EM]-h[EM]);}if(e<md){md=e;m=j;}}float*g=sm+m*CH;for(int k=1;k<=7;k++)if(k!=AO)G0[k]=g[k];}
   G0[0]=bb[0];G0[OBJ]=bb[OBJ];G0[PART]=bb[PART];G0[PID]=bb[PID];}}}return 0;}
static void render(const char*path){float e=30*M_PI/180;
 r_=spin(norm(v(1,-1,0)));f_=spin(norm(v(-1,-1,-sqrtf(2)*tanf(e))));u_=spin(norm(v(-.35355f,-.35355f,.86603f)));L_=spin(norm(v(.75,-.62,.52)));
 G=calloc((size_t)W_*H_*CH,4);pthread_t t[2];for(int i=0;i<2;i++)pthread_create(t+i,0,work,0);for(int i=0;i<2;i++)pthread_join(t[i],0);
 FILE*f=fopen(path,"wb");if(!f)exit(4);fwrite(G,4,(size_t)W_*H_*CH,f);fclose(f);}
int main(int c,char**a){if(c<3)return 2;
 if(!strcmp(a[1],"map")){town(a[2]);TURN=atoi(a[3]);W_=960;H_=600;CX=0;CY=.363f;render(a[4]);return 0;}
 if(!strcmp(a[1],"lamps")){town(a[2]);for(int i=0;i<nl;i++)printf("%.3f %.3f %.3f %.2f %.2f %.2f %.2f\n",li[i].p.x,li[i].p.y,li[i].p.z,li[i].c.x,li[i].c.y,li[i].c.z,li[i].r);return 0;}
 if(!strcmp(a[1],"tops")){town(a[2]);int w=GW*16,h=GD*16;FILE*f=fopen(a[3],"wb");int*all=malloc(sizeof(int)*MAXP);
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){V o=v(((x+.5f)/16-GW*.5f)*TILE,((y+.5f)/16-GD*.5f)*TILE,3),d=v(0,0,-1);int n=gather(o,d,.01f,all,4),m=0;for(int i=0;i<n;i++)if(!ps[all[i]].prio)all[m++]=all[i];float t;float z=march(o,d,all,m,0,4,&t,0)<0?0:3-t;fwrite(&z,4,1,f);}fclose(f);return 0;}
 if(!strcmp(a[1],"mech")){int k=a[2][0]=='X'?3:a[2][0]=='L'?2:a[2][0]=='M'?1:0,dir=atoi(a[4]),frame=atoi(a[5]);
  static const float S[4]={12.5f/FT/1.0008f,18.5f/FT/1.06f,32.5f/FT/1.4434f,1.0125f},HIP[4]={.48f,.62f,.68f,1.12f},SH[4]={.24f,.19f,.28f,.44f},ST[4]={.13f,.17f,.13f,.10f};static const int CW[4]={72,96,176,224},CT[4]={80,112,160,260},FOOT[4]={18,24,36,50};
  float dx=(dir==0||dir==1||dir==7)-(dir>=3&&dir<=5),dy=(dir>=1&&dir<=3)-(dir>=5);
  nobj=1000;at(0,0,0,atan2f(-dx,dy),atoi(a[3]),S[k]);(k==0?suit:k==1?tinker:k==2?drover:titan)();label(SH[k]);
  if(frame<7)pose((frame-1)/6.f,ST[k],.10f,HIP[k],frame>0);else slump(HIP[k]);
  W_=CW[k];H_=CT[k];CX=0;CY=(H_*.5f-FOOT[k])/SC;render(a[6]);return 0;}
 return 2;}
