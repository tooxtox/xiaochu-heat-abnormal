import {air61} from './v61_weather.mjs';

// The heat wave is continuous at 60 Hz even when the falling masonry is on twos.
// All sampling is before the hand, the foreground typography and translation.
export const witnessLens61 = /* glsl */ `
 varying vec2 v;
 uniform sampler2D pic;
 uniform vec2 center,px;
 uniform float hit,amp,place,impact;
 ${air61}

 vec3 grade61(vec3 raw,vec2 uv,float contour){
  vec3 c=sqrt(max(raw,vec3(0.)));
  float l=dot(c,vec3(.27,.63,.10));
  float heat=energy61.x,ash=energy61.z;
  float core=length((uv-center)*aspect61);
  float hot=smoothstep(.08,.57,c.r-c.g);
  float electric=smoothstep(.13,.54,c.b-c.r);
  float lit=smoothstep(.48,.97,l);
  float backlight=exp(-abs(core-sun61.z)*8.5);
  vec3 ink;
  if(place==1.){
   // Scorched lithograph. Keep the paper itself and the violet-grey keyline.
   ink=mix(vec3(.11,.085,.109),vec3(.935,.902,.827),smoothstep(.125,.926,l));
   ink=mix(ink,c,.082+.40*hot+.15*electric);
   float fibre=sin(dot(gl_FragCoord.xy,vec2(.834,.834)))*.011;
   ink+=fibre*(1.-lit);
   ink*=1.-contour*.42;
  }else{
   // Split the low end into blue-black walls and copper reflected light.
   float y=smoothstep(.09,1.07,l);
   vec3 cold=mix(vec3(.028,.046,.085),vec3(.51,.74,.86),y);
   vec3 ember=mix(vec3(.046,.028,.057),vec3(.56,.129,.074),smoothstep(.0,.69,y));
   ember=mix(ember,vec3(1.,.772,.392),smoothstep(.49,1.,y));
   float warm=place==2.?heat*.67:.45+.55*heat;
   ink=mix(cold,ember,warm);
   ink=mix(ink,c,clamp(.18+.35*lit+.57*hot+.39*electric+.15*backlight,0.,.89));
   ink*=1.-(place==2.?.21:.29)*contour;
  }
  float emission=step(.003,sun61.z)*backlight*heat;
  ink+=vec3(.138,.044,.002)*emission*(.17+.83*smoothstep(.06,.47,l));
  // The flash at contact is carried by ink edges, never a full-frame inversion.
  float imprint=impact>.5?.84:0.;
  vec3 mark=mix(vec3(.046,.012,.026),vec3(1.,.65,.285),smoothstep(.37,.47,l));
  ink=mix(ink,mark,imprint*(.21+.71*contour));
  return ink;
 }
 void main(){
  vec2 d=(v-center)*aspect61;
  float len=length(d);
  float force=step(0.,hit)*amp*(1.-smoothstep(.19,.97,hit));
  float wave=exp(-abs(len-max(hit,0.)*1.95)*38.)*force;
  vec2 u=clamp(mirage61(v)-normalize(d+vec2(.00001))*vec2(.016,.029)*wave,.0001,.9999);
  vec2 a=vec2(.003*energy61.w+.004*wave,0.)+wave*.012*(u-center);
  vec3 raw=texture2D(pic,u).rgb;
  raw.r=mix(raw.r,texture2D(pic,u+a).r,.48);
  raw.b=mix(raw.b,texture2D(pic,u-a).b,.52);
  vec3 deltaX=texture2D(pic,u+vec2(px.x,0.)).rgb-raw;
  vec3 deltaY=texture2D(pic,u+vec2(0.,px.y)).rgb-raw;
  float edge=smoothstep(.043,.40,max(length(deltaX),length(deltaY)));
  raw=trail62(pic,u,raw);
  vec3 color=grade61(raw,u,edge);
  color=irradiate61(color,u);
  color+=flare61(pic,u)*(place==1.?.22:.56);
  // A cold, compressed bow in front of an incandescent shock.
  color+=wave*vec3(.41,.22,.08)+force*vec3(.04,.11,.14)*exp(-abs(len-hit*1.95-.027)*138.);
  float grain=random61(gl_FragCoord.xy+floor(wind61.x*18.));
  color*=1.-.24*smoothstep(.36,.76,length(v-.5));
  color+=(grain-.5)*.049;
  color=mix(color,1.-.15*exp(-max(color-.85,vec3(0.))*6.66667),step(.85,color));
  gl_FragColor=vec4(color,1.);
 }
`;

export const heatedRibbons = /* glsl */ `
 varying vec2 v;
 uniform float clock,energy,slice;
 void main(){
  float z=v.y, x=v.x*2.-1.,t=clock*23.;
  float bend=.041*sin(z*13.+t)+.02*sin(z*46.-t);
  float offset=abs(x+bend);
  float width=(.121+.22*z)*(.96+.10*sin(z*26.-t*2.1));
  float razor=abs(offset-width*(.82+.11*sin(z*46.-t*.98)));
  float skin=exp(-razor*103.)+exp(-abs(razor-.05)*72.)*.25;
  float core=exp(-offset*12.);
  float line=exp(-abs(x+.10*sin(z*19.+t*.89)+.10*sin(z*11.-t))*55.);
  float stream=pow(.5+.5*cos(48.*z-t*3.+x*13.),3.);
  float power=smoothstep(0.,.025,z)*(1.-smoothstep(.92,1.,z))*energy;
  vec3 col=vec3(1.26,.13,.018)*exp(-offset*6.)+vec3(1.,.70,.13)*skin;
  col+=vec3(1.1,.78,.51)*core+vec3(.32,.77,.97)*line*.56;
  col*=.78+.22*stream;
  float a=(.38*core+.44*skin+.27*line+.078*exp(-offset*4.))*power;
  gl_FragColor=vec4(col,a*slice);
 }
`;

