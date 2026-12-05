/**
 * 《潮音金阁 · 观自在境》4.0 — 七重丛林道场与《妙法莲华经》全书百科配置
 */

export const REALMS = [
  {
    id: 'panorama',
    step: '第一重 · 云山远眺',
    name: '云山静境',
    shortName: '云山远眺',
    subtitle: '苍黛奇峰 · 古刹钟磬随风隐现',
    nextLabel: '循山径 · 入苍松古门 →',
    prevLabel: null,
  },
  {
    id: 'gate',
    step: '第二重 · 入山涤虑',
    name: '苍松古门',
    shortName: '古门钟亭',
    subtitle: '雨露青阶 · 叩古铜洪钟 · 拾级入云深',
    nextLabel: '登石阶 · 临玄岩莲池 →',
    prevLabel: '← 退观云山全景',
  },
  {
    id: 'pond',
    step: '第三重 · 捧莲许愿',
    name: '玄岩莲池',
    shortName: '玄岩莲池',
    subtitle: '墨石镜水 · 鎏金捧莲 · 愿力化流金星河',
    nextLabel: '入大殿 · 燃香瞻礼圣容 →',
    prevLabel: '← 退回苍松古门',
  },
  {
    id: 'sanctuary',
    step: '第四重 · 燃香朝礼',
    name: '慈颜圣境',
    shortName: '慈颜圣境',
    subtitle: '三炷清香敬献 · 流金圣光 · 至诚三拜',
    nextLabel: '入东厢 · 进梵音诵经堂 →',
    prevLabel: '← 退回玄岩莲池',
  },
  {
    id: 'chant',
    step: '第五重 · 梵音跟诵',
    name: '梵音诵经堂',
    shortName: '诵经堂',
    subtitle: '《妙法莲华经》二十八品全本 · 真人法师领诵 · 木鱼引磬伴读',
    nextLabel: '移步西寮 · 入熟宣抄经室 →',
    prevLabel: '← 返慈颜圣境',
  },
  {
    id: 'copy',
    step: '第六重 · 笔墨写经',
    name: '熟宣抄经室',
    shortName: '抄经室',
    subtitle: '端砚松烟 · 手写体乌丝栏经卷 · 提笔描红抄经',
    nextLabel: '转后山 · 归苍松崖舍 →',
    prevLabel: '← 返梵音诵经堂',
  },
  {
    id: 'hut',
    step: '第七重 · 栖心私院',
    name: '苍松崖舍',
    shortName: '苍松崖舍',
    subtitle: '云海松轩 · 抚七弦琴 · 检阅藏经匣与修行品阶',
    nextLabel: null,
    prevLabel: '← 返熟宣抄经室',
  },
];

export const LOTUS_SUTRA_OVERVIEW = {
  title: '《妙法蓮華經》全典總覽',
  meta: '姚秦三藏法師鳩摩羅什奉詔譯 · 七卷二十八品 · 大正藏第09冊 No.0262 · 全文八萬四千餘字',
  essence:
    '《妙法蓮華經》略稱《法華經》，被譽為「經中之王」。「妙法」意指所說教法微妙無上，「蓮華」喻出淤泥而不染、花果同時（權實不二）。全經分前後兩大門：前十四品為「迹門」，開權顯實、會三歸一，宣示一切眾生皆當作佛；後十四品為「本門」，開近顯遠，揭示如來久遠成道與菩薩普門救世之行願（其中第二十五品即家喻戶曉的《觀世音菩薩普門品》）。',
  fasciclesInfo: [
    { vol: '卷第一', pins: '序品第一 ～ 方便品第二', theme: '靈山瑞相、十如是實相、開權顯實' },
    { vol: '卷第二', pins: '譬喻品第三 ～ 信解品第四', theme: '三車火宅喻、長者窮子喻' },
    { vol: '卷第三', pins: '藥草喻品第五 ～ 化城喻品第七', theme: '三草二木一雨普潤、大通智勝佛與化城喻' },
    { vol: '卷第四', pins: '五百弟子受記品第八 ～ 勸持品第十三', theme: '衣裏明珠喻、寶塔湧現、龍女成佛' },
    { vol: '卷第五', pins: '安樂行品第十四 ～ 分別功德品第十七', theme: '四安樂行、地湧菩薩、如來久遠壽量、良醫救子喻' },
    { vol: '卷第六', pins: '隨喜功德品第十八 ～ 藥王菩薩本事品第二十三', theme: '隨喜功德、六根清淨、常不輕禮拜、藥王燃身供佛' },
    { vol: '卷第七', pins: '妙音菩薩品第二十四 ～ 普賢菩薩勸發品第二十八', theme: '觀音三十二應普門救苦、陀羅尼護法、普賢勸發流通' },
  ],
  sevenParables: [
    { name: '火宅喻（譬喻品第三）', desc: '三界無安猶如火宅，長者以羊車、鹿車、牛車誘引諸子出離險境，終賜大白牛車（一佛乘）。' },
    { name: '窮子喻（信解品第四）', desc: '流浪窮子不識生父豪貴，長者漸次委以家業，終令徹悟自身本具無盡佛性寶藏。' },
    { name: '藥草喻（藥草喻品第五）', desc: '佛陀說法如大雲一雨，三草二木隨根器大小各得滋潤生長，終歸一味實相。' },
    { name: '化城喻（化城喻品第七）', desc: '險道五百由旬，導師於中路幻作化城令疲極眾生暫息，息已復引至究竟寶所。' },
    { name: '衣珠喻（五百弟子受記品第八）', desc: '親友於醉人衣裏暗繫無價寶珠，喻眾生本具真如佛性而不自知。' },
    { name: '髻珠喻（安樂行品第十四）', desc: '轉輪聖王解下頂髻中唯有一顆的無上明珠賜予有功將士，喻如來終宣最上《法華》秘藏。' },
    { name: '醫子喻（如來壽量品第十六）', desc: '諸子誤飲毒藥，良醫方便示現遠行與滅度，令諸子生渴仰心服下好藥而得痊癒。' },
  ],
};

