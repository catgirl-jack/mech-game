/* Draws a field from the game's own map, so the picture always matches the rules. One tile is 10 feet. */
#define TILE (10/FT)
#define LEVEL (5/FT)
typedef struct{V p,c;float r;}Light;static Light li[24];static int nl=0;
static void light(V p,V c,float r){if(nl<24){li[nl].p=p;li[nl].c=c;li[nl].r=r;nl++;}}
static int GW,GD;static char T[48][48],Hh[48][48];
static float wx(float x){return (x-GW*.5f)*TILE;} static float wy(float y){return (y-GD*.5f)*TILE;}
static int in(int x,int y){return x>=0&&y>=0&&x<GW&&y<GD;}

static V ground(int mat,V n,V q){float n1=fbm(mul(q,9)),n2=fbm(mul(q,3.1f)),n3=fbm(mul(q,1.3f));V c;
 float gx=q.x/TILE+GW*.5f,gy=q.y/TILE+GD*.5f,fx=fabsf(gx-roundf(gx))*TILE,fy=fabsf(gy-roundf(gy))*TILE;int seam=mn(fx,fy)<.0062f;
 if(n.z<.5f){ // the cut edge of the map, and the sides of raised ground
  if(q.z>.0f){c=n2>.5f?v(.40,.39,.41):v(.35,.34,.37);float k=fmodf((fabsf(n.x)>.5f?gy:gx)+40,1);if(k<.045f)c=mul(c,.55f);if(q.z<.05f+.10f*n1)c=v(.16,.24,.16);return c;}
  float d=-q.z+.05f*(n2-.5f);c=d<.045f?v(.27,.27,.30):d<.16f?v(.30,.21,.16):d<.27f?v(.23,.16,.14):v(.17,.13,.14);if(noise(mul(q,21))>.78f)c=mul(c,1.45f);if(mat==WATER&&q.z>-.10f)c=v(.10,.22,.27);
  float px=fmodf(fabsf(n.x)>.5f?gy:gx,5)-2.5f,pz=q.z+.21f;float r=px*px*TILE*TILE+pz*pz;if(r<.0011f)c=v(.05,.05,.07);else if(r<.0021f)c=v(.40,.27,.18);return c;}
 if(mat==WATER)return v(.10,.13,.16);
 if(mat==DECK){c=n2>.53f?v(.43,.42,.43):v(.38,.37,.39);if(fabsf(fbm(mul(q,2.3f))-.5f)<.006f)c=mul(c,.6f);if(n1>.67f)c=v(.24,.33,.17);if(seam)c=mul(c,.72f);
  int row=(int)gy;if(fabsf(gx-floorf(gx)-.5f)*TILE<9&&in((int)gx,row)&&(row+1<GD&&T[row+1][(int)gx]!='=')&&gy-row>.86f&&gy-row<.93f)c=v(.80,.60,.16);if(row>0&&T[row-1][(int)gx]!='='&&gy-row>.07f&&gy-row<.14f)c=v(.80,.60,.16);
  if(fy<.011f&&row>0&&fmodf(gx+40,1)<.55f&&fabsf(gy-GD*.5f)<.1f)c=v(.74,.72,.66);return c;}
 if(mat==GREEN){c=n1>.55f?v(.27,.37,.16):n1>.44f?v(.21,.31,.15):v(.16,.24,.13);if(n2<.42f)c=v(.34,.31,.27);if(noise(mul(q,30))>.86f)c=n3>.5f?v(.72,.62,.25):v(.62,.50,.62);if(seam)c=mul(c,.78f);return c;}
 c=n2>.55f?v(.235,.235,.26):v(.205,.205,.235);if(noise(mul(q,22))>.84f)c=mul(c,.80f);if(fabsf(fbm(mul(q,2.0f))-.5f)<.0055f)c=mul(c,.6f);
 if(n3>.60f&&n1>.50f)c=n1>.6f?v(.23,.31,.15):v(.17,.24,.14); // weeds in the cracks
 if(seam)c=mul(c,.70f);return c;}

