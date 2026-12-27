#define FT 29.4f
/* The mechs. Each is drawn at its own convenient size and scaled to its true height. */
static void at(float x,float y,float z,float f,int tm,float s){nobj++;team=tm;O=v(x,y,z);OR=f;OS=s;}
static void done(){team=0;OR=0;OS=1;O=v(0,0,0);prio=0;part=0;side=0;}
static void legA(int s,float st){ // sturdy plantigrade
 float x=s*.235f;
 box(x,.05+st,.055,.125,.185,.055,0,0,.8,.02,ARM,0);box(x,.215+st,.045,.10,.05,.045,-.25,0,.8,.012,STL,4);box(x,-.16+st,.05,.06,.06,.05,0,0,.7,.012,DRK,0);
 box(x,.02+st,.27,.105,.125,.17,.06,0,.78,.025,ARM,1);box(x+s*.02,.145+st,.25,.07,.03,.13,.06,0,.85,.012,ARM2,6);
 cyly(x,-.12+st,.24,.03,.02,STL,0);prim(CYL,v(x,-.13+st,.27),v(.026,.026,.14),.1,0,0,1,.006,STL,0);
 cylx(x,.03+st*.6,.47,.082,.12,STL,5);box(x,.115+st*.6,.485,.075,.035,.075,-.1,0,.8,.012,ACC,0);
 box(x,.0+st*.3,.60,.075,.09,.13,-.2+st,0,1.05,.02,DRK,2);box(x+s*.07,.0+st*.3,.62,.03,.085,.10,-.2,0,.9,.012,ARM,0);}
static void gunL(float x,float y,float z,float k){box(x,y,z,.085*k,.19*k,.085*k,0,0,1,.02,ARM,1);box(x,y+.0,z+.095*k,.05*k,.12*k,.025,0,0,.8,.01,ARM2,0);
 cyly(x,y+.24*k,z,.062*k,.06*k,DRK,0);cyly(x,y+.42*k,z,.04*k,.17*k,STL,0);cyly(x,y+.40*k,z,.052*k,.018,ACC,0);cyly(x,y+.63*k,z,.058*k,.055*k,STL,5);box(x,y-.2*k,z,.06*k,.05,.06*k,0,0,1,.012,DRK,2);}
static void rack(float x,float y,float z,int n,float ro){(void)n;box(x,y,z,.125,.15,.085,-.30,ro,1,.016,ARM,1);box(x,y-.01,z+.085,.09,.10,.02,-.30,ro,.85,.01,ACC,0);box(x,y+.135,z+.043,.112,.02,.072,-.30,ro,1,.008,DRK,0);
 for(int i=0;i<3;i++)for(int j=0;j<2;j++)prim(CYL,v(x+(i-1)*.072f,y+.158f+j*.0f-(j?.02f:0),z+.082f-j*.066f),v(.027,.027,.02),-(float)M_PI/2-.30f,0,0,1,.004,ACC,0);}
