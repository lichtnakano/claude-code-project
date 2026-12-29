// 術式ごとの配信内容：状態の並び、奥に隠れた構造のうち収めるもの、目印の点。
// 見えている構造はすべて収める。奥の構造（腹膜や臓器を消したときに見える血管・尿管など）は、術野に関わるものだけを選ぶ。
const both = (...a) => a.flatMap((s) => [s + 'L', s + 'R']);
const TRUNK = ['aorta', 'ivc'], ILIAC = both('commonIliacArtery', 'commonIliacVein', 'externalIliacArtery', 'externalIliacVein'), PELVIC_WALL = both('psoas', 'iliacus', 'inguinalLig', 'inferiorEpigastricArtery', 'inferiorEpigastricVein');

export const PACKS = {
  chole: { states: ['rest', 'base', 'lift', 'cvs'], landmarks: { calot: 'calotTriangle', rouv: 'rouviereSulcus', plate: 'cysticPlate' },
    deep: [...TRUNK, 'commonHepaticDuct', 'commonBileDuct', 'portalVein', 'celiacTrunk', 'commonHepaticArtery', 'properHepaticArtery', 'gastroduodenalArtery', 'splenicArtery', 'splenicVein', 'leftGastricArtery', 'sma', 'smv', 'kidneyR', 'adrenalR'] },
  appe: { states: ['rest', 'base', 'open', 'fan'], landmarks: { apb: 'appendixBase' },
    deep: [...TRUNK, ...ILIAC, ...PELVIC_WALL, 'sma', 'smv', 'ileocolicArtery', 'appendicularArtery', 'rightColicArtery', 'rightColicVein', 'ureterR', 'testicularArteryR', 'testicularVeinR', 'vasR', 'kidneyR', 'bladder'] },
  tapp: { states: ['rest', 'base', 'open'], landmarks: {},
    deep: [...TRUNK, ...ILIAC, ...PELVIC_WALL, ...both('testicularArtery', 'testicularVein', 'vas', 'ureter'), 'bladder'] },
  sigm: { states: ['rest', 'base', 'open'], landmarks: {},
    deep: [...TRUNK, ...ILIAC, ...PELVIC_WALL, 'ima', 'imv', 'leftColicArtery', 'superiorRectalArtery', 'sigmoidArteries', 'sigmoidVeins', 'marginalArtery', ...both('ureter', 'testicularArtery', 'testicularVein'), 'kidneyL', 'bladder'] },
  tlh: { states: ['rest', 'base', 'lift', 'back', 'side'], landmarks: {},
    deep: [...TRUNK, ...ILIAC, ...PELVIC_WALL, ...both('ureter'), 'ima', 'superiorRectalArtery', 'bladder'] },
};