export const CHAPTER_SUMMARIES = {
  0: '《般若波羅蜜多心經》全文二百六十宇，為六百卷《大般若經》之核心綱要。觀自在菩薩以深般若智照見五蘊皆空，直指色空不二、心無掛礙之究竟自在，最宜每日靜心課誦與一卷抄寫。',
  1: '靈鷲山法會緣起，佛放眉間白毫相光，照東方萬八千世界，文殊師利菩薩述過去日月燈明佛宣講《妙法蓮華經》之因緣。',
  2: '迹門核心之品。佛從三昧安詳而起，宣說諸法實相「十如是」，開三乘方便之權門，顯一佛乘究竟之真實——「唯有一乘法，無二亦無三」。',
  3: '舍利弗領悟法要獲授記作華光如來；佛陀宣說著名的「三車火宅喻」，慈悲救拔眾生出離三界火宅。',
  4: '須菩提、摩訶迦葉等四大聲聞以「長者窮子喻」表白領解佛意，知昔日所證涅槃乃中道休息，今方得大乘無上寶藏。',
  5: '佛以「大雲一雨、三草二木」作喻，闡明佛陀平等說法，眾生隨其根性各得潤澤。',
  6: '佛陀依次為摩訶迦葉、須菩提、大目犍連、摩訶迦旃延四大弟子授記未來成佛名號與國土莊嚴。',
  7: '述大通智勝佛與十六王子因緣，並設「化城寶所喻」，開示二乘涅槃僅為中路化城，佛乘方是究竟寶所。',
  8: '富樓那及五百阿羅漢次第得授記，眾弟子以「醉人衣裏繫珠喻」感念佛陀令其覺知本具佛性。',
  9: '佛陀為阿難、羅睺羅及二千學與無學聲聞弟子一一授記當來作佛。',
  10: '開示受持、讀誦、解說、書寫《法華經》之無量功德，以及入如來室、著如來衣、坐如來座「法師三軌」。',
  11: '多寶如來七寶大塔自地湧出懸於空中，證明《法華》真實；釋迦牟尼佛召集十方分身諸佛，開塔並坐。',
  12: '述釋迦如來往昔求法因緣，為提婆達多授記作天王如來；娑竭羅龍王八歲幼女獻珠，於南方無垢世界剎那成佛。',
  13: '藥王菩薩、大樂說菩薩及諸比丘尼發願於佛滅後五濁惡世中，忍諸難事弘通《妙法蓮華經》。',
  14: '文殊請示末世弘經之道，佛說身、口、意、誓願「四安樂行」，並說轉輪聖王「頂髻明珠喻」。',
  15: '本門開端。下方虛空湧出無量百千萬億菩薩摩訶薩（上行、無邊行、淨行、安立行四導師），皆為佛陀久遠教化之弟子。',
  16: '本門核心之品。揭示如來成佛實已無量無邊百千萬億那由他劫，常住靈鷲山說法不滅，並說「良醫救子喻」與《壽量品》自我偈。',
  17: '分別聽聞如來壽量長遠所獲深淺不同之無量功德，猶如四天下微塵數菩薩各證法益。',
  18: '闡明展轉聽聞《法華經》乃至一偈一句、心生一念隨喜之福德，遠超尋常布施。',
  19: '受持、讀誦、解說、書寫《法華經》者，雖未得天眼耳而父母所生眼、耳、鼻、舌、身、意六根皆得清淨莊嚴。',
  20: '述佛陀前身常不輕菩薩，見一切四眾皆禮拜讚歎：「我深敬汝等，不敢輕慢，所以者何？汝等皆行菩薩道，當得作佛。」',
  21: '釋迦與多寶二佛於寶塔中現廣長舌相、放無量光、震動十方世界，以神力付囑滅後弘傳此經。',
  22: '如來三摩諸菩薩摩訶薩頂，殷勤付囑受持流布《妙法蓮華經》，令一切眾生普得聞知。',
  23: '述藥王菩薩往昔喜見菩薩因地燃身、燃臂供養日月淨明德佛與《法華經》之至誠本事，稱讚此經為眾經之王。',
  24: '東方淨光莊嚴國妙音菩薩化現八萬四千七寶蓮華來詣靈山，以三十四身普度十方眾生。',
  25: '全經最廣為流傳之品！無盡意菩薩請問觀世音得名因緣，佛說觀世音菩薩聞聲救苦、救七難、解三毒、應二求、現三十二應身普門示現之大慈大悲，並宣說《普門品》妙音偈。',
  26: '藥王菩薩、勇施菩薩、毘沙門天王、持國天王及十羅剎女同說神咒（陀羅尼），擁護受持讀誦《法華經》之行者。',
  27: '述淨藏、淨眼二子以神變方便引導其父妙莊嚴王回邪歸正、共詣雲雷音宿王華智佛所聽受《法華》之本事。',
  28: '普賢菩薩乘六牙白象自東方來詣靈鷲山，發願守護末世修習《法華》者，宣說四法成就，全經歡喜信受圓滿流通。',
};