static void drover(){ part=LEGS;side=-1;legA(-1,0);side=1;legA(1,0);part=TORSO;side=0;
 box(0,0,.71,.20,.115,.065,0,0,.9,.02,STL,4);box(0,.11,.69,.07,.03,.085,0,0,.8,.012,ARM2,0);cylz(0,0,.79,.13,.04,DRK,0);
 float t=1.0;
 box(0,-.02,t,.245,.19,.155,0,0,1.0,.03,ARM,1);box(.09,-.02,t+.158,.055,.17,.012,0,0,1,.004,ACC,0);box(0,-.02,t-.145,.20,.15,.05,0,0,1.18,.015,DRK,2);
 box(0,.15,t+.0,.15,.10,.115,.32,0,.82,.022,ARM,0);box(0,.225,t+.055,.098,.045,.055,.42,0,.8,.012,GLS,0);box(0,.24,t-.055,.075,.035,.035,.1,0,.9,.01,ACC,0);
 for(int s=-1;s<=1;s+=2){box(s*.19,.155,t+.02,.045,.075,.085,.1,0,.85,.012,STL,2);box(s*.185,.02,t+.17,.055,.13,.03,0,0,.8,.012,ARM2,6);}
 box(0,-.235,t+.03,.17,.075,.165,0,0,.9,.02,STL,2);for(int s=-1;s<=1;s+=2){prim(CYL,v(s*.10,-.27,t+.23),v(.04,.04,.12),.25,0,0,1,.008,STL,0);prim(CYL,v(s*.10,-.302,t+.355),v(.05,.05,.025),.25,0,0,1,.008,GLO,5);}
 for(int s=-1;s<=1;s+=2){cylx(s*.29,-.01,t+.05,.075,.06,STL,0);
  box(s*.435,-.01,t+.09,.115,.185,.135,0,s*.16,.8,.03,ARM,s>0?9:1);box(s*.445,-.01,t-.045,.10,.15,.03,0,s*.16,1,.012,ARM2,3);if(s<0)box(s*.445,-.01,t+.235,.075,.15,.014,0,s*.16,1,.006,ACC,0);box(s*.40,.02,t-.13,.055,.065,.09,.1,0,1,.015,DRK,0);cylx(s*.40,.03,t-.2,.062,.075,STL,5);}
 gunL(.42,.12,t-.27,1.08);
 box(-.42,.10,t-.27,.095,.15,.09,0,0,1,.02,ARM,1);box(-.52,.14,t-.25,.028,.23,.175,0,.06,.9,.015,ARM2,3);box(-.53,.14,t-.25,.03,.12,.09,0,.06,.8,.012,ACC,0);cyly(-.40,.30,t-.27,.045,.09,STL,5);
 rack(-.30,-.10,t+.31,2,-.10);cylz(-.27,-.10,t+.19,.05,.06,STL,0);
 prio=1;cylz(.21,-.16,t+.40,.012,.22,DRK,0);prio=0;cyly(.13,.10,t+.20,.033,.03,LMP,0);}
static void tinker(){ // drawn for M
 part=LEGS;for(int s=-1;s<=1;s+=2){side=s;float x=s*.17,st=0;box(x,.10+st,.035,.065,.15,.035,0,0,.75,.012,ARM,0);for(int q=-1;q<=1;q+=2)box(x+q*.035,.24+st,.03,.022,.05,.03,-.2,0,.8,.008,STL,0);
  box(x,-.045+st,.21,.045,.055,.20,.5,0,1,.015,STL,0);box(x,-.02+st,.24,.055,.045,.13,.5,0,.9,.015,ARM2,0);cylx(x,-.15+st,.40,.062,.07,STL,5);box(x,-.03+st*.5,.52,.062,.075,.17,-.85,0,1.1,.018,ARM,1);cylx(x,.08,.62,.06,.075,DRK,0);}
 part=TORSO;side=0;cylx(0,.05,.63,.07,.14,STL,0);cylz(0,.02,.71,.09,.05,DRK,0);float t=.88;
 box(0,.0,t,.165,.21,.105,0,0,.86,.028,ARM,1);box(0,.22,t-.01,.105,.10,.07,.3,0,.8,.02,ARM2,0);box(0,.275,t+.03,.082,.05,.035,.35,0,.8,.01,GLS,0);box(0,-.21,t+.02,.12,.07,.09,0,0,.9,.015,STL,2);
 cyly(0,-.29,t+.02,.055,.03,GLO,5);box(0,-.05,t+.13,.05,.14,.03,0,0,.7,.01,ACC,0);
 for(int s=-1;s<=1;s+=2){cylx(s*.20,.0,t+.02,.055,.05,STL,0);box(s*.29,.0,t+.05,.06,.13,.08,0,s*.2,.8,.02,ARM,6);box(s*.29,-.18,t+.10,.022,.13,.05,.5,s*.2,.6,.01,ACC,0);}
 cyly(.29,.30,t-.07,.032,.30,STL,0);cyly(.29,.60,t-.07,.045,.04,ACC,5);box(.29,.06,t-.07,.05,.13,.05,0,0,1,.012,DRK,2);
 cyly(-.29,.16,t-.07,.058,.13,DRK,5);cyly(-.29,.10,t-.07,.066,.05,ARM2,0);
 prio=1;cylz(-.10,-.16,t+.33,.012,.24,DRK,0);prio=0;}
