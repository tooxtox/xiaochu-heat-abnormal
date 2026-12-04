// 场景主光表：每个场景主题的 key / bounce / shadow 色与光源横向位置。
// 人物打光（film.mjs 的 litCharacter）与插镜打光（v38_inserts.mjs）共用这一张表，
// 因此手和眼不再绕过场景光。
export const STAGE_LIGHT = {
  1: { key: '#BCDCD6', bounce: '#3D7770', shadow: '#101B29', sourceX: 980 },
  2: { key: '#ABD8CD', bounce: '#37746E', shadow: '#101C2A', sourceX: 930 },
  3: { key: '#F9CD9A', bounce: '#9B5649', shadow: '#251622', sourceX: 860 },
  4: { key: '#F3BC8A', bounce: '#9B503D', shadow: '#261720', sourceX: 960 },
  5: { key: '#FFB080', bounce: '#96383D', shadow: '#281420', sourceX: 1080 },
  6: { key: '#EDAA85', bounce: '#A35342', shadow: '#24141F', sourceX: 990 },
  7: { key: '#FFF1CC', bounce: '#A29E71', shadow: '#4A483D', sourceX: 1550 },
  8: { key: '#FFD19B', bounce: '#B13843', shadow: '#311525', sourceX: 960 },
  9: { key: '#F7A078', bounce: '#9A334A', shadow: '#231221', sourceX: 980 },
  10: { key: '#ABDAD0', bounce: '#326866', shadow: '#0C1A28', sourceX: 1390 },
};