export const HEART_SUTRA_CHAPTER = {
  no: 0,
  fascicle: 0,
  isStandalone: true,
  workTitle: '般若波羅蜜多心經',
  translator: '唐三藏法師玄奘奉詔譯',
  title: '般若波羅蜜多心經',
  charCount: 260,
  paragraphs: [
    { type: 'prose', text: '觀自在菩薩，行深般若波羅蜜多時，照見五蘊皆空，度一切苦厄。' },
    { type: 'prose', text: '舍利子！色不異空，空不異色；色即是空，空即是色。受、想、行、識，亦復如是。' },
    { type: 'prose', text: '舍利子！是諸法空相，不生不滅，不垢不淨，不增不減。' },
    { type: 'prose', text: '是故空中無色，無受、想、行、識；無眼、耳、鼻、舌、身、意；無色、聲、香、味、觸、法；無眼界，乃至無意識界。' },
    { type: 'prose', text: '無無明，亦無無明盡，乃至無老死，亦無老死盡。無苦、集、滅、道，無智亦無得。' },
    { type: 'prose', text: '以無所得故，菩提薩埵，依般若波羅蜜多故，心無掛礙；無掛礙故，無有恐怖，遠離顛倒夢想，究竟涅槃。' },
    { type: 'prose', text: '三世諸佛，依般若波羅蜜多故，得阿耨多羅三藐三菩提。' },
    { type: 'prose', text: '故知般若波羅蜜多，是大神咒，是大明咒，是無上咒，是無等等咒，能除一切苦，真實不虛。' },
    { type: 'verse', text: '故說般若波羅蜜多咒，即說咒曰：揭諦揭諦，波羅揭諦，波羅僧揭諦，菩提薩婆訶。' },
  ],
};

export const SUTRA_FONTS = [
  { id: 'handwrite', name: '手写体（霞鹜文楷）', css: '"LXGW WenKai TC", "Kaiti TC", "STKaiti", "Noto Serif TC", "PingFang HK", "Songti TC", "Sutra Han Fallback", serif' },
];

export const WEATHER_THEMES = [
  { id: 'mist', name: '苍山暮霭', filter: 'none', stardustBoost: 0.9 },
  { id: 'gold', name: '流金破云', filter: 'sepia(0.28) saturate(1.45) brightness(1.08) contrast(1.06)', stardustBoost: 2.3 },
  { id: 'deep', name: '玄夜松烟', filter: 'brightness(0.56) contrast(1.24) saturate(0.72) hue-rotate(16deg)', stardustBoost: 1.75 },
  { id: 'zen', name: '古素水墨', filter: 'grayscale(0.95) sepia(0.28) contrast(1.26) brightness(1.06)', stardustBoost: 0.6 },
];

export const PANORAMA_WAYPOINTS = [
  { realmId: 'gate', xPct: 49, yPct: 62, tag: '入山第一境', title: '苍松古门 · 钟亭' },
  { realmId: 'pond', xPct: 62, yPct: 55, tag: '半山许愿境', title: '玄岩镜水 · 莲池' },
  { realmId: 'sanctuary', xPct: 77, yPct: 33, tag: '云巅核心境', title: '苍岩大士 · 敬香' },
  { realmId: 'chant', xPct: 66, yPct: 45, tag: '东厢梵呗境', title: '梵音诵经堂' },
  { realmId: 'copy', xPct: 55, yPct: 46, tag: '西寮笔墨境', title: '熟宣抄经室' },
  { realmId: 'hut', xPct: 41, yPct: 49, tag: '后山栖心境', title: '苍松崖舍 · 抚琴' },
];