static void human(int c){prio=0; // drawn 1.0 tall
 for(int k=-1;k<=1;k+=2){box(k*.075,k*.04,.23,.062,.075,.23,0,0,1,.02,DRK,0);box(k*.20,.04,.62,.045,.06,.17,.25,0,1,.02,c?ARM2:ARM,0);}
 box(0,0,.65,.15,.095,.19,0,0,1.0,.04,c?ACC:ARM2,0);box(0,-.12,.68,.10,.05,.13,0,0,1,.02,DRK,0);prim(ELL,v(0,0,.92),v(.095,.10,.10),0,0,0,1,0,c?ARM:ACC,0);
 if(!c)prim(BOX,v(.06,.17,.60),v(.02,.22,.03),.1,.5,0,1,.005,STL,0);}
static void suit(){ // S: powered suit, 1.0 tall
 for(int k=-1;k<=1;k+=2){float x=k*.17f,st=0;part=LEGS;side=k;box(x,.06+st,.045,.095,.16,.045,0,0,.85,.02,ARM,0);box(x,.01+st,.20,.085,.10,.13,.05,0,.85,.02,ARM,0);box(x,.105+st,.31,.065,.035,.05,0,0,.8,.01,ACC,0);box(x,.0,.40,.06,.075,.09,-.1,0,1,.015,DRK,0);
  part=TORSO;side=0;box(k*.35,-.01,.80,.115,.145,.105,0,k*.2,.8,.03,ARM,0);box(k*.36,-.01,.905,.07,.10,.02,0,k*.2,.8,.01,ACC,0);box(k*.36,.01,.63,.05,.06,.08,.1,0,1,.012,DRK,0);}
 box(0,0,.50,.15,.11,.05,0,0,1,.02,DRK,0);box(0,0,.70,.21,.16,.16,0,0,1.05,.04,ARM,0);box(0,.15,.74,.12,.05,.085,.15,0,.85,.02,GLS,0);box(0,.17,.60,.09,.03,.03,0,0,1,.01,ACC,0);
 box(0,.02,.905,.095,.09,.05,0,0,.8,.02,ARM2,0);box(0,-.21,.74,.15,.08,.15,0,0,.9,.02,STL,2);for(int k=-1;k<=1;k+=2)cylz(k*.09,-.24,.93,.035,.07,GLO,5);
 box(.37,.12,.50,.065,.17,.065,0,0,1,.015,STL,0);cyly(.37,.40,.50,.042,.14,STL,5);box(-.37,.10,.50,.065,.13,.065,0,0,1,.015,ARM2,0);box(-.45,.16,.56,.025,.19,.21,0,.05,.9,.015,ARM,0);box(-.475,.16,.56,.012,.10,.12,0,.05,.8,.006,ACC,0);}
