import type { UnlockCondition } from '../engine/types';

/**
 * S19《棱彩音乐盛典》全部 32 个需要局内解锁的弈子条件映射表
 * key 为中文 displayName（与 s19Data.json 中的 champion.name 一致）
 */
export const UNLOCK_CONDITIONS: Record<string, UnlockCondition> = {
  // 1费 (1)
  可酷伯: {
    name: '可酷伯',
    condition: '上场1名携带1件装备的2星【吉格斯】',
    minLevel: 1,
    difficulty: 'easy',
  },
  // 2费 (5)
  艾希: {
    name: '艾希',
    condition: '上场1名携带2件装备的【海之歌】弈子',
    minLevel: 1,
    difficulty: 'easy',
  },
  璐璐: {
    name: '璐璐',
    condition: '激活【高能流行】时，该羁绊弈子累计施放10次技能',
    minLevel: 1,
    difficulty: 'easy',
  },
  莎弥拉: {
    name: '莎弥拉',
    condition: '上场1名携带2件装备的【古典乐/非主流/花式射手】弈子',
    minLevel: 1,
    difficulty: 'easy',
  },
  萨勒芬妮: {
    name: '萨勒芬妮',
    condition: '在2阶段选秀前刷新商店4次',
    minLevel: 1,
    difficulty: 'hard',
  },
  崔丝塔娜: {
    name: '崔丝塔娜',
    condition: '激活【高能流行】期间累计取得5次击杀',
    minLevel: 1,
    difficulty: 'easy',
  },
  // 3费 (2)
  伊芙琳: {
    name: '伊芙琳',
    condition: '上场3名不同的【K/DA】或【非主流】弈子',
    minLevel: 1,
    difficulty: 'easy',
  },
  提伯斯: {
    name: '提伯斯',
    condition: '上场1名携带1件装备的2星【安妮】',
    minLevel: 1,
    difficulty: 'easy',
  },
  // 4费 (9)
  阿利斯塔: {
    name: '阿利斯塔',
    condition: '达到7级，给1名术师或射手装备【锁子甲】',
    minLevel: 7,
    difficulty: 'hard',
  },
  拉露恩: {
    name: '拉露恩',
    condition: '达到7级，上场4名不同的【心之钢】或【天才】弈子',
    minLevel: 7,
    difficulty: 'medium',
  },
  金克丝: {
    name: '金克丝',
    condition: '达到7级，给1名【离子火花】或【音乐制作人】弈子装备3件装备',
    minLevel: 7,
    difficulty: 'easy',
  },
  凯尔: {
    name: '凯尔',
    condition: '达到7级，上场4名不同的【五杀乐队】或【迅击鼓手】弈子',
    minLevel: 7,
    difficulty: 'medium',
  },
  锤石: {
    name: '锤石',
    condition: '【古典乐】使敌人累计陷入魅惑状态275秒',
    minLevel: 1,
    difficulty: 'hard',
  },
  薇恩: {
    name: '薇恩',
    condition: '达到7级，场上【摇滚恶魔】或【花式射手】不同弈子星级总和达5星',
    minLevel: 7,
    difficulty: 'medium',
  },
  孙悟空: {
    name: '孙悟空',
    condition: '上场【霞】期间，己方队伍累计造成25000点伤害',
    minLevel: 1,
    difficulty: 'hard',
  },
  亚索: {
    name: '亚索',
    condition: '达到7级，场上【真实伤害】或【舞者】不同弈子星级总和达7星',
    minLevel: 7,
    difficulty: 'hard',
  },
  扎克: {
    name: '扎克',
    condition: '达到7级，上场5名不同的【海之歌】或【主宰】弈子',
    minLevel: 7,
    difficulty: 'hard',
  },
  // 5费 (11)
  阿卡丽: {
    name: '阿卡丽',
    condition: '场上【K/DA】不同弈子星级总和达12星（与真伤阿卡丽互斥）',
    minLevel: 1,
    difficulty: 'hard',
  },
  '阿卡丽（真实伤害）': {
    name: '阿卡丽（真实伤害）',
    condition: '累计获得320【真实伤害】赏金（与K/DA阿卡丽互斥）',
    minLevel: 1,
    difficulty: 'hard',
  },
  厄斐琉斯: {
    name: '厄斐琉斯',
    condition: '上场1名2星【拉露恩】或2星【永恩】',
    minLevel: 1,
    difficulty: 'hard',
  },
  格温: {
    name: '格温',
    condition: '【离子火花】粉丝欢呼累计达到250次',
    minLevel: 1,
    difficulty: 'hard',
  },
  迦娜: {
    name: '迦娜',
    condition: '上场【霞】期间，累计获得25金币利息',
    minLevel: 1,
    difficulty: 'hard',
  },
  李青: {
    name: '李青',
    condition: '上场【霞】期间，累计对玩家造成40点伤害',
    minLevel: 1,
    difficulty: 'hard',
  },
  莫德凯撒: {
    name: '莫德凯撒',
    condition: '场上【五杀乐队】不同弈子星级总和达9星',
    minLevel: 1,
    difficulty: 'hard',
  },
  派克: {
    name: '派克',
    condition: '达到7级，在战斗结束时持有85金币及以上',
    minLevel: 7,
    difficulty: 'hard',
  },
  塔莉垭: {
    name: '塔莉垭',
    condition: '战斗开始时，每个费用的弈子各至少有1名站在【海之歌】格子上',
    minLevel: 1,
    difficulty: 'hard',
  },
  提莫: {
    name: '提莫',
    condition: '累计收集900【高能流行】热度值',
    minLevel: 1,
    difficulty: 'hard',
  },
  弗拉基米尔: {
    name: '弗拉基米尔',
    condition: '达到8级，战斗开始时前两排仅放置1名弈子',
    minLevel: 8,
    difficulty: 'hard',
  },
  // 7费 (4)
  纳什男爵: {
    name: '纳什男爵',
    condition: '收集【作曲家】全部5种神秘乐器且【玛尔扎哈】累计造成60000伤害（占2人口）',
    minLevel: 1,
    difficulty: 'hard',
    slots: 2,
  },
  洛: {
    name: '洛',
    condition: '达到8级，取得4连胜或3连败',
    minLevel: 8,
    difficulty: 'hard',
  },
  史密奇: {
    name: '史密奇',
    condition: '达到9级，同时激活9个及以上的非单人羁绊',
    minLevel: 9,
    difficulty: 'target',
  },
  娑娜: {
    name: '娑娜',
    condition: '达到10级，且【合奏】弈子在玩家对战中累计灵光一闪达到20次',
    minLevel: 10,
    difficulty: 'target',
  },
};

