// 構造の一覧：識別子、日本語名、組織（テクスチャ）、表示の群、作図かどうか。
// 作図 = 元データ（Z-Anatomy、BodyParts3D）に形がなく、周囲の構造との位置関係から作った構造。
// 識別子は手順データ（src/procedures/）からも参照する。左右のある構造は末尾の L・R で区別する。

/** 表示の群（フリーモードの切り替え単位のもとになる） */
export const GROUPS = {
  wall: '腹壁', peritoneum: '腹膜', mesentery: '大網・間膜', liver: '肝臓', biliary: '胆嚢・胆管', bowel: '消化管', solid: '脾臓・膵臓',
  vessel: '血管', nerve: '神経', urinary: '尿路', genital: '生殖器', muscle: '筋・靱帯', areolar: '結合組織', tool: '器具', zone: '領域',
};

const D = true, rows = [];
/** V20 の名前（key または key|id）、識別子、日本語名、組織、群、作図、手前へ寄せて描く量（cm。下の面に埋もれやすい、薄い層と細い血管） */
const one = (v20, id, ja, tissue, group, drawn = false, lift = 0) => rows.push({ v20: [v20].flat(), id, ja, tissue, group, drawn, lift });
const both = (f) => { for (const s of ['L', 'R']) f(s, s === 'L' ? '左' : '右'); };

// 腹腔の臓器
one('liver', 'liver', '肝臓', 'liver', 'liver');
one('gb', 'gallbladder', '胆嚢', 'gallbladder', 'biliary');
one('stom', 'stomach', '胃', 'serosa', 'bowel');
one('duod', 'duodenum', '十二指腸', 'serosa', 'bowel');
one('si', 'smallBowel', '小腸', 'serosa', 'bowel', D);
one('colA', 'ascendingColon', '上行結腸・盲腸', 'serosa', 'bowel');
one('colT', 'transverseColon', '横行結腸', 'serosa', 'bowel');
one('colD', 'descendingColon', '下行結腸', 'serosa', 'bowel');
one('sig', 'sigmoidColon', 'S状結腸', 'serosa', 'bowel', D);
one('app', 'appendix', '虫垂', 'serosa', 'bowel', D);
one('tOm', 'taeniaLibera', '自由ひも', 'muscle', 'bowel', false, 0.03);
one('tMeso', 'taeniaOmental', '大網ひも', 'muscle', 'bowel', false, 0.03);
one('tFree', 'taeniaMesocolic', '間膜ひも', 'muscle', 'bowel', false, 0.03);
one('spleen', 'spleen', '脾臓', 'liver', 'solid');
one('panc', 'pancreas', '膵臓', 'fat', 'solid');

// 大網・間膜・靱帯
one('omen', 'omentum', '大網', 'fat', 'mesentery');
one('lomen', 'lesserOmentum', '肝胃間膜', 'fat', 'mesentery');
one('cov', 'hepatoduodenalLig', '肝十二指腸間膜', 'fat', 'mesentery', D);
one('hdl', 'hepatoduodenalLigCut', '肝十二指腸間膜', 'fat', 'mesentery', D);
one('teres', 'roundLigLiver', '肝円索', 'fat', 'mesentery', D);
one('falci', 'falciform', '肝鎌状間膜', 'peritoneum', 'mesentery', D);
one('mcol', 'transverseMesocolon', '横行結腸間膜', 'fat', 'mesentery');
one('mes', 'mesentery', '小腸間膜', 'fat', 'mesentery', D);
one('mapp', 'mesoappendix', '虫垂間膜', 'fat', 'mesentery', D);
one('msig', 'sigmoidMesocolon', 'S状結腸間膜', 'fat', 'mesentery', D);
one('epi', 'epiploicae', '腹膜垂', 'fat', 'mesentery', D);

// 腹壁・腹膜・深部の筋
one('wall', 'abdominalWall', '腹壁', 'peritoneum', 'wall', D);
one('ret', 'retroperitoneum', '後腹膜', 'peritoneum', 'peritoneum', D);
one('pv|surf0', 'pelvis', '骨盤の腹膜', 'peritoneum', 'peritoneum', D);
one('pv|surf1', 'pelvisOpen', '開いた腹膜の内側', 'areolar', 'peritoneum', D);
both((s, j) => { one('ps' + s, 'psoas' + s, j + '大腰筋', 'muscle', 'muscle'); one('il' + s, 'iliacus' + s, j + '腸骨筋', 'muscle', 'muscle'); one('ing' + s, 'inguinalLig' + s, j + '鼠径靱帯', 'areolar', 'muscle'); });

