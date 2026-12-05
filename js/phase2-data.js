/**
 * 第二阶段深度静修数据模块：
 * 每日早晚定课 · 108颗佛珠 · 功德回向 · 古琴琴谱 · 经文生僻字注音与白话释义
 */

export const DAILY_PRACTICE_SESSIONS = {
  morning: {
    id: 'morning',
    label: '晨钟早课',
    subtitle: '寅卯辰巳 · 净手闻钟，开启一日清净正念',
    tasks: [
      { key: 'gate', title: '入山净手或撞响晨钟', desc: '前往第二重苍松古门，掬泉净手或拉木撞钟', realmIdx: 1 },
      { key: 'sanctuary', title: '佛前燃香或至诚礼拜', desc: '前往第四重慈颜圣境，敬献清香或合十礼佛', realmIdx: 3 },
      { key: 'chant', title: '晨诵《心经》或任意一品', desc: '前往第五重梵音诵经堂，跟诵或静心默读', realmIdx: 4 },
    ],
  },
  evening: {
    id: 'evening',
    label: '暮鼓晚课',
    subtitle: '申酉戌亥 · 供灯写经，安顿一日浮尘思绪',
    tasks: [
      { key: 'wish', title: '莲池放灯或佛龛供长明灯', desc: '前往第三重玄岩莲池许愿，或第四重点亮长明灯', realmIdx: 2 },
      { key: 'copy', title: '熟宣抄经落笔静心', desc: '前往第六重熟宣抄经室，临写《心经》或《法华经》', realmIdx: 5 },
      { key: 'mala', title: '拨珠念佛或盘坐静修', desc: '打开 108 颗佛珠静心拨珠，或在诵经堂盘坐静修', action: 'mala' },
    ],
  },
};

export const MALA_MATERIALS = [
  {
    id: 'agarwood',
    name: '海南沉香',
    desc: '沉静温润',
    grain: 'wood',
    scene: {
      light: '#a97f4e', mid: '#5c3f22', dark: '#241608', rim: '#c79a5c',
      grainA: 'rgba(24, 13, 5, 0.42)', grainB: 'rgba(196, 154, 98, 0.14)',
      sheen: 0.30, rough: 0.55, cord: '#6a5232', tassel: '#c7a662', knot: '#8d6a34',
    },
  },
  {
    id: 'bodhi',
    name: '白玉菩提',
    desc: '清朗素净',
    grain: 'stone',
    scene: {
      light: '#fbf4e4', mid: '#ddcdab', dark: '#9c8560', rim: '#fff6e2',
      grainA: 'rgba(120, 98, 66, 0.20)', grainB: 'rgba(255, 250, 234, 0.22)',
      sheen: 0.55, rough: 0.24, cord: '#7d5c3a', tassel: '#a5341f', knot: '#8f2b18',
    },
  },
  {
    id: 'sandalwood',
    name: '老山檀香',
    desc: '醇厚暖木',
    grain: 'wood',
    scene: {
      light: '#c68a4f', mid: '#7a4a22', dark: '#331d0b', rim: '#e0b070',
      grainA: 'rgba(38, 20, 7, 0.36)', grainB: 'rgba(226, 176, 110, 0.16)',
      sheen: 0.40, rough: 0.42, cord: '#6f4f2c', tassel: '#d9b168', knot: '#95692f',
    },
  },
];

export const MALA_MANTRAS = [
  { id: 'guanyin', text: '南无观世音菩萨', hint: '闻声救苦 · 慈悲护念' },
  { id: 'amitabha', text: '南无阿弥陀佛', hint: '无量光寿 · 心归安稳' },
  { id: 'ommani', text: '嗡 嘛 呢 呗 美 吽', hint: '六字大明 · 涤荡尘劳' },
  { id: 'calm', text: '心 无 挂 碍', hint: '一珠一息 · 安住当下' },
];

export const DEDICATION_TARGETS = [
  '父母康宁',
  '至亲安乐',
  '法界众生',
  '自身澄明',
  '莲池所祈之愿',
  '一切有缘同修',
];

