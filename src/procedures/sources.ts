// 手順の名称・順序・注意点の根拠にした文献。DOI と書誌は PubMed で確かめた
export const SOURCES = {
  // 胆嚢摘出術
  '10.1002/jhbp.517': 'Wakabayashi G, et al. J Hepatobiliary Pancreat Sci 2018;25(1):73–86',
  '10.1016/j.jamcollsurg.2010.02.053': 'Strasberg SM, Brunt LM. J Am Coll Surg 2010;211(1):132–138',
  '10.1016/j.sopen.2022.08.003': 'Fisher AT, et al. Surg Open Sci 2022;10:116–134',
  '10.4240/wjgs.v11.i2.62': 'Gupta V, Jain G. World J Gastrointest Surg 2019;11(2):62–84',
  '10.1002/jhbp.382': 'Honda G, et al. J Hepatobiliary Pancreat Sci 2016;23(9):E14–E19',
  '10.1002/ca.23605': 'Cheruiyot I, et al. Clin Anat 2021;34(4):556–564',
  '10.1007/s00276-015-1600-y': 'Andall RG, et al. Surg Radiol Anat 2016;38(5):529–539',
  // 虫垂切除術
  '10.1016/j.sopen.2021.08.001': 'Bessoff KE, et al. Surg Open Sci 2021;6:29–39',
  '10.1186/s13017-020-00306-3': 'Di Saverio S, et al. World J Emerg Surg 2020;15(1):27',
  '10.1016/j.amjsurg.2011.04.009': 'Subramanian A, Liang MK. Am J Surg 2012;203(4):503–507',
  '10.1007/s00268-019-05101-z': 'Manatakis DK, et al. World J Surg 2019;43(11):2756–2761',
  // 鼠径ヘルニア修復術（TAPP）
  '10.1590/0102-672020180001e1426': 'Furtado M, et al. Arq Bras Cir Dig 2019;32(1):e1426',
  '10.1007/s10029-017-1668-x': 'HerniaSurge Group. Hernia 2018;22(1):1–165',
  '10.1097/SLA.0000000000002104': 'Daes J, Felix E. Ann Surg 2017;266(1):e1–e2',
  '10.3389/jaws.2026.16223': 'Mitura K, et al. J Abdom Wall Surg 2026;5:16223',
  '10.1016/j.injury.2017.12.007': 'Sanna B, et al. Injury 2018;49(2):302–308',
  '10.1007/s10029-015-1396-z': 'Reinpold W, et al. Hernia 2015;19(4):539–548',
  '10.1007/s10029-015-1444-8': 'Ates M, et al. Hernia 2016;20(5):659–665',
  '10.1007/s10029-014-1301-1': 'Köhler G, et al. Hernia 2015;19(3):389–394',
  // 子宮全摘術
  '10.3390/diagnostics15141736': 'Lampé R, et al. Diagnostics 2025;15(14):1736',
  '10.1016/j.jmig.2019.06.001': 'Gueli Alletti S, et al. J Minim Invasive Gynecol 2020;27(1):22–23',
  '10.1371/journal.pone.0190580': 'Knight S, et al. PLoS One 2018;13(1):e0190580',
  '10.1007/s00464-025-12339-3': 'Nyangoh Timoh K, et al. Surg Endosc 2026;40(1):541–552',
  '10.24875/CIRU.20000845': 'Villegas-Echeverri JD, et al. Cir Cir 2021;89(5):624–631',
  '10.1067/mob.2001.110296': 'Hurd WW, et al. Am J Obstet Gynecol 2001;184(3):336–339',
  '10.1016/j.jmig.2022.04.007': 'Magrina JF, et al. J Minim Invasive Gynecol 2022;29(7):879–883',
  '10.1016/j.jmig.2018.05.023': 'Jan H, Ghai V. J Minim Invasive Gynecol 2019;26(3):401',
  '10.1016/j.ajog.2018.01.029': 'Uccella S, et al. Am J Obstet Gynecol 2018;218(5):500.e1–500.e13',
} as const;
export type SourceId = keyof typeof SOURCES;