// 胆道と肝門部
one([], 'gallbladderBed', '胆嚢床', 'areolar', 'liver', D, 0.05);
one('cysd', 'cysticDuct', '胆嚢管', 'gallbladder', 'biliary', D);
one('chd', 'commonHepaticDuct', '総肝管', 'gallbladder', 'biliary', D);
one('bd', 'commonBileDuct', '総胆管', 'gallbladder', 'biliary', D);
one('cysa', 'cysticArtery', '胆嚢動脈', 'vessel', 'vessel', D);
one('cnode', 'cysticNode', '胆嚢管リンパ節', 'areolar', 'biliary', D);
one('pv', 'portalVein', '門脈', 'vessel', 'vessel', D);
one('celi', 'celiacTrunk', '腹腔動脈', 'vessel', 'vessel', D);
one('cha', 'commonHepaticArtery', '総肝動脈', 'vessel', 'vessel', D);
one('pha', 'properHepaticArtery', '固有肝動脈', 'vessel', 'vessel', D);
one('gda', 'gastroduodenalArtery', '胃十二指腸動脈', 'vessel', 'vessel', D);

// 大血管と腸間膜の血管
for (const [k, id, ja] of [['aorta', 'aorta', '腹部大動脈'], ['ivc', 'ivc', '下大静脈'], ['sma', 'sma', '上腸間膜動脈'], ['smv', 'smv', '上腸間膜静脈'], ['spa', 'splenicArtery', '脾動脈'], ['spv', 'splenicVein', '脾静脈'], ['lga', 'leftGastricArtery', '左胃動脈'],
  ['rgev', 'rightGastroepiploicVein', '右胃大網静脈'], ['lgev', 'leftGastroepiploicVein', '左胃大網静脈'], ['rca', 'rightColicArtery', '右結腸動脈'], ['rcv', 'rightColicVein', '右結腸静脈'], ['mca', 'middleColicArtery', '中結腸動脈'], ['mcv', 'middleColicVein', '中結腸静脈'], ['sgv', 'sigmoidVeins', 'S状結腸静脈']]) one(k, id, ja, 'vessel', 'vessel');
one(['ica', 'icaC', 'icaI'], 'ileocolicArtery', '回結腸動脈', 'vessel', 'vessel');
one('appA', 'appendicularArtery', '虫垂動脈', 'vessel', 'vessel', D, 0.06);
one(['ima', 'pvsl|xmi'], 'ima', '下腸間膜動脈（IMA）', 'vessel', 'vessel');
one(['imv', 'pvsl|xiw'], 'imv', '下腸間膜静脈（IMV）', 'vessel', 'vessel');
one(['lca', 'lcaA', 'lcaD', 'pv|xlc'], 'leftColicArtery', '左結腸動脈', 'vessel', 'vessel');
one(['sar', 'pvsl|xsr'], 'superiorRectalArtery', '上直腸動脈', 'vessel', 'vessel');
one(['sga', 'pv|xsa0', 'pv|xsa1', 'pv|xsa2', 'pv|xsa3'], 'sigmoidArteries', 'S状結腸動脈', 'vessel', 'vessel');
one(['marg', 'pv|xsm'], 'marginalArtery', '辺縁動脈', 'vessel', 'vessel');