static void rail(float x0,float y0,float x1,float y1,float z){V a=v(x0,y0,z+.05f),b=v(x1,y1,z+.05f);prio=1;rod(a,b,.006,STL);float L=hypotf(x1-x0,y1-y0);int n=mx(1,roundf(L/.085f));for(int i=0;i<=n;i++){float t=(float)i/n;cylz(x0+(x1-x0)*t,y0+(y1-y0)*t,z+.025,.0055,.025,STL,0);}prio=0;}
static void ladder(float x,float y,float z0,float z1){for(float z=z0;z<z1;z+=.036f)box(x,y,z,.022,.006,.006,0,0,1,.001,STL,0);}
static void titan(){ // XL: walking fortress, 2.12 units = 62'4"
 for(int k=-1;k<=1;k+=2){float x=k*.36f,st=k*.09f;
  box(x,.04+st,.055,.20,.30,.055,0,0,.86,.025,ARM,0);for(int q=-1;q<=1;q++)box(x+q*.125,.34+st,.045,.052,.07,.042,-.2,0,.85,.012,STL,4);box(x,-.28+st,.05,.11,.07,.05,0,0,.8,.012,DRK,2);
  for(int e=-1;e<=1;e+=2)box(x+e*.17,.10+st,.115,.025,.11,.022,0,0,.9,.006,ACC,0);
  cylx(x,st,.16,.10,.15,DRK,0);box(x,.0+st,.43,.165,.185,.25,.03,0,.82,.03,ARM,1);box(x,.185+st,.40,.115,.035,.19,.03,0,.85,.015,ARM2,6);box(x,.20+st,.57,.075,.03,.045,.0,0,.9,.01,ARM,4);
  box(x+k*.165,-.02+st,.42,.025,.10,.15,0,k*-.05,.9,.01,ARM2,2);for(int e=-1;e<=1;e+=2)cyly(x+e*.08,-.20+st,.24,.022,.03,STL,0),cylz(x+e*.08,-.215+st,.44,.026,.21,STL,0);
  ladder(x-k*.02,.232+st,.24,.52);
  cylx(x,.02+st*.7,.755,.115,.17,STL,5);box(x,.13+st*.7,.775,.115,.045,.085,-.1,0,.8,.015,ACC,0);box(x,.0+st*.4,.95,.125,.14,.16,-.1+st,0,1.1,.02,DRK,2);box(x+k*.12,.0+st*.4,.96,.035,.13,.13,-.1,0,.9,.012,ARM,1);cylx(x,0,1.11,.10,.13,STL,5);}
 box(0,0,1.13,.25,.17,.09,0,0,1.05,.02,STL,4);box(0,.17,1.10,.11,.04,.11,0,0,.8,.015,ARM2,3);cylz(0,0,1.245,.21,.05,DRK,2);
 // catwalk round the waist
 box(0,0,1.295,.45,.34,.010,0,0,1,.003,DRK,0);rail(-.44,.33,.44,.33,1.305);rail(.44,-.33,.44,.33,1.305);rail(-.44,-.33,-.44,.33,1.305);
 box(0,-.02,1.50,.40,.27,.19,0,0,1.0,.04,ARM,1);box(0,.24,1.47,.24,.07,.13,.12,0,.88,.025,ARM,1);box(0,.300,1.43,.10,.025,.075,.12,0,1,.008,DRK,3);
 for(int k=-1;k<=1;k+=2){box(k*.30,.25,1.52,.075,.035,.10,0,0,.9,.012,STL,2);for(int i=0;i<3;i++)box(k*(.17+.035*i),.322-.004*i,1.565,.010,.008,.010,.12,0,1,.001,LMP,0);for(int i=0;i<4;i++)box(k*.402,-.18+i*.09,1.45,.006,.012,.012,0,0,1,.001,LMP,0);}
 box(0,.02,1.70,.38,.25,.014,0,0,1,.004,ARM2,0);rail(-.37,.26,-.17,.26,1.71);rail(.17,.26,.37,.26,1.71);
 // bridge
 box(0,.10,1.775,.155,.15,.07,0,0,.95,.02,ARM,1);box(0,.245,1.785,.125,.022,.028,.15,0,.95,.004,GLS,0);for(int i=-1;i<=1;i++)box(i*.062,.262,1.785,.005,.012,.030,.15,0,1,.001,DRK,0);box(0,.12,1.86,.115,.11,.022,0,0,.9,.008,ACC,0);box(0,.05,1.905,.06,.06,.03,0,0,.8,.008,STL,2);
 prio=1;cylz(.07,.03,2.03,.008,.09,STL,0);cylz(-.05,.0,2.0,.006,.11,DRK,0);prio=0;prim(CYL,v(.07,.045,2.05),v(.045,.045,.008),-1.2,0,0,1,.002,ARM2,0);
 // engine block and stacks
 box(0,-.33,1.50,.28,.10,.20,0,0,.92,.02,STL,2);for(int i=0;i<4;i++){float x=-.195+.13*i;cylz(x,-.36,1.80,.036,.13,STL,0);cylz(x,-.36,1.935,.044,.018,GLO,5);}
 for(int k=-1;k<=1;k+=2){cylx(k*.46,-.01,1.57,.11,.08,STL,5);
  box(k*.625,-.01,1.62,.165,.25,.18,0,k*.12,.84,.035,ARM,k>0?9:1);box(k*.635,-.01,1.44,.145,.21,.03,0,k*.12,1,.01,ARM2,3);box(k*.79,-.01,1.60,.02,.16,.07,0,k*.12,.9,.008,ACC,0);
  for(int i=0;i<3;i++)box(k*.62+(i-1)*.07,.236,1.70,.011,.01,.011,0,0,1,.001,LMP,0);
  box(k*.60,.0,1.33,.075,.09,.13,.08,0,1,.02,DRK,2);cylx(k*.60,.02,1.21,.095,.11,STL,5);}
 // shoulder turret (right) and missile block (left)
 cylz(.62,-.01,1.82,.09,.03,STL,0);box(.62,-.02,1.875,.09,.12,.045,0,0,.8,.015,ARM,0);for(int e=-1;e<=1;e+=2){prim(CYL,v(.62+e*.035,.20,1.905),v(.019,.019,.14),-1.4,0,0,1,.004,STL,0);prim(CYL,v(.62+e*.035,.33,1.925),v(.026,.026,.02),-1.4,0,0,1,.004,STL,5);}
 box(-.62,-.04,1.90,.13,.13,.10,-.2,0,1,.015,ARM,1);box(-.62,.085,1.926,.115,.012,.085,-.2,0,1,.004,DRK,0);for(int i=0;i<4;i++)for(int j=0;j<3;j++)prim(CYL,v(-.62+(i-1.5f)*.055f,.102-(j-1)*.011f,1.927+(j-1)*.052f),v(.019,.019,.008),-1.77,0,0,1,.002,ACC,0);
 // right arm: main gun; left arm: demolition claw
 box(.62,.10,1.10,.12,.27,.12,0,0,1,.03,ARM,1);box(.62,.06,1.235,.07,.17,.03,0,0,.85,.01,ARM2,3);box(.62,-.21,1.10,.09,.06,.09,0,0,.9,.012,STL,2);cyly(.62,.41,1.10,.085,.06,DRK,0);cyly(.62,.66,1.10,.052,.24,STL,0);cyly(.62,.60,1.10,.070,.03,ACC,0);cyly(.62,.93,1.10,.076,.07,STL,5);rail(.545,-.10,.545,.22,1.265);
 box(-.62,.08,1.08,.13,.18,.13,0,0,1,.03,ARM,1);cyly(-.62,.30,1.08,.10,.05,STL,4);for(int i=0;i<3;i++){float a=i*2.094f+.5f;prim(BOX,v(-.62+cosf(a)*.085f,.42,1.08+sinf(a)*.085f),v(.030,.11,.030),0,0,0,1,.006,STL,0);prim(BOX,v(-.62+cosf(a)*.055f,.545,1.08+sinf(a)*.055f),v(.022,.05,.022),0,0,0,.8,.004,ACC,0);}
}