export const DEDICATION_VERSE = '愿以此功德，庄严佛净土；上报四重恩，下济三途苦。若有见闻者，悉发菩提心；尽此一报身，同生极乐国。';

/**
 * 七弦古琴简谱（0..6 对应 一弦宫、二弦商、三弦角、四弦徵、五弦羽、六弦文、七弦武）
 */
export const GUQIN_SCORES = [
  {
    id: 'free',
    name: '自由抚琴',
    subtitle: '随心拨弦或扫弦，听云海松风',
    notes: [],
  },
  {
    id: 'puan',
    name: '《普庵咒 · 清音引》',
    subtitle: '庄严澄净 · 步步安稳',
    notes: [
      { s: 0, ms: 900 }, { s: 2, ms: 750 }, { s: 3, ms: 900 }, { s: 4, ms: 1050 },
      { s: 3, ms: 750 }, { s: 2, ms: 750 }, { s: 1, ms: 900 }, { s: 0, ms: 1200 },
      { s: 3, ms: 800 }, { s: 4, ms: 800 }, { s: 5, ms: 950 }, { s: 4, ms: 850 },
      { s: 3, ms: 800 }, { s: 2, ms: 850 }, { s: 0, ms: 1300 },
    ],
  },
  {
    id: 'qingjing',
    name: '《清静调 · 松风》',
    subtitle: '空灵疏朗 · 松涛云影',
    notes: [
      { s: 2, ms: 850 }, { s: 3, ms: 800 }, { s: 5, ms: 1000 }, { s: 6, ms: 1150 },
      { s: 5, ms: 800 }, { s: 4, ms: 800 }, { s: 3, ms: 1050 }, { s: 2, ms: 900 },
      { s: 1, ms: 850 }, { s: 2, ms: 850 }, { s: 4, ms: 950 }, { s: 3, ms: 1200 },
    ],
  },
  {
    id: 'meihua',
    name: '《梅花三弄 · 疏影》',
    subtitle: '清逸高洁 · 寒香暗度',
    notes: [
      { s: 4, ms: 700 }, { s: 5, ms: 700 }, { s: 6, ms: 950 }, { s: 5, ms: 700 },
      { s: 4, ms: 850 }, { s: 3, ms: 750 }, { s: 2, ms: 950 }, { s: 3, ms: 750 },
      { s: 4, ms: 850 }, { s: 2, ms: 750 }, { s: 1, ms: 850 }, { s: 0, ms: 1250 },
    ],
  },
  {
    id: 'liushui',
    name: '《高山流水 · 节选》',
    subtitle: '行云流水 · 澄怀观道',
    notes: [
      { s: 0, ms: 700 }, { s: 1, ms: 650 }, { s: 2, ms: 650 }, { s: 3, ms: 850 },
      { s: 5, ms: 750 }, { s: 6, ms: 950 }, { s: 5, ms: 650 }, { s: 4, ms: 650 },
      { s: 3, ms: 850 }, { s: 2, ms: 750 }, { s: 4, ms: 800 }, { s: 3, ms: 750 },
      { s: 1, ms: 850 }, { s: 0, ms: 1250 },
    ],
  },
];

/**
 * 佛经高频多音字与生僻字标准读音词典（优先匹配词组，再匹配单字）
 */