// 骨盤の血管・神経・管。同じ構造が、腹膜の奥にある状態と、腹膜を開いて出した状態の両方で現れる
both((s, j) => {
  one(['cia' + s, 'pvsl|xci' + s], 'commonIliacArtery' + s, j + '総腸骨動脈', 'vessel', 'vessel');
  one('civ' + s, 'commonIliacVein' + s, j + '総腸骨静脈', 'vessel', 'vessel');
  one(['eia' + s, 'pvsl|xia' + s], 'externalIliacArtery' + s, j + '外腸骨動脈', 'vessel', 'vessel');
  one(['eiv' + s, 'pvsl|xiv' + s], 'externalIliacVein' + s, j + '外腸骨静脈', 'vessel', 'vessel');
  one(['iea' + s, 'pvsl|xea' + s], 'inferiorEpigastricArtery' + s, j + '下腹壁動脈', 'vessel', 'vessel');
  one(['iev' + s, 'pvsl|xev' + s], 'inferiorEpigastricVein' + s, j + '下腹壁静脈', 'vessel', 'vessel');
  one(['tesA' + s, 'pvsl|xta' + s, ...(s === 'L' ? ['pvsl|xga'] : [])], 'testicularArtery' + s, j + '精巣動脈', 'vessel', 'vessel');
  one(['tesV' + s, 'pvsl|xtv' + s, ...(s === 'L' ? ['pvsl|xgv'] : [])], 'testicularVein' + s, j + '精巣静脈', 'vessel', 'vessel');
  one(['ure' + s, 'pv|xur' + s, ...(s === 'L' ? ['pv|xus'] : [])], 'ureter' + s, j + '尿管', 'areolar', 'urinary');
  one(['dd' + s, 'pv|xvd' + s], 'vas' + s, j + '精管', 'areolar', 'genital');
  one('kid' + s, 'kidney' + s, j + '腎臓', 'liver', 'urinary'); one('adr' + s, 'adrenal' + s, j + '副腎', 'fat', 'urinary');
  // 腹膜越しに見える隆起
  one('pv|ure' + s, 'ureterRidge' + s, j + '尿管（腹膜越し）', 'peritoneum', 'peritoneum', D); one('pv|vas' + s, 'vasRidge' + s, j + '精管（腹膜越し）', 'peritoneum', 'peritoneum', D);
  one(['pv|iea' + s, 'pv|iev' + s], 'epigastricRidge' + s, j + '下腹壁動静脈（腹膜越し）', 'peritoneum', 'peritoneum', D); one(['pv|tesA' + s, 'pv|tesV' + s], 'gonadalRidge' + s, j + '精巣動静脈（腹膜越し）', 'peritoneum', 'peritoneum', D);
  one('pv|fim' + s, 'fimbria' + s, j + '卵管采', 'serosa', 'genital', D);
});
one('blad', 'bladder', '膀胱', 'peritoneum', 'urinary');
for (const [k, id, ja] of [['xii', 'internalIliacArteryR', '右内腸骨動脈'], ['xin', 'internalIliacVeinR', '右内腸骨静脈'], ['xum', 'umbilicalArteryR', '右臍動脈'], ['xut', 'uterineArteryR', '右子宮動脈'], ['xuv', 'uterineVeinR', '右子宮静脈'], ['xsv', 'superiorVesicalArteryR', '右上膀胱動脈'],
  ['xoa', 'obturatorArteryR', '右閉鎖動脈'], ['xov', 'obturatorVeinR', '右閉鎖静脈'], ['xoo', 'ovarianVesselsR', '右卵巣動静脈'], ['xcm', 'coronaMortisR', 'corona mortis']]) one(`pvsl|${k}R`, id, ja, 'vessel', 'vessel', D);
for (const [k, id, ja] of [['xobR', 'obturatorNerveR', '右閉鎖神経'], ['xggR', 'genitofemoralGenitalR', '陰部大腿神経 陰部枝'], ['xgfR', 'genitofemoralFemoralR', '陰部大腿神経 大腿枝'], ['xlnR', 'lateralFemoralCutaneousR', '外側大腿皮神経'], ['xfnR', 'femoralNerveR', '大腿神経'], ['xh8', 'hypogastricNerveL', '左下腹神経'], ['xh9', 'hypogastricNerveR', '右下腹神経']]) one('pv|' + k, id, ja, 'areolar', 'nerve', D);
one(['pv|xpp0', 'pv|xpp1', 'pv|xpp2', 'pv|xpp3', 'pv|xpp4', 'pv|xpp5'], 'superiorHypogastricPlexus', '上下腹神経叢', 'areolar', 'nerve', D);
one(['pv|xps0', 'pv|xps1', 'pv|xps2'], 'lumbarSplanchnicNerves', '腰内臓神経', 'areolar', 'nerve', D);
one(Array.from({ length: 33 }, (_, i) => 'pv|xar' + i), 'areolarFibres', '疎性結合組織', 'areolar', 'areolar', D);

