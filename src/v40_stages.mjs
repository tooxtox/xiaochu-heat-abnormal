import { createControlRotunda, createRelayGallery } from './v40_station_3d.mjs';

const names = [
  '观测所圆厅', '原观测走廊', '热交换筒阵', '消除环门', '弯月声学阵列', '挤压谷',
  '燃旗货运高架', '干涉天线场', '倾覆船坞', '黑星外观测台', '坍落的钟廊',
  '沙下年代地基', '垂直终端井', '远星观测栈道', '记忆采光中庭', '结晶堤坝',
  '祈愿秤室', '闭锁声闸', '潮汐高架渠', '蚀星蓄水池', '信号分层机房',
  '回路换轨场', '泡沫港湾', '燕影悬架', '名誉交易厅', '黑星光学井',
  '断开的双桥', '热异常竖井', '重力断层', '弯月回声庭', '逼近的防波堤',
  '黑星触地广场', '末讯码头', '停机舱',
];

// Keep the original observatory corridor, star exterior, and impact sequence once each.
const originalRoom = {2:'corridor', 10:'star', 32:'impact'};

export function prepareV40Stages(data, frontRooms, middleRooms, finalRooms) {
  const custom = {1:createControlRotunda, ...frontRooms, ...middleRooms, ...finalRooms};
  const relayCut = data.shots.shots.find(shot=>shot.id===3006);
  if (!relayCut) throw Error('V40 找不到原剪辑的继电厅入口。');
  const factories = { 'relay-gallery':createRelayGallery };
  const stages = [];
  for (const [index, cue] of data.cues.scenes.entries()) {
    const end = data.cues.scenes[index+1]?.start ?? data.config.duration;
    const room = originalRoom[cue.segment] ?? `rebuild-${cue.segment}`;
    if (!originalRoom[cue.segment]) {
      const factory = custom[cue.segment];
      if (typeof factory !== 'function') throw Error(`V40 场景 ${cue.segment} 缺少三维布景。`);
      factories[room] = factory;
    }
    const stage = { ...cue, room, end, title:names[cue.segment-1] };
    if (cue.segment===2) {
      if (relayCut.start<=cue.start || relayCut.start>=end) throw Error('继电厅入口超出原场景段。');
      stages.push({...stage,end:relayCut.start});
      stages.push({...stage,room:'relay-gallery',start:relayCut.start,title:'退信继电厅'});
    } else stages.push(stage);
  }
  if (new Set(stages.map(stage=>stage.room)).size!==stages.length ||
      new Set(Object.values(factories)).size!==Object.keys(factories).length) {
    throw Error('V40 时间轴存在重复使用的三维布景。');
  }
  return { stages, factories };
}

export function v40StageAt(stages,t) {
  for(let i=stages.length-1;i>=0;i--) if(t+1e-8>=stages[i].start) return stages[i];
  return stages[0];
}

// City ink, close-ups, and establishing shots all resolve to the actual time
// segment, even when a rapid insert still carries an older thematic scene ID.
export function routeV40Space(draw, stages) {
  if (!draw) throw Error('V40 预览与导出需要 WebGL 2。');
  function routed(ctx, which, t, shot, music, cue, cityInk) {
    const stage=v40StageAt(stages,t);
    const visible=draw(ctx,stage.room,t,shot,music,{...stage,id:cue?.id??stage.id},cityInk);
    routed.subject=draw.subject;
    routed.star=draw.star;
    routed.characterLight=draw.characterLight;
    routed.stage=visible?stage:null;
    if (!visible) throw Error(`V40 的 ${stage.title} 无法绘制，请检查 WebGL 2。`);
    return true;
  }
  return routed;
}
