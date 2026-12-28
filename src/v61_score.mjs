// V61 · 熔断. The thermal inertia of the set and the receiver's recovery have
// different clocks. Cue values are art direction, never a temperature reading.
const sat = x => Math.max(0, Math.min(1, x));
const smooth = x => (x = sat(x), x*x*(3-2*x));
const mix = (a,b,t) => a+(b-a)*t;
const curve = [
 // seconds, stored heat, signal susceptibility, incandescent atmosphere
 [0,.58,0,.40], [2.74,.43,0,.27], [2.75,.01,.04,0],
 [6.5,.06,.09,0], [9.12,.27,.21,.16], [12.8,.31,.12,.17],
 [13.4,.05,.10,0], [21.2,.10,.14,0], [23.67,.24,.20,.02], [24.12,.08,.04,0],
 [24.26,.42,.64,.21], [27.5,.59,.71,.42], [28.2,.66,.58,.52],
 [30,.47,.48,.22], [34.88,.63,.70,.43], [39,.54,.63,.32],
 [42,.72,.58,.63], [45.68,.82,.72,.80], [46.58,.47,.03,.21],
 [46.7,.88,.85,.75], [50,.72,.70,.47], [54.2,.77,.64,.58],
 [55.75,.33,.25,.12], [58.46,.72,.49,.42], [59.06,.83,.66,.69],
 [61.32,.44,.49,.29], [62.46,.68,.51,.44], [64.78,.78,.55,.73],
 [64.82,.41,.39,.23], [66.5,.76,.62,.58], [67.22,.94,.71,.81],
 [68.08,.72,.37,.61], [68.8,.47,.04,.27], [68.96,.92,.81,.80],
 [72.6,.75,.67,.61], [75.3,.64,.61,.46], [79.48,.82,.78,.68],
 [81.2,.45,.55,.23], [84.73,.66,.75,.41], [88.32,.87,.84,.82],
 [90.20,.90,.61,.83], [90.22,0,.01,0],
 [105.4,0,0,0], [111.3,.13,.05,0], [112.73,.24,.02,0],
 [114.9,.15,.44,.06], [117.4,.43,.64,.27], [118.08,.33,.44,.25],
 [122.9,.47,.68,.31], [124,.18,.35,.05], [128.45,.25,.55,.17],
 [131.77,.68,.62,.44], [132.61,.84,.69,.70], [134.24,.49,.50,.29],
 [134.6,.02,.02,0], [139,.06,.11,0], [145.2,.14,.21,.02],
 [151.8,.24,.35,.05], [152.80,.11,.18,0], [156.36,.52,.45,.28],
 [157.25,.86,.77,.72], [159.43,.63,.48,.48], [159.48,.22,.20,.06],
 [164.9,.45,.43,.18], [166.89,.34,.30,.14], [167.95,.035,.025,0],
 [172,.065,.04,0], [180,.18,.18,.045], [183.8,.32,.24,.10],
 [185,.08,.045,0], [188.8,.28,.15,.08],
 [189.2,.37,.36,.18], [191.61,.76,.64,.46], [192.3,.88,.76,.66],
 [193.52,.67,.53,.47], [193.58,.19,.41,.08], [195.86,.32,.66,.22],
 [197.9,.23,.46,.10], [199.38,.46,.68,.25], [199.47,.81,.75,.66],
 [202.4,.88,.85,.78], [204.85,.69,.70,.59], [208.17,.92,.88,.79],
 [210,.83,.78,.72], [212.55,.95,.86,.91], [212.74,.55,.47,.47],
 [213.9,.84,.71,.66], [214.55,.98,.83,.86], [214.88,1,.60,1],
 [215.35,1,.99,.99], [216.22,.93,.88,.94], [216.25,.57,.52,.43],
 [217.63,.72,.62,.52], [218.47,.89,.84,.80], [218.79,1,.41,1],
 [219.15,1,1,1], [220.7,1,.84,1], [222.08,.90,.78,.96],
 [223.19,.93,.93,.84], [226.2,.82,.75,.88], [228.64,.97,.92,.94],
 [230.97,1,.98,1], [231.48,1,.99,.92], [231.69,.08,.02,.04],
 [232.19,.10,.04,.04], [232.23,.42,.06,.34], [234.65,.29,.05,.22],
 [236.84,.16,.01,.08], [236.87,.015,0,0], [238,0,0,0], [243,0,0,0],
];

function upperBound(rows, t, key) {
 let a=0,b=rows.length;
 while(a<b){const m=(a+b)>>>1; if(rows[m][key]<=t)a=m+1;else b=m}
 return a;
}

// Strike 2 and strike 3 are deliberately different, despite using the same lens.
// The impulse reaches each facade when the z-front passes it.
const ruptures = [27.55,58.47,66.54,131.82,156.40,191.68,214.90,218.83,231.35];

export function thermalAt(t, rhythm, glitch = true) {
 const i=Math.max(1,Math.min(curve.length-1,upperBound(curve,t,0)));
 const a=curve[i-1],b=curve[i],p=smooth((t-a[0])/(b[0]-a[0]));
 const stored=mix(a[1],b[1],p), sensitivity=mix(a[2],b[2],p), ash=mix(a[3],b[3],p);
 const frame=t*60+1e-6;
 const hits=rhythm.hits, onsets=rhythm.onsets;
 const h=hits[upperBound(hits,frame,'frame60')-1];
 const lowAge=h?(frame-h.frame60)/60:20;
 const pulse=h?Math.exp(-lowAge*10.8)*(.20+.80*h.low)*(.45+.55*h.strength):0;
 // Keep peaks distinct even when a quieter onset succeeds a hit in the same bar.
 let spark=0, seed=0, age=30;
 for(let j=upperBound(onsets,frame,'frame60')-1;j>=0;j--){
  const k=onsets[j],lag=(frame-k.frame60)/60;
  if(lag>.23)break;
  const e=smooth((k.high-.21)/.56)*(.43+.57*k.strength)*Math.exp(-lag*15.6);
  if(e>spark){spark=e;seed=k.frame60;age=lag}
 }
 if(h && pulse*.62>spark){seed=h.frame60;age=lowAge;spark=pulse*.62}
 let shock=0;
 for(const peak of ruptures){
  const delta=t-peak;
  if(delta<-.001||delta>1.62)continue;
  shock=Math.exp(-delta*3.05);
  if(shock>spark){seed=Math.round(peak*60);age=Math.max(0,delta);spark=shock}
 }
 // The low-energy breaks close the receiver briefly while the set is still hot.
 const stop=rhythm.stops.find(s=>t>=s.from&&t<s.to);
 const hold=stop?smooth((t-stop.from)/.11)*smooth((stop.to-t)/.08):0;
 const heat=sat(stored*(1+.066*pulse)+shock*.046);
 const fault=glitch?sat(sensitivity*(spark*1.43+.08)*(1-hold)):0;
 const corona=sat(heat*1.26-.045+.08*pulse*heat);
 return {heat,pulse:sat(pulse),ash,fault,seed,age,corona,shock:sat(shock),hold};
}