// 器具と、鼠径部の領域
for (const [ja0, id, ja] of [['把持鉗子（胆嚢底部を頭側へ牽引）', 'graspFundus', '把持鉗子（胆嚢底部）'], ['把持鉗子（漏斗部を右・尾側へ牽引）', 'graspInfundibulum', '把持鉗子（漏斗部）'], ['把持鉗子（虫垂間膜を腹側・尾側へ牽引）', 'graspMesoappendix', '把持鉗子（虫垂間膜）'], ['把持鉗子（上直腸動脈の茎を腹側へ牽引）', 'graspRectalPedicle', '把持鉗子（上直腸動脈の茎）']]) one('grasp|' + ja0, id, ja, 'steel', 'tool', D);
both((s) => { one('over|doom' + s, 'zoneDoom' + s, 'triangle of doom', 'zone', 'zone', D); one('over|pain' + s, 'zonePain' + s, 'triangle of pain', 'zone', 'zone', D); one('over|hess' + s, 'zoneHesselbach' + s, 'Hesselbach三角', 'zone', 'zone', D); });

// 手順の作図（pipeline/steps/）。V20 にはない。組織の line は一定の明るさの線、mesh は網目のある半透明の布
for (const [id, ja, tissue, group, lift = 0] of [
  ['vaginalCuff', '腟断端', 'peritoneum', 'genital'],
  ['clip', 'クリップ', 'steel', 'tool'], ['ligature', '結紮糸', 'steel', 'tool'], ['suture', '縫合糸', 'steel', 'tool'], ['tack', '固定具', 'steel', 'tool'], ['prosthesis', 'メッシュ', 'mesh', 'tool', 0.04],
  ['safetyLine', 'R4U 線', 'line', 'zone', 0.12], ['incisionLine', '切開線', 'line', 'zone', 0.12], ['divisionLine', '切離線', 'line', 'zone', 0.12],
]) one([], id, ja, tissue, group, D, lift);

export const STRUCTURES = rows;

/** 名札で指す目印。形のある構造ではなく、面の上の 1 点 */
export const LANDMARKS = { calotTriangle: 'Calot三角', rouviereSulcus: 'Rouvière溝', segment4Base: 'S4 基部', cysticPlate: '胆嚢板', appendixBase: '虫垂根部', appendixTip: '虫垂先端', appendixStump: '虫垂断端', terminalIleum: '回腸末端' };

/** 骨盤の面（pelvis・pelvisOpen）の部分：V20 の標識 → 識別子、日本語名。1 枚の面の頂点に付いた標識で区別する */
export const PARTS = {};
const part = (keys, id, ja) => { for (const k of [keys].flat()) PARTS[k] = { id, ja }; };

/** 腹膜を開くと現れる部分 */
const OPENED = new Set(), opened = (keys, id, ja) => { part(keys, id, ja); OPENED.add(id); };

const PART_TISSUE = {
  rectusMuscle: 'muscle', transversalisFascia: 'muscle', hesselbach: 'muscle', iliopsoas: 'muscle', obturatorInternus: 'muscle', levatorAni: 'muscle',
  uterus: 'serosa', cervix: 'serosa', tubeL: 'serosa', tubeR: 'serosa', rectum: 'serosa',
};
/** 骨盤の面の部分のうち、腹膜とは別の群に入れるもの（フリーモードの表示の切り替えで使う） */
const PART_GROUP = {
  muscle: ['rectusMuscle', 'transversalisFascia', 'hesselbach', 'iliopsoas', 'obturatorInternus', 'levatorAni', 'iliopubicTract', 'cooperLig', 'pubicRamus', 'deepRing', 'femoralRing', 'lumbosacralDisc', 'presacralFascia'],
  genital: ['uterus', 'cervix', 'tubeL', 'tubeR', 'ovaryL', 'ovaryR', 'ovarianLigL', 'ovarianLigR', 'roundLigL', 'roundLigR', 'ipLigL', 'ipLigR', 'uterosacralLigL', 'uterosacralLigR', 'cardinalLig'],
  bowel: ['rectum'], urinary: ['bladderDome'], mesentery: ['sigmoidRoot', 'mesocolonDorsal', 'mesocolonMedial', 'mesocolonEdge'],
  areolar: ['preperitonealFat', 'retzius', 'pararectalSpace', 'paravesicalSpace', 'sidewallFat', 'retroperitonealAreolar', 'retroperitonealFascia', 'aortaUnderFascia', 'commonIliacArteryUnderFascia', 'commonIliacVeinUnderFascia', 'externalIliacArteryUnderFascia', 'psoasUnderFascia', 'dissectionEdge'],
};
export const groupOfPart = (id) => Object.keys(PART_GROUP).find((g) => PART_GROUP[g].includes(id)) ?? 'peritoneum';