export const BELL_VERSES = [
  '闻钟声，烦恼轻；智慧长，菩提生。',
  '古钟初叩，松雾微开；一念归静，万虑俱息。',
  '暮霭苍山远，钟声入白云；入此山门，心无挂碍。',
  '潮音应钟响，慈光覆松岩；愿一切众生离苦得乐。',
];

export const SHICHEN_MAP = [
  { name: '子时', range: [23, 1], poetic: '夜静松深 · 长明灯暖' },
  { name: '丑时', range: [1, 3], poetic: '万籁俱寂 · 镜水涵虚' },
  { name: '寅时', range: [3, 5], poetic: '山雾初动 · 晨钟待鸣' },
  { name: '卯时', range: [5, 7], poetic: '苍松含露 · 晓光微明' },
  { name: '辰时', range: [7, 9], poetic: '云岚流转 · 清风入轩' },
  { name: '巳时', range: [9, 11], poetic: '石径幽明 · 慈云垂护' },
  { name: '午时', range: [11, 13], poetic: '天光澄澈 · 静心息虑' },
  { name: '未时', range: [13, 15], poetic: '松涛微响 · 午后清禅' },
  { name: '申时', range: [15, 17], poetic: '斜阳镀石 · 流金徐来' },
  { name: '酉时', range: [17, 19], poetic: '暮霭沉山 · 檐灯初上' },
  { name: '戌时', range: [19, 21], poetic: '苍岩夜静 · 流金温柔' },
  { name: '亥时', range: [21, 23], poetic: '月隐云峰 · 归于宁静' },
];

export function getCurrentShichen() {
  const hour = new Date().getHours();
  for (const s of SHICHEN_MAP) {
    if (s.range[0] > s.range[1]) {
      if (hour >= s.range[0] || hour < s.range[1]) return s;
    } else if (hour >= s.range[0] && hour < s.range[1]) {
      return s;
    }
  }
  return SHICHEN_MAP[10];
}

export const DHARMA_NAMES = [
  '听松居士', '观云行者', '清音居士', '素石居士',
  '澄心行者', '听雨居士', '墨莲居士', '栖云行者',
  '净水居士', '归真行者', '竹露居士', '慈航行者',
];

export const INCENSE_TYPES = [
  { id: 'agarwood', name: '海南沉香', desc: '沉静幽远，定心安神', stickColor: '#5e432c' },
  { id: 'sandalwood', name: '老山檀香', desc: '温润醇和，涤荡尘嚣', stickColor: '#8d6438' },
  { id: 'pine', name: '寒山松香', desc: '清冽空灵，如入云林', stickColor: '#4e5847' },
];

export const OFFERING_TYPES = [
  { id: 'water', name: '净瓶甘露', desc: '清净如水，澄澈自心', img: './assets/offering-vase-3d.png' },
  { id: 'lantern', name: '流金莲灯', desc: '一灯能除千年暗', img: './assets/offering-lantern-3d.png' },
  { id: 'flower', name: '素瓣白莲', desc: '花开见佛，柔和安忍', img: './assets/offering-lotus-3d.png' },
];

export const BOW_STEPS = [
  { step: 1, title: '初拜 · 涤虑清心', hint: '一拜涤去尘劳，愿身心如素石清净' },
  { step: 2, title: '再拜 · 慈悲安康', hint: '二拜祈护至亲，愿所念之人岁岁平安' },
  { step: 3, title: '三拜 · 流金圆满', hint: '三拜仰瞻圣容，愿心无挂碍、诸愿皆成' },
];