const SUTRA_PHRASE_PINYIN = [
  ['般若', ['bō', 'rě']],
  ['舍利', ['shè', 'lì']],
  ['阿耨多羅', ['ā', 'nòu', 'duō', 'luó']],
  ['三藐三菩提', ['sān', 'miǎo', 'sān', 'pú', 'tí']],
  ['薩埵', ['sà', 'duǒ']],
  ['涅槃', ['niè', 'pán']],
  ['揭諦', ['jiē', 'dì']],
  ['薩婆訶', ['sà', 'pó', 'hē']],
  ['波羅蜜多', ['bō', 'luó', 'mì', 'duō']],
  ['鳩摩羅什', ['jiū', 'mó', 'luó', 'shí']],
  ['耆闍崛', ['qí', 'shé', 'jué']],
  ['羅睺羅', ['luó', 'hóu', 'luó']],
  ['優曇鉢', ['yōu', 'tán', 'bō']],
  ['陀羅尼', ['tuó', 'luó', 'ní']],
  ['摩訶', ['mó', 'hē']],
  ['乾闥婆', ['qián', 'tà', 'pó']],
  ['阿修羅', ['ā', 'xiū', 'luó']],
  ['迦樓羅', ['jiā', 'lóu', 'luó']],
  ['緊那羅', ['jǐn', 'nà', 'luó']],
  ['摩睺羅伽', ['mó', 'hóu', 'luó', 'qié']],
  ['優婆塞', ['yōu', 'pó', 'sè']],
  ['優婆夷', ['yōu', 'pó', 'yí']],
  ['比丘尼', ['bǐ', 'qiū', 'ní']],
  ['比丘', ['bǐ', 'qiū']],
  ['娑婆', ['suō', 'pó']],
  ['栴檀', ['zhān', 'tán']],
  ['瓔珞', ['yīng', 'luò']],
  ['須彌', ['xū', 'mí']],
  ['硨磲', ['chē', 'qú']],
  ['瑪瑙', ['mǎ', 'nǎo']],
  ['瑠璃', ['liú', 'lí']],
  ['琉璃', ['liú', 'lí']],
  ['曼陀羅', ['màn', 'tuó', 'luó']],
  ['曼殊沙', ['màn', 'shū', 'shā']],
  ['無量', ['wú', 'liàng']],
  ['供養', ['gòng', 'yǎng']],
  ['南無', ['nā', 'mó']],
];