/** 骨盤の面の部分を、どの組織のテクスチャで描くか。決めていない部分は、ふだん見える所が腹膜、開くと現れる所が疎性結合組織 */
export const tissueOfPart = (id) => PART_TISSUE[id] ?? (OPENED.has(id) ? 'areolar' : 'peritoneum');

/** 筋線維の走る向き（外側、腹側、尾側）。右半身では外側の符号が反対になる */
export const GRAIN = {
  rectusMuscle: [0, 0, 1], transversalisFascia: [-0.9, 0.1, 0.4], hesselbach: [-0.9, 0.1, 0.4], iliopsoas: [0.35, 0.3, 0.9], obturatorInternus: [0.1, -0.9, 0.3], levatorAni: [-0.5, -0.8, 0.3],
  psoasL: [0.35, 0.3, 0.9], psoasR: [0.35, 0.3, 0.9], iliacusL: [-0.5, 0.2, 0.85], iliacusR: [-0.5, 0.2, 0.85],
};

/** 血管のほかに、長軸をテクスチャの横方向に合わせる構造（管と、縦走する筋） */
export const LONG = new Set(['taeniaLibera', 'taeniaOmental', 'taeniaMesocolic', 'ureterL', 'ureterR', 'vasL', 'vasR', 'cysticDuct', 'commonHepaticDuct', 'commonBileDuct', 'inguinalLigL', 'inguinalLigR']);