export const ORACLE_SLIPS = [
  {
    no: '第一签',
    level: '上上',
    title: '上上 · 自在莲华',
    verse: '心无挂碍，无挂碍故，无有恐怖，远离颠倒梦想。',
    source: '《般若波罗蜜多心经》',
    note: '此刻所忧之事，皆如山间云雾过眼。放下急切与执念，顺其自然而行，自见清朗。',
    aspects: { mind: '澄明无碍，宜静思断念', career: '顺势推进，水到渠成', family: '安稳和顺，彼此宽容', affinity: '清净自在，佳缘自来' },
  },
  {
    no: '第二签',
    level: '上吉',
    title: '上吉 · 晨钟启明',
    verse: '闻钟声，烦恼轻；智慧长，菩提生。',
    source: '《叩钟偈》',
    note: '旧日盘桓心头的疑虑正在消散，一声清音唤回清明，今日适合做出酝酿已久的决定。',
    aspects: { mind: '云开见月，神清气朗', career: '思路明晰，宜定新策', family: '家和事顺，长辈安康', affinity: '坦诚相待，误解冰释' },
  },
  {
    no: '第三签',
    level: '中吉',
    title: '中吉 · 静水流深',
    verse: '水流任急境常静，花落虽频意自闲。',
    source: '宋 · 邵雍',
    note: '外界纷扰虽多，只要守住自己的节奏，不必随波逐流，静定之中自有转圜余地。',
    aspects: { mind: '以静制动，守住本心', career: '稳扎稳打，忌急功近利', family: '平淡见真，宜多陪伴', affinity: '细水长流，慢养深情' },
  },
  {
    no: '第四签',
    level: '上吉',
    title: '上吉 · 甘露润心',
    verse: '瓶中甘露常遍洒，手内杨柳不计秋。',
    source: '《观音赞》',
    note: '慈悲与善意终有回响。近期会有意料之外的助力出现，记得以柔软心接纳与回馈。',
    aspects: { mind: '温润舒展，喜气渐生', career: '贵人相扶，协作顺畅', family: '慈爱盈门，忧劳渐减', affinity: '温言暖语，善缘广结' },
  },
  {
    no: '第五签',
    level: '清平',
    title: '清平 · 幽兰空谷',
    verse: '兰生幽谷，不为莫服而不芳。',
    source: '《荀子 · 宥坐》',
    note: '暂时的寂静并非被遗忘，而是在深处积蓄芬芳。安心做好手头之事，时间会为你作证。',
    aspects: { mind: '不骄不躁，安享独处', career: '潜心打磨，厚积薄发', family: '各自安好，勿过多挂怀', affinity: '宁缺毋滥，静待知音' },
  },
  {
    no: '第六签',
    level: '上上',
    title: '上上 · 明珠在衣',
    verse: '以无价宝珠，系着其衣里。',
    source: '《妙法莲华经 · 五百弟子受记品》',
    note: '你苦苦向外寻觅的答案，其实早已安放在你自身之中。向内观照，便见本具的丰盈。',
    aspects: { mind: '自信具足，不假外求', career: '发挥所长，自有佳绩', family: '福泽绵长，守成有余', affinity: '相知相惜，缘在眼前' },
  },
  {
    no: '第七签',
    level: '上吉',
    title: '上吉 · 慈眼视众',
    verse: '慈眼视众生，福聚海无量。',
    source: '《妙法莲华经 · 观世音菩萨普门品》',
    note: '以柔和之心待人待己，今日的每一份善意与耐心，都在默默汇成未来的福泽。',
    aspects: { mind: '宽厚仁慈，心量开阔', career: '口碑相传，合作生财', family: '和气致祥，老少咸安', affinity: '温柔以待，人缘极佳' },
  },
  {
    no: '第八签',
    level: '中吉',
    title: '中吉 · 化城暂息',
    verse: '导师方便力，于险道中化作一城。',
    source: '《妙法莲华经 · 化城喻品》',
    note: '路途尚远，不必苛求一口气抵达终点。允许自己在中途歇息片刻，养足精神再行。',
    aspects: { mind: '允许歇息，莫要自责', career: '阶段休整，复盘蓄力', family: '放慢脚步，共叙家常', affinity: '留白三分，进退得宜' },
  },
  {
    no: '第九签',
    level: '上吉',
    title: '上吉 · 松风破雾',
    verse: '拨开云雾见青天，松下清风自往还。',
    source: '古禅语',
    note: '久悬未决之事即将迎来明朗的信号。保持坦荡与清醒，不必再为过往耗神。',
    aspects: { mind: '释怀放下，轻装前行', career: '瓶颈松动，渐入佳境', family: '旧事翻篇，焕然一新', affinity: '心意相通，渐趋明朗' },
  },
  {
    no: '第十签',
    level: '清平',
    title: '清平 · 喫茶去',
    verse: '平常心是道，日日是好日。',
    source: '赵州禅师 · 云门禅师',
    note: '不必追逐惊天动地的奇遇，把眼前这一杯茶喝温、把今日这件小事做好，便是真修行。',
    aspects: { mind: '知足常乐，安住当下', career: '循序渐进，守正无虞', family: '三餐四季，平平安安', affinity: '真挚朴素，相伴无声' },
  },
  {
    no: '第十一签',
    level: '上上',
    title: '上上 · 慧日破暗',
    verse: '无垢清净光，慧日破诸暗。',
    source: '《妙法莲华经 · 观世音菩萨普门品》',
    note: '智慧之光一照，千年幽暗顿消。此时宜求学、明理、立志，所行皆有清光护持。',
    aspects: { mind: '灵台清明，洞察本质', career: '学业精进，谋事大成', family: '门庭光耀，喜讯可期', affinity: '明朗大方，双向奔赴' },
  },
  {
    no: '第十二签',
    level: '中吉',
    title: '中吉 · 云水禅心',
    verse: '行到水穷处，坐看云起时。',
    source: '王维《终南别业》',
    note: '若眼前似有停顿，不必焦虑。暂歇片刻，换一处视角，转机正在松雾之后浮现。',
    aspects: { mind: '随缘自在，豁达观变', career: '柳暗花明，另辟蹊径', family: '顺其自然，不必强求', affinity: '不期而遇，自有安排' },
  },
  {
    no: '第十三签',
    level: '上吉',
    title: '上吉 · 一灯千明',
    verse: '一灯能除千年暗，一智能灭万年愚。',
    source: '《六祖坛经》',
    note: '微小而笃定的善行，足以照亮漫长的夜路。不要轻视今日迈出的一小步。',
    aspects: { mind: '念头清正，心灯常明', career: '从微处起，渐成气候', family: '暖意融融，互为依靠', affinity: '真诚点亮，温暖彼此' },
  },
  {
    no: '第十四签',
    level: '中吉',
    title: '中吉 · 忍辱生莲',
    verse: '如莲华在水，不著于污泥。',
    source: '《妙法莲华经 · 从地涌出品》',
    note: '身处喧嚣或遇不平之事，守住清净与分寸，不被他人情绪牵引，便是最上乘的定力。',
    aspects: { mind: '柔和安忍，不染尘埃', career: '远离是非，专注本业', family: '少言多谅，化干戈为玉帛', affinity: '识人以静，守心自安' },
  },
  {
    no: '第十五签',
    level: '上上',
    title: '上上 · 海潮妙音',
    verse: '妙音观世音，梵音海潮音，胜彼世间音。',
    source: '《妙法莲华经 · 观世音菩萨普门品》',
    note: '潮汐有信，万事有时。你的至诚祈愿已如潮音回荡，只需心怀清净静候佳音。',
    aspects: { mind: '正念相续，沉稳笃定', career: '声名渐起，顺风扬帆', family: '喜乐盈庭，吉庆相随', affinity: '琴瑟和鸣，心声相应' },
  },
  {
    no: '第十六签',
    level: '清平',
    title: '清平 · 竹影扫阶',
    verse: '竹影扫阶尘不动，月穿潭底水无痕。',
    source: '《菜根谭》',
    note: '事情来时认真应对，事情去时不留执着。心如止水，方能映照万物而不为所伤。',
    aspects: { mind: '事来则应，事去不留', career: '按部就班，忌生妄念', family: '静好如常，莫庸人自扰', affinity: '君子之交，淡而弥长' },
  },
  {
    no: '第十七签',
    level: '上吉',
    title: '上吉 · 安乐四行',
    verse: '若于后世，欲说此经，当住安乐行。',
    source: '《妙法莲华经 · 安乐行品》',
    note: '身行端正、口出柔软、意念慈悲、誓愿坚定。以此四法处世，虽在繁华亦得安宁。',
    aspects: { mind: '身口意净，安稳自在', career: '稳健长远，无往不利', family: '家风清正，子孙受福', affinity: '品行相吸，皆为良伴' },
  },
  {
    no: '第十八签',
    level: '中吉',
    title: '中吉 · 寒梅待春',
    verse: '不经一番寒彻骨，怎得梅花扑鼻香。',
    source: '黄檗希运禅师',
    note: '眼前的磨砺正在成全更坚韧的你。再多一份耐心，枝头已在悄悄孕育春信。',
    aspects: { mind: '坚忍不拔，静待花开', career: '先难后易，功不唐捐', family: '共度微寒，情谊愈深', affinity: '历经考验，方见真心' },
  },
  {
    no: '第十九签',
    level: '上吉',
    title: '上吉 · 闻声救苦',
    verse: '念念勿生疑，观世音净圣，于苦恼死厄，能为作依怙。',
    source: '《妙法莲华经 · 观世音菩萨普门品》',
    note: '你并不孤单。稳住内心的定力，一步一步拾级而上，困境终会化为脚下的基石。',
    aspects: { mind: '深信不疑，心有所依', career: '逢凶化吉，转危为安', family: '出入平安，护佑常在', affinity: '患难见真，得遇良朋' },
  },
  {
    no: '第二十签',
    level: '上上',
    title: '上上 · 常不轻敬',
    verse: '我深敬汝等，不敢轻慢，汝等皆行菩萨道。',
    source: '《妙法莲华经 · 常不轻菩萨品》',
    note: '怀着敬意看待身边的每一个人与每一件事，谦卑与尊重将为你打开意想不到的广阔天地。',
    aspects: { mind: '谦和恭敬，德厚载物', career: '众望所归，上下同心', family: '尊老爱幼，其乐融融', affinity: '相敬如宾，善缘长久' },
  },
  {
    no: '第二十一签',
    level: '清平',
    title: '清平 · 镜水涵虚',
    verse: '本来无一物，何处惹尘埃。',
    source: '六祖慧能大师',
    note: '许多沉重，往往源自过度的思虑与预设。试着把心放空一寸，轻盈便会随之而来。',
    aspects: { mind: '减法生活，断舍离忧', career: '化繁为简，聚焦核心', family: '少计得失，自然舒心', affinity: '随缘聚散，不执于相' },
  },
  {
    no: '第二十二签',
    level: '中吉',
    title: '中吉 · 舟行碧波',
    verse: '两岸猿声啼不住，轻舟已过万重山。',
    source: '唐 · 李白',
    note: '最费力的阶段已然过去，不必频频回望。顺着眼前的清流向前，风景会越走越开阔。',
    aspects: { mind: '挥别旧累，心胸豁然', career: '轻装提速，渐见成果', family: '搬迁出行，皆主顺利', affinity: '旧愁已远，新景当前' },
  },
  {
    no: '第二十三签',
    level: '上吉',
    title: '上吉 · 宝塔涌现',
    verse: '七宝大塔，从地涌出，住在空中。',
    source: '《妙法莲华经 · 见宝塔品》',
    note: '长期默默耕耘的积累，将在不经意间迎来绽放与见证。坚守初心，莫忘来时愿。',
    aspects: { mind: '笃志前行，自有瑞应', career: '成果显现，收获赞誉', family: '家运渐兴，安泰祥和', affinity: '真诚相待，开花结果' },
  },
  {
    no: '第二十四签',
    level: '清平',
    title: '清平 · 人间好时节',
    verse: '春有百花秋有月，夏有凉风冬有雪。若无闲事挂心头，便是人间好时节。',
    source: '无门慧开禅师',
    note: '安宁不在远方，而在当下这一口平稳的呼吸里。今日宜慢下来，善待自己。',
    aspects: { mind: '松弛安然，珍惜此刻', career: '劳逸结合，细水长流', family: '岁月静好，平安是福', affinity: '自在相处，欢喜随缘' },
  },
  {
    no: '第二十五签',
    level: '上上',
    title: '上上 · 普门示现',
    verse: '应以何身得度者，即现何身而为说法。',
    source: '《妙法莲华经 · 观世音菩萨普门品》',
    note: '圆融变通是此刻最好的智慧。不必拘泥于单一解法，因势利导，处处皆是通途。',
    aspects: { mind: '圆融无碍，从容应对', career: '灵活应变，左右逢源', family: '体恤彼此，各得其所', affinity: '善解人意，处处生欢' },
  },
  {
    no: '第二十六签',
    level: '中吉',
    title: '中吉 · 听雨孤灯',
    verse: '夜深听雨敲窗竹，一盏青灯照古书。',
    source: '古禅诗',
    note: '适合沉下心来读书、复盘或整理思绪的时光。远离浮躁，独处往往能生出最深的定见。',
    aspects: { mind: '收摄心神，宜静不宜躁', career: '精进技艺，忌盲目扩张', family: '安居守静，夜眠安稳', affinity: '慢热沉稳，贵在走心' },
  },
  {
    no: '第二十七签',
    level: '上吉',
    title: '上吉 · 随喜功德',
    verse: '若闻是经，一念随喜，福德无量。',
    source: '《妙法莲华经 · 随喜功德品》',
    note: '见他人成事而心生欢喜，福气也会随之流向自己。多赞叹、少比较，身心自会轻安。',
    aspects: { mind: '心生欢喜，远离嫉妒', career: '成人达己，共赢长久', family: '多加赞美，气氛融洽', affinity: '赏识彼此，情意弥坚' },
  },
  {
    no: '第二十八签',
    level: '中吉',
    title: '中吉 · 虚怀若谷',
    verse: '谦受益，满招损；水低成海，人低成王。',
    source: '《尚书》· 禅林古训',
    note: '保持空杯与倾听的姿态，能让你避开暗礁、听见真正宝贵的忠言。',
    aspects: { mind: '虚心纳谏，戒骄戒躁', career: '谨慎筹谋，稳中有进', family: '多听少辩，家宅安宁', affinity: '柔和低姿，反得敬重' },
  },
  {
    no: '第二十九签',
    level: '上吉',
    title: '上吉 · 鹤鸣青松',
    verse: '鹤鸣于九皋，声闻于野。',
    source: '《诗经 · 小雅》',
    note: '真诚与实力无需刻意喧哗，自有懂行之人闻声而来。守住品格，好运正在路上。',
    aspects: { mind: '清高自守，不随俗流', career: '远方佳音，赏识将至', family: '清吉安康，顺遂无忧', affinity: '志同道合，声气相投' },
  },
  {
    no: '第三十签',
    level: '清平',
    title: '清平 · 素履以往',
    verse: '素履之往，独行愿也。',
    source: '《周易 · 履卦》',
    note: '穿着朴素的鞋子走自己认定的路。不慕虚荣，不惧慢行，每一步都踏实安心。',
    aspects: { mind: '返璞归真，心境平和', career: '脚踏实地，少走弯路', family: '勤俭安稳，平顺度日', affinity: '简简单单，真诚可贵' },
  },
  {
    no: '第三十一签',
    level: '上吉',
    title: '上吉 · 灵山常住',
    verse: '常在灵鹫山，及余诸住处，众生见劫尽，我此土安稳。',
    source: '《妙法莲华经 · 如来寿量品》',
    note: '外境纵有起落，内心的净土常在安稳。守住这份定力，便拥有穿越周期的力量。',
    aspects: { mind: '如如不动，内里安稳', career: '根基牢固，长远可期', family: '平安常在，福寿康宁', affinity: '历久弥新，安稳相守' },
  },
  {
    no: '第三十二签',
    level: '上上',
    title: '上上 · 一雨普润',
    verse: '佛平等说，如一味雨；随众生性，所受不同。',
    source: '《妙法莲华经 · 药草喻品》',
    note: '不必与他人攀比快慢。一草一木皆有自己的花期，安心扎根，自得甘露滋养。',
    aspects: { mind: '接纳节奏，安然生长', career: '因材施展，厚积大成', family: '各安其分，同沐春风', affinity: '尊重差异，和而不同' },
  },
];

