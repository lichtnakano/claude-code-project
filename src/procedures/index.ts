// 術式の一覧
import type { Procedure } from '../types.ts';
import { appe } from './appe.ts';
import { chole } from './chole.ts';
import { tapp } from './tapp.ts';
import { tlh } from './tlh.ts';

export const PROCEDURES: readonly Procedure[] = [chole, appe, tapp, tlh];