/** 色の補正。V20 の色が実写と離れていた構造（内鼠径輪は黒く抜けて見えていた）を、ここに書いた色（画面の値、中央値）へ寄せる。4 つ目の値は、残す明暗の割合。血管は、静脈の青みと動脈の黄みを弱める割合で書く */
export const TONE = { uterus: [206, 134, 124], cervix: [207, 148, 134], tubeL: [203, 134, 122], tubeR: [203, 134, 122], ovaryL: [214, 190, 174], ovaryR: [214, 190, 174], deepRing: [118, 68, 56, 0.3], retroperitonealFascia: [198, 142, 116], dissectionEdge: [184, 134, 108], psoasUnderFascia: [194, 137, 112] };
export const VEIN = [1.34, 0.97, 0.9], ARTERY = [0.98, 1.04, 1.24];
part('wall', 'anteriorWall', '前腹壁の腹膜'); part('ret', 'posteriorPeritoneum', '後腹膜'); part('psoas', 'psoasPeritoneum', '腸腰筋（腹膜越し）'); part(['prom', 'prm'], 'promontory', '岬角'); part('side', 'pelvicSidewall', '骨盤側壁');
part('pvf', 'paravesicalFossa', '膀胱傍窩'); part('prf', 'pararectalFossa', '直腸傍窩'); part(['blad', 'blad2'], 'bladderDome', '膀胱'); part('tvf', 'transverseVesicalFold', '膀胱横ひだ'); part('svf', 'supravesicalFossa', '膀胱上窩'); part('mif', 'medialInguinalFossa', '内側鼠径窩'); part('lif', 'lateralInguinalFossa', '外側鼠径窩');
part('median', 'medianFold', '正中臍ひだ'); part('rect', 'rectum', '直腸'); part('rvp', 'rectovesicalPouch', '直腸膀胱窩'); part('pod', 'douglasPouch', 'ダグラス窩'); part('vup', 'vesicouterinePouch', '膀胱子宮窩'); part(['uter', 'fund'], 'uterus', '子宮'); part('cerv', 'cervix', '子宮頸部'); part('bowel', 'sigmoidRoot', 'S状結腸間膜の根部');
for (const [s, j] of [['L', '左'], ['R', '右']]) {
  part('lat' + s, 'lateralFold' + s, j + '外側臍ひだ'); part('medial' + s, 'medialFold' + s, j + '内側臍ひだ'); part('ure' + s, 'ureterFold' + s, j + '尿管（腹膜越し）'); part('gon' + s, 'gonadalFold' + s, j + '精巣動静脈（腹膜越し）'); part('vas' + s, 'vasFold' + s, j + '精管（腹膜越し）'); part('ring' + s, 'deepRingPeritoneum' + s, j + '内鼠径輪');
  part('eia' + s, 'iliacArteryFold' + s, j + '外腸骨動脈（腹膜越し）'); part('eiv' + s, 'iliacVeinFold' + s, j + '外腸骨静脈（腹膜越し）'); part('iia' + s, 'internalIliacFold' + s, j + '内腸骨動脈（腹膜越し）'); part('sgf' + s, 'sacrogenitalFold' + s, j + '直腸膀胱ひだ');
  part(['tube' + s, 'ampu' + s], 'tube' + s, j + '卵管'); part('ov' + s, 'ovary' + s, j + '卵巣'); part('ovl' + s, 'ovarianLig' + s, j + '固有卵巣索'); part('rl' + s, 'roundLig' + s, j + '子宮円索'); part('ip' + s, 'ipLig' + s, j + '卵巣提索'); part('usl' + s, 'uterosacralLig' + s, j + '仙骨子宮靱帯'); part('bl' + s, 'broadLig' + s, j + '子宮広間膜'); part('ovf' + s, 'ovarianFossa' + s, j + '卵巣窩');
}
opened('tfas', 'transversalisFascia', '横筋筋膜'); opened('rabd', 'rectusMuscle', '腹直筋'); opened('hesm', 'hesselbach', 'Hesselbach三角'); opened('coop', 'cooperLig', 'Cooper靱帯'); opened('pubb', 'pubicRamus', '恥骨上枝'); opened('iptr', 'iliopubicTract', '腸恥靱帯'); opened('psfa', 'iliopsoas', '腸腰筋'); opened('obin', 'obturatorInternus', '内閉鎖筋'); opened('drng', 'deepRing', '内鼠径輪'); opened('frng', 'femoralRing', '大腿輪');
opened('retz', 'retzius', 'Retzius腔'); opened('pfat', 'preperitonealFat', '腹膜前脂肪'); opened('flap', 'peritonealFlap', '翻転した腹膜'); opened('cute', 'peritonealEdge', '腹膜の切開縁'); opened('cute|msl', 'mesocolonEdge', 'S状結腸間膜の切開縁');      // V20 にはない標識。切開縁のうち間膜の側を、pipeline/steps/sigm.mjs で分ける
opened('card', 'cardinalLig', '基靱帯'); opened('prsp', 'pararectalSpace', '直腸側腔'); opened('pvsp', 'paravesicalSpace', '膀胱側腔'); opened('sfat', 'sidewallFat', '骨盤側壁の脂肪'); opened('mleaf', 'broadLigPosterior', '広間膜後葉'); opened('levt', 'levatorAni', '肛門挙筋'); opened('psac', 'presacralFascia', '仙骨前筋膜'); opened('disc', 'lumbosacralDisc', '椎間板（L5/S1）'); opened('afat', 'retroperitonealAreolar', '腹膜後の疎性結合組織');
opened('rpf', 'retroperitonealFascia', '後腹膜下筋膜'); opened('mrf', 'mesocolonDorsal', '結腸間膜の背側面'); opened('msl', 'mesocolonMedial', 'S状結腸間膜（内側）'); opened('aob', 'aortaUnderFascia', '腹部大動脈（筋膜の下）'); opened('cal', 'commonIliacArteryUnderFascia', '左総腸骨動脈（筋膜の下）'); opened('cvl', 'commonIliacVeinUnderFascia', '左総腸骨静脈（筋膜の下）'); opened('eal', 'externalIliacArteryUnderFascia', '左外腸骨動脈（筋膜の下）'); opened('pml', 'psoasUnderFascia', '左大腰筋（筋膜の下）'); opened('crc', 'dissectionEdge', '剥離の外側端');