export interface CollabPreset {
  id: string;
  label: string;
  tag: string;
  desc: string;
  names: string[];
}

export const PIVOT_84_CARRIES: { name: string; dmg: 'ad' | 'ap' }[] = [
  { name: '金克丝', dmg: 'ad' },
  { name: '霞', dmg: 'ad' },
  { name: '永恩', dmg: 'ad' },
  { name: '烬', dmg: 'ad' },
  { name: '阿狸', dmg: 'ap' },
  { name: '梅尔', dmg: 'ap' },
  { name: '阿萝拉', dmg: 'ap' },
  { name: '悠米', dmg: 'ap' },
];

export const COLLAB_PRESETS: CollabPreset[] = [
  {
    id: 'preset-1',
    label: '组合 1 · 经典均衡',
    tag: '推荐体验',
    desc: '官方预设组：1-5费平滑衔接，提伯斯需2星安妮带装备解锁',
    names: ['塔里克', '卡蜜尔', '伊泽瑞尔', '赛娜', '提伯斯', '蒙多医生'],
  },
  {
    id: 'preset-3',
    label: '组合 3 · 爵士连胜',
    tag: '节奏极快',
    desc: '官方预设组：凯南瑟提优质前排，自带爵士乐巴德，极易冲9',
    names: ['凯南', '瑟提', '卡尔萨斯', '巴德', '伊芙琳', '崔斯特'],
  },
  {
    id: 'preset-15',
    label: '组合 15 · 古典R&B',
    tag: '高上限',
    desc: '官方预设组：低费多，前期3合奏秒开，后期芮尔联动R&B体系',
    names: ['卡特琳娜', '拉克丝', '雷克顿', '奎桑提', '伊芙琳', '芮尔'],
  },
  {
    id: 'preset-high',
    label: '模拟 · 偏高费局',
    tag: '考验运营',
    desc: '高费合奏居多，测试如何靠前期打工稳血、中期开3合奏冲10',
    names: ['内瑟斯', '加里奥', '阿狸', '蕾欧娜', '盖伦', '厄斐琉斯'],
  },
  {
    id: 'preset-fast3',
    label: '模拟 · 5低费速叠',
    tag: '光速20灵光',
    desc: '前期极易直接开出3/5合奏，灵光一闪叠得飞快并狂爆免费牌',
    names: ['莉莉娅', '妮蔻', '安妮', '卢锡安', '辛德拉', '霞'],
  },
];

