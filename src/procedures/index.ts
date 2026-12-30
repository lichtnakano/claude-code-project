// 術式の一覧
import type { Frame, Procedure, View } from '../types.ts';
import { appe } from './appe.ts';
import { chole } from './chole.ts';
import { sigm } from './sigm.ts';
import { tapp } from './tapp.ts';
import { tlh } from './tlh.ts';

export const PROCEDURES: readonly Procedure[] = [chole, appe, tapp, sigm, tlh];

/** 画面の短い辺が見込む角度（度） */
const FOV = 70;

/** 規定視野を、画面の向きに合わせて内視鏡の位置と向きに直す */
export function viewOf(frame: Frame, tall: boolean): View {
  const { eye, at, up = [0, 1, 0] } = (tall ? frame.tall : undefined) ?? frame, dir = at.map((v, k) => v - eye[k]!) as [number, number, number];
  return { eye, dir, up, fov: FOV };
}