const SUTRA_CHAR_PINYIN = {
  '蘊': 'yùn',
  '厄': 'è',
  '垢': 'gòu',
  '罣': 'guà',
  '礙': 'ài',
  '諦': 'dì',
  '訶': 'hē',
  '耨': 'nòu',
  '藐': 'miǎo',
  '埵': 'duǒ',
  '槃': 'pán',
  '伽': 'qié',
  '梵': 'fàn',
  '剎': 'chà',
  '幢': 'chuáng',
  '幡': 'fān',
  '偈': 'jì',
  '懺': 'chàn',
  '鉢': 'bō',
  '缽': 'bō',
  '曇': 'tán',
  '毘': 'pí',
  '毗': 'pí',
  '憍': 'jiāo',
  '迦': 'jiā',
  '睺': 'hóu',
  '闍': 'shé',
  '崛': 'jué',
  '闥': 'tà',
  '栴': 'zhān',
  '瓔': 'yīng',
  '珞': 'luò',
  '硨': 'chē',
  '磲': 'qú',
  '𤦲': 'qú',
  '呪': 'zhòu',
  '覩': 'dǔ',
  '尠': 'xiǎn',
  '嶮': 'xiǎn',
  '犛': 'lí',
  '鍮': 'tōu',
  '鐃': 'náo',
  '鈸': 'bó',
  '箜': 'kōng',
  '篌': 'hóu',
  '慇': 'yīn',
  '懃': 'qín',
  '惓': 'juàn',
  '誑': 'kuáng',
  '諂': 'chǎn',
  '慳': 'qiān',
  '恚': 'huì',
  '癡': 'chī',
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 为佛经句子中的生僻字与多音字自动标注 <ruby> 拼音
 */
export function annotateSutraPinyin(text) {
  const str = String(text || '');
  let i = 0;
  let out = '';
  while (i < str.length) {
    let matched = false;
    for (const [phrase, pinyins] of SUTRA_PHRASE_PINYIN) {
      if (str.startsWith(phrase, i)) {
        const chars = Array.from(phrase);
        chars.forEach((ch, idx) => {
          out += `<ruby class="sutra-ruby">${escapeHtml(ch)}<rt>${pinyins[idx] || ''}</rt></ruby>`;
        });
        i += phrase.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const ch = str[i];
    const py = SUTRA_CHAR_PINYIN[ch];
    if (py) {
      out += `<ruby class="sutra-ruby">${escapeHtml(ch)}<rt>${py}</rt></ruby>`;
    } else {
      out += escapeHtml(ch);
    }
    i += 1;
  }
  return out;
}

/**
 * 《般若波罗蜜多心经》逐段白话译文
 */
export const HEART_SUTRA_VERNACULAR = [
  '观自在菩萨深入修习观照智慧（般若波罗蜜多）时，清晰洞见构成身心的五蕴（色、受、想、行、识）本质皆是因缘和合、空无自性，由此超越了一切苦难与困扰。',
  '舍利子啊！有形的物质（色）并不离于空性，空性也不离于万象；现象本身即是空性，空性即呈现在万象之中。感受、念想、意志与意识，也都是如此。',
  '舍利子啊！一切事物本质的空相，既没有凭空的生起，也没有彻底的毁灭；没有染污，也没有净化的对立；不会增加，也不会减少。',
  '因此，在空性实相之中，没有执着不变的物质与感受、念想、行为、意识；没有眼耳鼻舌身意六根，没有色声香味触法六尘，从眼界一直到意识界皆无固定实有。',
  '没有无明，也没有无明的尽头；乃至没有老死，也没有老死的尽头。没有苦、集、灭、道的执着，没有所谓的能知之智，也没有可执取的所得。',
  '正因为心中不再执着于「有所得」，菩萨依止般若大智慧，内心毫无牵挂与障碍；因为没有挂碍，也就远离了恐惧，彻底离开颠倒与妄想，臻于究竟寂静自在的涅槃。',
  '过去、现在、未来三世一切诸佛，也都是依止这般若大智慧，成就了无上正等正觉。',
  '所以要知道，般若波罗蜜多是无比殊胜的大神咒、大明咒、无上咒、无等等咒，能够息除一切真实苦恼，丝毫不虚。',
  '因此宣说般若波罗蜜多心咒：去吧，去吧，前往彼岸吧，大众同往觉悟的彼岸，成就圆满菩提！',
];

const LOTUS_VERNACULAR_HIGHLIGHTS = {
  1: '本品描绘释迦牟尼佛在灵鹫山宣讲《法华经》前的宏大瑞相：佛放眉间白毫光，照见东方万八千世界。文殊菩萨以此追忆过去日月灯明佛讲经因缘，说明佛陀即将宣说最究竟的「一佛乘」大法。',
  2: '全经前半部（迹门）的核心。佛陀指出过去因众生根器不同，才权巧方便说了声闻、缘觉、菩萨「三乘」；如今机缘成熟，直指「唯有一乘法，无二亦無三」——一切众生皆能成佛。',
  3: '佛陀用著名的「三车火宅喻」开示：世间烦恼如着火的宅院，慈父用羊车、鹿车、牛车先诱引孩童走出险境，最终平等赐予最殊胜的大白牛车（一佛乘）。',
  16: '全经后半部（本门）的核心。揭示如来其实早已无量劫前成佛，常住灵鹫山说法不灭；并用「良医救子喻」说明佛陀示现涅槃，是为了唤起众生珍惜佛法、主动精进之心。',
  25: '即广为传诵的《普门品》。核心在于观世音菩萨「闻声救苦」的大悲愿力：无论身处何种困境（七难）或内心执迷（贪嗔痴三毒），只要至诚称念、摄心正念，菩萨随众生机缘化现三十二身，慈悲护佑、令离苦得乐。',
};

export function getChapterVernacular(chapter, summaryText = '') {
  if (!chapter) return null;
  if (chapter.no === 0) {
    return {
      title: '《般若波罗蜜多心经》逐段白话义解',
      paragraphs: HEART_SUTRA_VERNACULAR,
    };
  }
  const core = LOTUS_VERNACULAR_HIGHLIGHTS[chapter.no] || summaryText || '本品阐明《妙法莲华经》一佛乘实相与菩萨行愿，诵读时宜放缓呼吸，随文入观。';
  return {
    title: `《${chapter.title}》白话导读与修心要义`,
    paragraphs: [
      core,
      '【共修提示】读诵古译长经时，不必逐字焦虑生僻名相；可先开启「注音」顺畅读通，再于心静处体味其中慈悲、放下执念与信任自性清净的核心意涵。',
    ],
  };
}