static void tufts(float x,float y,float z,int n,int seed){for(int i=0;i<n;i++){float a=hash(seed,i,1)*TILE,b=hash(seed,i,2)*TILE,s=.022f+.03f*hash(seed,i,3);prim(ELL,v(x+a,y+b,z+s*.4f),v(s,s,s*.9f),0,0,0,1,0,LEAF,9);}}
static void tree(float x,float y,float z,float s){nobj++;prio=0;cylz(x,y,z+.09f*s,.018f*s,.10f*s,RUST,0);prim(ELL,v(x,y,z+.27f*s),v(.17f*s,.17f*s,.15f*s),0,0,0,1,0,LEAF,9);prim(ELL,v(x+.07f*s,y+.05f*s,z+.21f*s),v(.12f*s,.12f*s,.10f*s),0,0,0,1,0,LEAF,9);prim(ELL,v(x-.06f*s,y+.06f*s,z+.36f*s),v(.11f*s,.11f*s,.09f*s),0,0,0,1,0,LEAF,9);}
/* A made-up sign: blocks of light in no real alphabet. */
static void sign(float x,float y,float z,int alongx,float out,int h,int seed){nobj++;float w=.075f,t=.30f;if(alongx)box(x,y+out*.018f,z,w,.016,t*.5f+.02f,0,0,1,.004,DRK,0);else box(x+out*.018f,y,z,.016,w,t*.5f+.02f,0,0,1,.004,DRK,0);hue=h;
 for(int i=0;i<4;i++)for(int j=0;j<2;j++){float zz=z+t*.5f-.035f-i*.077f,o=(j-.5f)*.06f;if(hash(seed,i,j)<.22f)continue;float a=hash(seed,i,j+5)>.5f?.026f:.012f,b=hash(seed,i,j+9)>.5f?.026f:.010f;if(alongx)box(x+o,y+out*.038f,zz,a,.006,b,0,0,1,.002,SIGN,0);else box(x+out*.038f,y+o,zz,.006,a,b,0,0,1,.002,SIGN,0);}
 hue=0;static const V C[3]={{.10,1.5,1.4},{1.9,.30,.75},{1.8,1.0,.25}};light(alongx?v(x,y+out*.16f,z-.05f):v(x+out*.16f,y,z-.05f),C[h],1.15f);}
static void block(int x0,int y0,int x1,int y1,char k,int seed){float hx=(x1-x0)*TILE*.5f,hy=(y1-y0)*TILE*.5f,x=wx((x0+x1)*.5f),y=wy((y0+y1)*.5f);nobj++;
 if(k=='R'){ // a roofless ruin, with trees growing out of it
  hue=seed%3;for(int s=-1;s<=1;s+=2)for(int i=0;i<(x1-x0)*2;i++){float h=(.35f+.65f*hash(seed,i,s+4))*10/FT*.5f;box(wx(x0+i*.5f+.25f),y+s*(hy-.022f),h,TILE*.25f,.022,h,0,0,1,.004,BLD,0);}
  for(int s=-1;s<=1;s+=2)for(int i=0;i<(y1-y0)*2;i++){float h=(.35f+.65f*hash(seed,i,s+7))*10/FT*.5f;box(x+s*(hx-.022f),wy(y0+i*.5f+.25f),h,.022,TILE*.25f,h,0,0,1,.004,BLD,0);}hue=0;
  for(int i=0;i<(x1-x0)*(y1-y0)*2;i++){float s=.04f+.05f*hash(seed,i,11);prim(BOX,v(x+(hash(seed,i,12)-.5f)*hx*1.5f,y+(hash(seed,i,13)-.5f)*hy*1.5f,s*.7f),v(s,s*.8f,s*.7f),.3f,i,.2f,.8f,.01,CONC,0);}
  tree(x-hx*.35f,y,.0,.95f);if(x1-x0>2)tree(x+hx*.45f,y+hy*.2f,.0,.8f);return;}
 float H=(k=='T'?40:20)/FT,m=.012f;hue=k=='T'?(seed%2?2:1):seed%2;box(x,y,H/2,hx-m,hy-m,H/2,0,0,1,.006,BLD,11);hue=3;
 for(int s=-1;s<=1;s+=2){box(x+s*(hx-m-.012f),y,H+.018f,.016,hy-m,.026,0,0,1,.003,BLD,0);box(x,y+s*(hy-m-.012f),H+.018f,hx-m,.016,.026,0,0,1,.003,BLD,0);}hue=0;
 nobj++;box(x-hx*.45f,y-hy*.35f,H+.055f,.075,.06,.055,0,0,1,.006,STL,2);if(k=='T'){cylz(x+hx*.4f,y-hy*.4f,H+.11f,.075,.09,RUST,0);prio=1;for(int i=0;i<3;i++)cylz(x+hx*.4f+.05f*cosf(i*2.1f),y-hy*.4f+.05f*sinf(i*2.1f),H+.02f,.009,.03,DRK,0);prio=0;}
 for(int i=0;i<(k=='T'?3:4);i++)tree(x+(hash(seed,i,21)-.5f)*hx*1.4f,y+(hash(seed,i,22)-.1f)*hy*.9f,H,.55f+.35f*hash(seed,i,23));
 if(nl>7)return; // keep some lights for the street
 float z=H*(k=='T'?.52f:.58f);int h=seed%3;if(y1<GD)sign(x+hx*(hash(seed,1,31)-.5f),y+hy-m,z,1,1,h,seed);if(x1<GW)sign(x+hx-m,y+hy*(hash(seed,1,32)-.5f),z,0,1,(h+1)%3,seed+50);if(y0>0)sign(x-hx*.3f,y-hy+m,z,1,-1,(h+2)%3,seed+90);if(x0>0)sign(x-hx+m,y+hy*.2f,z,0,-1,h,seed+130);}