export interface ItemBuildGuide {
  role: 'sona' | 'smeech' | 'tank';
  title: string;
  subtitle: string;
  coreItems: string[];
  altItems: string[];
  note: string;
}

export const ITEM_BUILDS: ItemBuildGuide[] = [
  {
    role: 'sona',
    title: '娑娜（琴女）· 主C/全队核心',
    subtitle: '启动装 + 高法强',
    coreItems: ['蓝霸服', '灭世者的死亡之帽', '大天使之杖'],
    altItems: ['朔极之矛', '适应性头盔', '鬼索的狂暴之刃', '珠光护手'],
    note: '琴女无法普攻但会将所有额外攻速与攻击力转化为法术强度，前期可做羊刀/青龙刀给打工仔稳血。',
  },
  {
    role: 'smeech',
    title: '史密奇 · 副C/近战大核',
    subtitle: '续航战士装',
    coreItems: ['汲取剑', '泰坦的坚决', '斯特拉克的挑战护手'],
    altItems: ['正义之手', '无尽之刃', '夜之锋刃', '巨人捕手'],
    note: '史密奇靠攻击攒节拍值并周期性释放护盾与AOE，每15节拍吐一个未激活纹章，需要站得住。',
  },
  {
    role: 'tank',
    title: '主坦（蕾欧娜/盖伦/蒙多等）',
    subtitle: '通用肉装',
    coreItems: ['狂徒铠甲', '石像鬼石板甲', '巨龙之爪'],
    altItems: ['棘刺背心', '日炎斗篷', '振奋盔甲', '冕卫', '离子火花'],
    note: '前排越能抗，合奏弈子越能稳定打出/承受8次伤害触发「灵光一闪」。',
  },
];

export const AUGMENT_TIPS: { category: string; priority: string; examples: string }[] = [
  {
    category: '经济 / 经验类',
    priority: 'T0 必拿',
    examples: '升级咯、利滚利、清晰头脑、纷乱头脑、生日礼物、对冲基金、快速思考',
  },
  {
    category: '转职 / 羁绊类',
    priority: 'T1 极优',
    examples: '任意非单人羁绊纹章（可大幅降低9级解锁史密奇的凑数难度）、爵士乐徽章、舞者徽章',
  },
  {
    category: '装备 / 战力类',
    priority: 'T1 稳血',
    examples: '光明武器、潘朵拉的装备、辅助魔像、治疗法球、珠光莲花、激昂墓志铭',
  },
];

/**
 * 常用英雄别名与拼音首字母，用于搜索栏快速匹配
 */
