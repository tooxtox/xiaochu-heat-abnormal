// V43 建模补强总入口：按场地分发到各组的补强模块。
// 每个模块只负责自己的场地，模块之间互不修改。
import { dress as dress1 } from './v43_dress_1.mjs';
import { dress as dress2 } from './v43_dress_2.mjs';
import { dress as dress3 } from './v43_dress_3.mjs';
import { dress as dress4 } from './v43_dress_4.mjs';
import { dress as dress5 } from './v43_dress_5.mjs';
import { dress as dress6 } from './v43_dress_6.mjs';
import { dress as dressRef } from './v43_dress_ref.mjs';

const groups = [dressRef, dress1, dress2, dress3, dress4, dress5, dress6];

export function dressV43Scene(scene, context) {
  for (const dress of groups) dress(scene, context);
}