/* Everything outside the shoulders is an arm, and the cockpit is the head. */
static void label(float shoulder){for(int i=0;i<np;i++){P*p=ps+i;if(p->part!=TORSO)continue;V d=sub(p->c,O);float x=(cosf(OR)*d.x+sinf(OR)*d.y)/OS;p->part=x>shoulder?RIGHT:x<-shoulder?LEFT:p->mat==GLS?HEAD:TORSO;}}
/* One frame of walking. Each leg leans from the hip, so its shape needs no joints. */
static void pose(float phase,float step,float lift,float hip,int walking){V fw=v(-sinf(OR),cosf(OR),0);float bob=walking?.022f*fabsf(cosf(phase*6.2832f)):0;
 for(int i=0;i<np;i++){P*p=ps+i;if(p->part!=LEGS){p->c.z+=bob*OS;continue;}
  float k=mx(0,1-(p->c.z-O.z)/OS/hip),a=(phase+(p->side>0?.5f:0))*6.2832f;if(!walking){a=1.5708f*p->side;k*=.5f;}
  p->c=add(p->c,mul(fw,step*sinf(a)*k*OS));if(walking)p->c.z+=lift*mx(0,cosf(a))*k*OS;}}
/* A knocked-out mech slumps forward over its folded legs. */
static void slump(float hip){const float a=.42f;V fw=v(-sinf(OR),cosf(OR),0),rt=v(cosf(OR),sinf(OR),0);
 for(int i=0;i<np;i++){P*p=ps+i;float z=(p->c.z-O.z)/OS;if(p->part==LEGS){p->c.z=O.z+z*.55f*OS;p->h.z*=.7f;continue;}
  V d=sub(p->c,O);float x=dot(d,rt)/OS,y=dot(d,fw)/OS,h=z-hip,y2=y*cosf(a)+h*sinf(a),z2=h*cosf(a)-y*sinf(a);
  p->c=add(O,mul(add(add(mul(rt,x),mul(fw,y2-.05f)),v(0,0,mx(.12f,z2+hip*.55f))),OS));
  for(int j=0;j<3;j++){float*R=p->R+j*3;V ax=v(R[0],R[1],R[2]);float f1=dot(ax,fw),u1=ax.z;V n=add(add(mul(rt,dot(ax,rt)),mul(fw,f1*cosf(a)+u1*sinf(a))),v(0,0,u1*cosf(a)-f1*sinf(a)));R[0]=n.x;R[1]=n.y;R[2]=n.z;}}}