export const WISH_CATEGORIES = [
  { id: 'peace', label: '阖家安康' },
  { id: 'smooth', label: '诸事顺遂' },
  { id: 'wisdom', label: '学业智慧' },
  { id: 'calm', label: '内心澄明' },
  { id: 'love', label: '善缘和合' },
];

export const AMBIENT_COMMUNITY_WISHES = [
  { id: 'c1', tag: '阖家安康', text: '愿远方父母身体康健，岁岁平安。', author: '江南有缘人', lights: 18 },
  { id: 'c2', tag: '内心澄明', text: '愿放下焦虑，每晚都能安稳入睡。', author: '听松行者', lights: 24 },
  { id: 'c3', tag: '诸事顺遂', text: '愿今年所求之事，功不唐捐，静待花开。', author: '山月居士', lights: 11 },
  { id: 'c4', tag: '学业智慧', text: '愿心静如水，考场从容，不负寒窗。', author: '青衿客', lights: 15 },
  { id: 'c5', tag: '善缘和合', text: '愿身边所爱之人皆得温柔以待。', author: '云水客', lights: 31 },
];

export const INITIAL_WALL_LAMPS = [
  { slot: 1, owner: '松风居士', vow: '祈父母康宁' },
  { slot: 3, owner: '清欢行者', vow: '愿心安无惧' },
  { slot: 6, owner: '云海客', vow: '阖家顺遂' },
  { slot: 8, owner: '竹溪居士', vow: '学业精进' },
  { slot: 11, owner: '明月心', vow: '众生安乐' },
  { slot: 14, owner: '归舟行者', vow: '出入平安' },
  { slot: 17, owner: '素衣客', vow: '善缘常伴' },
  { slot: 20, owner: '听雨轩主', vow: '福慧双增' },
  { slot: 22, owner: '南山居士', vow: '长明破暗' },
];