static void car(float x,float y,float z,float f,int h){nobj++;O=v(x,y,z);OR=f;OS=.78f;hue=h;box(0,0,.075,.105,.245,.042,0,0,.95,.015,BARR,0);box(0,-.02,.150,.09,.14,.042,0,0,.82,.012,DRK,0);box(0,-.02,.194,.074,.112,.004,0,0,1,.002,BARR,0);for(int i=0;i<4;i++)cylx((i&1?1:-1)*.10f,(i&2?1:-1)*.15f,.036,.038,.012,TYRE,0);hue=0;O=v(0,0,0);OR=0;OS=1;tufts(x-TILE*.4f,y-TILE*.4f,z,3,(int)(x*50+y*90));}
static void lamp(float x,float y,float z,int s){nobj++;prio=1;cylz(x,y,z+.40f,.010,.40,DRK,0);box(x+s*.06f,y,z+.80f,.07,.010,.009,0,0,1,.002,DRK,0);box(x+s*.12f,y,z+.788f,.035,.018,.007,0,0,1,.002,LMP,0);prio=0;light(v(x+s*.12f,y,z+.70f),v(2.7,1.65,.75),1.75);}

static void town(const char*path){FILE*f=fopen(path,"r");if(!f||fscanf(f,"%d %d",&GW,&GD)!=2||GW>47||GD>47)exit(5);for(int y=0;y<GD;y++)if(fscanf(f,"%47s",T[y])!=1)exit(5);for(int y=0;y<GD;y++)if(fscanf(f,"%47s",Hh[y])!=1)exit(5);fclose(f);
 const float base=-.40f;
 for(int y=0;y<GD;y++)for(int x=0;x<GW;x++){char t=T[y][x];float z=(Hh[y][x]-'0')*LEVEL;int m=t=='~'?WATER:t==','?GREEN:t=='='?DECK:ROAD;if(t=='~')z-=.036f;nobj=t=='~'?2:3+(Hh[y][x]-'0');box(wx(x+.5f),wy(y+.5f),(z+base)/2,TILE/2,TILE/2,(z-base)/2,0,0,1,.0,m,0);}
 nobj=100;
 for(int y=0;y<GD;y++)for(int x=0;x<GW;x++)if(T[y][x]==','){tufts(wx(x),wy(y),(Hh[y][x]-'0')*LEVEL,3,y*GW+x);}
 static char seen[48][48];int seed=1;
 for(int y=0;y<GD;y++)for(int x=0;x<GW;x++){char k=T[y][x];if(seen[y][x])continue;float z=(Hh[y][x]-'0')*LEVEL;
  if(k=='T'||k=='H'||k=='R'){int x1=x,y1=y;while(in(x1,y)&&T[y][x1]==k&&!seen[y][x1])x1++;for(;in(x,y1);y1++){int ok=1;for(int i=x;i<x1;i++)if(T[y1][i]!=k||seen[y1][i])ok=0;if(!ok)break;}for(int j=y;j<y1;j++)for(int i=x;i<x1;i++)seen[j][i]=1;block(x,y,x1,y1,k,seed++);}
  else if(k=='K'){int a=in(x+1,y)&&T[y][x+1]=='K',b=!a&&in(x,y+1)&&T[y+1][x]=='K';seen[y][x]=1;if(a)seen[y][x+1]=1;if(b)seen[y+1][x]=1;nobj++;hue=seed++%4;float h=9/FT/2;box(wx(x+(a?1:.5f)),wy(y+(b?1:.5f)),z+h,TILE*(a?1:.5f)-.018f,TILE*(b?1:.5f)-.018f,h,0,0,1,.008,CONT,8);hue=0;}
  else if(k=='C')car(wx(x+.5f),wy(y+.5f),z,hash(x,y,3)>.5f?.12f:1.62f,seed++%3);
  else if(k=='W'){int b=(in(x,y+1)&&T[y+1][x]=='W')||(in(x,y-1)&&T[y-1][x]=='W');nobj++;box(wx(x+.5f),wy(y+.5f),z+2/FT,b?.05:TILE*.47f,b?TILE*.47f:.05,2/FT,0,0,.75,.008,CONC,6);}}
 /* Street lamps on the corners of road tiles, spread out, never on something solid. */
 for(int y=2;y<GD-1;y+=4)for(int x=3+(y/4%2)*3;x<GW-1&&nl<12;x+=7)if(T[y][x]=='.'&&T[y][x-1]=='.'){lamp(wx(x),wy(y+.08f),(Hh[y][x]-'0')*LEVEL,x%2?1:-1);}
 /* Bent reinforcing bars along the broken end of the flyover. */
 nobj++;prio=1;for(int y=0;y<GD;y++)for(int x=0;x<GW;x++)if(T[y][x]=='='&&Hh[y][x]=='2'&&(!in(x+1,y)||T[y][x+1]!='='))for(int i=0;i<3;i++){float Y=wy(y+.2f+i*.3f),X=wx(x+1),z=2*LEVEL-.05f;rod(v(X-.01f,Y,z),v(X+.06f,Y,z-.01f),.006,RUST);rod(v(X+.06f,Y,z-.01f),v(X+.09f,Y+.02f,z-.06f),.006,RUST);}prio=0;}