export const CHAMPION_ALIASES: Record<string, string> = {
  娑娜: 'sn qn qinnv sona',
  史密奇: 'smq smeech',
  纳什男爵: 'nsnj dalong baron',
  洛: 'l rakan',
  阿狸: 'al huli ahri',
  蕾欧娜: 'lon riven leona',
  盖伦: 'gl garen',
  蒙多医生: 'md mdys mundo',
  奎桑提: 'kst ksante',
  伊泽瑞尔: 'ez ezrr ezreal',
  厄斐琉斯: 'efls yuenan aphelios',
  崔斯特: 'kp cst tf',
  厄运小姐: 'eyxj np mf',
  佛耶戈: 'fyg viego',
  嘉文: 'hz jw',
  塔里克: 'tlk bs taric',
  卡蜜尔: 'kme qy camille',
  赛娜: 'sn senna',
  提伯斯: 'tbs xiong tibbers',
  凯南: 'kn kennen',
  瑟提: 'st wanhao sett',
  卡尔萨斯: 'kes ss karthus',
  巴德: 'bd bard',
  伊芙琳: 'yfl gff evelynn',
  卡特琳娜: 'kt ktln katarina',
  拉克丝: 'lks lux',
  雷克顿: 'lkt ey renekton',
  芮尔: 're rell',
  梅尔: 'me mel',
  卢锡安: 'lxa lucian',
  加里奥: 'jlo galio',
  莉莉娅: 'lly lillia',
  妮蔻: 'nk neeko',
  安妮: 'an annie',
  辛德拉: 'xdl syndra',
  霞: 'x xayah',
  奥拉夫: 'alf olaf',
  吉格斯: 'jgs zhadanren ziggs',
  贾克斯: 'jks wuqi jax',
  艾克: 'ak ekko',
  斯维因: 'swy wy swain',
  拉露恩: 'lle alune',
  莎弥拉: 'sml samira',
  玛尔扎哈: 'mezh malzahar',
  萨勒芬妮: 'slfn seraphine',
  阿木木: 'amm amumu',
  阿利斯塔: 'alst nt alistar',
  塔莉垭: 'tly yanque taliyah',
  弗拉基米尔: 'fljme xixuegui vladimir',
  约里克: 'ylk yorick',
  扎克: 'zk zac',
  永恩: 'ye yone',
  亚索: 'ys yasuo',
  孙悟空: 'swk hz wukong',
  金克丝: 'jks jinx',
  烬: 'j jhin',
  凯尔: 'ke tianshi kayle',
  锤石: 'cs thresh',
  薇恩: 'vn weien vayne',
  悠米: 'ym mao yuumi',
  格雷福斯: 'glfs nq graves',
  阿萝拉: 'all aurora',
  洛克: 'lk locke',
  阿卡丽: 'akl akali',
  '阿卡丽（真实伤害）': 'akl zs td akali',
  派克: 'pk pyke',
  提莫: 'tm teemo',
  李青: 'lq xz blind leesin',
  迦娜: 'jn ft janna',
  格温: 'gw gwen',
  莫德凯撒: 'mdks td mordekaiser',
  努努和威朗普: 'nn nunu',
  蔚: 'w vi',
  泽丽: 'zl zeri',
  奈德丽: 'ndl nidalee',
  希瓦娜: 'xwn ln shyvana',
  伊莉丝: 'yls zz elise',
  芸阿娜: 'yan yunara',
  佐伊: 'zy zoe',
  艾希: 'ax hb ashe',
  崔丝塔娜: 'cstn xp tristana',
  俄洛伊: 'ely illaoi',
  古拉加斯: 'gljs jj gragas',
  烈娜塔·戈拉斯克: 'lnt renata',
  璐璐: 'll lulu',
  内瑟斯: 'nss gt nasus',
  奇亚娜: 'qyn qiyana',
  布隆: 'bl braum',
  德莱文: 'dlw draven',
  贝蕾亚: 'bly briar',
  卡莎: 'ks kaisa',
  纳尔: 'ne gnar',
  韦鲁斯: 'wls varus',
  凯隐: 'ky kayn',
  可酷伯: 'kkb kobuko',
};