export const GUQIN_STRINGS = [
  { idx: 0, name: '一弦 · 宫' },
  { idx: 1, name: '二弦 · 商' },
  { idx: 2, name: '三弦 · 角' },
  { idx: 3, name: '四弦 · 徵' },
  { idx: 4, name: '五弦 · 羽' },
  { idx: 5, name: '六弦 · 文' },
  { idx: 6, name: '七弦 · 武' },
];

export const CULTIVATION_REALMS = [
  { level: 1, title: '第一品 · 初入云山', min: 0 },
  { level: 2, title: '第二品 · 听松居士', min: 6 },
  { level: 3, title: '第三品 · 镜水行者', min: 18 },
  { level: 4, title: '第四品 · 燃灯同修', min: 36 },
  { level: 5, title: '第五品 · 法华行者', min: 65 },
  { level: 6, title: '第六品 · 听潮禅客', min: 110 },
  { level: 7, title: '第七品 · 青莲居士', min: 180 },
  { level: 8, title: '第八品 · 潮音行者', min: 300 },
  { level: 9, title: '第九品 · 观自在境', min: 500 },
];

export function getCultivationProgress(score = 0) {
  let idx = 0;
  for (let i = CULTIVATION_REALMS.length - 1; i >= 0; i--) {
    if (score >= CULTIVATION_REALMS[i].min) {
      idx = i;
      break;
    }
  }
  const current = CULTIVATION_REALMS[idx];
  const next = CULTIVATION_REALMS[idx + 1] || null;
  const pct = next
    ? Math.max(0, Math.min(100, Math.round(((score - current.min) / (next.min - current.min)) * 100)))
    : 100;
  return {
    current,
    next,
    score,
    remaining: next ? Math.max(0, next.min - score) : 0,
    pct,
  };
}

export function getCultivationRealm(score) {
  return getCultivationProgress(score).current.title;
}
