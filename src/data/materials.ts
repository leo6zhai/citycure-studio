export interface MaterialItem {
  id: string;
  name: string;
  nameEn: string;
  desc: string;
  descEn: string;
}

export interface MaterialCategory {
  id: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  items: MaterialItem[];
}

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  {
    id: "seats",
    name: "座椅类素材",
    nameEn: "Seating",
    description: "提供公众休憩、社交、停留空间，适配社区全年龄段使用，包含围树椅、常规座椅、特色座椅三大子类。",
    descriptionEn: "Public resting, social interaction, and pocket-stay seating for all age groups.",
    items: [
      { id: "seat-1", name: "围树环形座椅", nameEn: "Circular Tree Bench", desc: "围绕单棵乔木设置的一体式圆形休闲椅，带靠背/无靠背双款式", descEn: "Circular wrap-around bench encircling a single shade tree" },
      { id: "seat-2", name: "围树弧形组合座椅", nameEn: "Modular Curved Tree Bench", desc: "多段弧形拼接围树椅，可自由调整弧度适配不同树池", descEn: "Segmented curved seating adaptable to varied tree pits" },
      { id: "seat-3", name: "标准公园实木长椅", nameEn: "Classic Timber Park Bench", desc: "传统防腐木+金属支架双人长椅，经典社区休憩款", descEn: "Timber slats with steel frame classic two-seater park bench" },
      { id: "seat-4", name: "简约现代金属长椅", nameEn: "Minimalist Metal Bench", desc: "全金属镂空防滑长椅，耐用易维护，适配市政社区", descEn: "Perforated anti-slip weatherproof modern steel bench" },
      { id: "seat-5", name: "无障碍加宽座椅", nameEn: "Accessible Armrest Bench", desc: "专为老人、残疾人设计的加宽加固座椅，带扶手", descEn: "Wide elder-friendly bench with supportive side armrests" },
      { id: "seat-6", name: "单人独立休闲椅", nameEn: "Single Lounge Chair", desc: "单座式户外休闲椅，分散布置于社区角落", descEn: "Individual outdoor chair for pocket corners" },
      { id: "seat-7", name: "阶梯式景观座椅", nameEn: "Terraced Step Seating", desc: "结合微地形打造的阶梯状公共座椅，兼具观景功能", descEn: "Multi-level stepped timber/stone social amphitheater seating" },
      { id: "seat-8", name: "塑胶软面座椅", nameEn: "Soft Play-Zone Seat", desc: "儿童区专用防滑软质座椅，安全无棱角", descEn: "Rounded soft-surface bench for children's play areas" },
      { id: "seat-9", name: "石质长条座椅", nameEn: "Natural Stone Bench", desc: "天然石材打造的耐用长椅，适配复古风格社区修复", descEn: "Durable carved granite linear bench for heritage quarters" },
      { id: "seat-10", name: "带置物台组合座椅", nameEn: "Bench with Side Table", desc: "座椅侧边集成小型置物台，方便放置物品", descEn: "Seating with integrated side shelf for bags or drinks" },
      { id: "seat-11", name: "折叠式便民座椅", nameEn: "Wall-Mounted Fold Bench", desc: "社区人行道壁挂式折叠椅，节省空间", descEn: "Space-saving fold-down seat along narrow footpaths" },
      { id: "seat-12", name: "双人情侣座椅", nameEn: "Double Backrest Loveseat", desc: "宽体双人靠背椅，适配社区休闲交往场景", descEn: "Wide double backrest bench for social conversation" },
    ],
  },
  {
    id: "plants-trees",
    name: "绿化植被 - 乔木类",
    nameEn: "Canopy Trees",
    description: "社区遮阳、生态修复、空间界定，适配围树椅、林荫道布局。",
    descriptionEn: "Thermal shade, micro-climate cooling, and spatial framing.",
    items: [
      { id: "tree-1", name: "大型遮荫乔木", nameEn: "Large Shade Tree", desc: "香樟、梧桐类高大型社区乔木，树冠宽阔", descEn: "Broad-canopy camphor or plane tree providing generous shade" },
      { id: "tree-2", name: "中型景观乔木", nameEn: "Medium Flowering Tree", desc: "桂花、玉兰类开花中型乔木，兼具绿化与观赏", descEn: "Osmanthus or magnolia tree for greenery and fragrance" },
      { id: "tree-3", name: "小型造型乔木", nameEn: "Compact Sculpted Tree", desc: "矮杆造型树，适配小空间社区角落修复", descEn: "Compact sculptural tree for tight urban pocket corners" },
      { id: "tree-4", name: "常绿乔木", nameEn: "Evergreen Tree", desc: "冬青、松柏类全年常绿乔木，耐寒易养护", descEn: "Year-round evergreen tree with low maintenance" },
      { id: "tree-5", name: "落叶乔木", nameEn: "Seasonal Deciduous Tree", desc: "银杏、枫树类季相变化乔木，提升社区景观层次", descEn: "Ginkgo or maple adding seasonal foliage color" },
      { id: "tree-6", name: "果树类景观乔木", nameEn: "Edible Fruit Tree", desc: "枇杷、石榴类食用+观赏两用社区乔木", descEn: "Community fruit tree combining beauty and harvest" },
      { id: "tree-7", name: "孤植景观乔木", nameEn: "Specimen Focal Tree", desc: "单棵标志性乔木，作为社区空间视觉焦点", descEn: "Single signature specimen tree anchoring a plaza" },
      { id: "tree-8", name: "行道树", nameEn: "Street Avenue Tree", desc: "整齐排列式人行道乔木，界定步行空间", descEn: "Aligned street trees defining pedestrian walkways" },
      { id: "tree-9", name: "树池乔木", nameEn: "Planter-Pit Tree", desc: "带标准化树池的乔木，适配围树椅安装", descEn: "Tree in standardized planter pit ready for wrap seating" },
      { id: "tree-10", name: "低矮花乔木", nameEn: "Low Blossom Tree", desc: "紫荆、碧桃类矮型开花乔木，适配儿童区周边", descEn: "Low-canopy Bauhinia or flowering peach near play zones" },
    ],
  },
  {
    id: "plants-flowers",
    name: "绿化植被 - 花卉/灌木类",
    nameEn: "Shrubs & Flowers",
    description: "社区景观美化、空间柔化，搭配座椅、设施边缘修复。",
    descriptionEn: "Softening hard edges and enriching eye-level biophilic texture.",
    items: [
      { id: "flower-1", name: "多年生宿根花卉", nameEn: "Perennial Flowerbed", desc: "耐寒耐旱社区常用花卉，低维护", descEn: "Hardy low-maintenance perennial blooming border" },
      { id: "flower-2", name: "时令草花", nameEn: "Seasonal Floral Border", desc: "季节性观赏花卉，适配节日、景观提升修复", descEn: "Vibrant seasonal flower clusters along pathways" },
      { id: "flower-3", name: "球形灌木", nameEn: "Trimmed Globe Shrubs", desc: "修剪整齐的球形绿化灌木，界定空间边缘", descEn: "Neatly pruned spherical shrubs framing plaza edges" },
      { id: "flower-4", name: "绿篱灌木", nameEn: "Linear Green Hedge", desc: "长条状绿篱，分隔社区不同功能区", descEn: "Low linear hedge separating footpaths from traffic" },
      { id: "flower-5", name: "爬藤花卉", nameEn: "Climbing Vine Wall", desc: "墙面、栏杆攀爬花卉，美化硬质设施", descEn: "Flowering vines softening bare walls and railings" },
      { id: "flower-6", name: "地被花卉", nameEn: "Flowering Groundcover", desc: "贴地生长花卉，覆盖裸露地面，修复生态", descEn: "Lush groundcover plants eliminating bare soil patches" },
      { id: "flower-7", name: "芳香型花卉", nameEn: "Aromatic Herb Planter", desc: "茉莉、薄荷类芳香花卉，提升社区感官体验", descEn: "Jasmine and mint planters enriching olfactory comfort" },
      { id: "flower-8", name: "耐阴花卉", nameEn: "Shade-Tolerant Flora", desc: "适配树荫下、建筑背阴处的花卉，填补绿化空白", descEn: "Shade-thriving ferns and blooms for dense urban canyons" },
    ],
  },
  {
    id: "kids",
    name: "儿童游乐设施类",
    nameEn: "Children's Play",
    description: "社区儿童活动、成长社交，安全圆角设计，适配修复性儿童区改造。",
    descriptionEn: "Safe, rounded micro-play interventions fostering neighborhood vitality.",
    items: [
      { id: "kid-1", name: "小型组合滑梯", nameEn: "Compact Play Slide", desc: "社区迷你款儿童滑梯，无尖锐棱角", descEn: "Mini community slide unit with rounded safety edges" },
      { id: "kid-2", name: "儿童摇摇马", nameEn: "Spring Rider", desc: "塑料软包摇摇乐，固定于地面，安全稳固", descEn: "Anchored soft-edge spring rider for toddlers" },
      { id: "kid-3", name: "儿童攀爬网", nameEn: "Low Rope Climber", desc: "低高度安全攀爬网，锻炼儿童肢体协调", descEn: "Low-height rope climbing frame for motor skills" },
      { id: "kid-4", name: "儿童沙池设施", nameEn: "Pocket Sandpit", desc: "社区小型沙池+沙具台，适配低龄儿童", descEn: "Compact wooden-edged sandpit with play table" },
      { id: "kid-5", name: "儿童秋千", nameEn: "Safe Kids Swing", desc: "单人/双人儿童安全秋千，带防护围栏", descEn: "Single/double swing set with protective perimeter" },
      { id: "kid-6", name: "卡通造型游乐设施", nameEn: "Playful Sculptural Toy", desc: "动物、几何造型儿童互动玩具", descEn: "Friendly animal or geometric interactive play sculpture" },
      { id: "kid-7", name: "儿童传声筒", nameEn: "Acoustic Talk Tube", desc: "社区互动式传声筒，提升儿童社交趣味", descEn: "Interactive outdoor voice tubes encouraging social play" },
      { id: "kid-8", name: "软包爬行垫区", nameEn: "Padded Toddler Zone", desc: "全软包儿童爬行空间，适配婴幼儿", descEn: "EPDM cushioned play mat area for infants" },
      { id: "kid-9", name: "儿童平衡木", nameEn: "Timber Balance Beam", desc: "低高度防滑平衡木，儿童感统训练设施", descEn: "Low anti-slip wooden balance beam" },
      { id: "kid-10", name: "小型蹦床", nameEn: "In-Ground Mini Trampoline", desc: "社区封闭式安全蹦床，低弹跳款", descEn: "Flush ground-level low-bounce safety trampoline" },
    ],
  },
  {
    id: "lighting",
    name: "照明与灯牌类",
    nameEn: "Lighting & Signage",
    description: "社区夜间照明、标识指引、氛围营造，适配修复性亮化与导视设计。",
    descriptionEn: "Warm nocturnal safety, legibility, and inviting street ambience.",
    items: [
      { id: "light-1", name: "庭院景观灯", nameEn: "Courtyard Post Lamp", desc: "欧式/现代简约社区庭院主灯，照明+装饰", descEn: "Warm-glow pedestrian scale courtyard lamp post" },
      { id: "light-2", name: "草坪地灯", nameEn: "Low Lawn Bollard Light", desc: "低矮草坪灯，柔和照明不刺眼", descEn: "Glare-free low bollard light along greenery" },
      { id: "light-3", name: "围树氛围灯", nameEn: "Tree Uplight / Strip", desc: "缠绕乔木的柔性灯带，夜间美化景观", descEn: "Warm accent lighting illuminating tree trunks and canopy" },
      { id: "light-4", name: "社区导视灯牌", nameEn: "Illuminated Wayfinding Sign", desc: "发光式社区指引牌，标注区域、卫生间、出入口", descEn: "Backlit neighborhood map and directional totem" },
      { id: "light-5", name: "座椅侧边氛围灯", nameEn: "Under-Bench LED Accent", desc: "嵌入座椅的小型夜灯，方便夜间休憩", descEn: "Recessed warm LED strip beneath seating edges" },
      { id: "light-6", name: "人行道步道灯", nameEn: "Linear Path Guide Light", desc: "沿步行道布置的线性地灯，指引行走路线", descEn: "Flush linear ground LEDs guiding evening walks" },
      { id: "light-7", name: "儿童区护眼灯", nameEn: "Flicker-Free Play Lamp", desc: "无频闪儿童区专用照明灯，保护视力", descEn: "Soft diffused glare-free lighting for play zones" },
      { id: "light-8", name: "社区公告灯箱", nameEn: "Community Notice Lightbox", desc: "发光式公告栏，展示社区信息", descEn: "Illuminated community bulletin board" },
      { id: "light-9", name: "太阳能节能路灯", nameEn: "Solar Eco Streetlight", desc: "市政级太阳能路灯，适配社区主干道照明", descEn: "Clean solar-powered LED streetlamp" },
    ],
  },
  {
    id: "traffic-fences",
    name: "交通隔离 - 栏杆类",
    nameEn: "Railings & Barriers",
    description: "分隔人行道与机动车道、防护安全、空间界定。",
    descriptionEn: "Protecting pedestrians and calming vehicular edges.",
    items: [
      { id: "fence-1", name: "市政标准铁艺栏杆", nameEn: "Standard Pedestrian Railing", desc: "人行道与马路标准隔离护栏", descEn: "Clean municipal steel pedestrian safety railing" },
      { id: "fence-2", name: "简约金属隔离栏杆", nameEn: "Minimalist Path Railing", desc: "现代极简款社区步道隔离栏", descEn: "Slim modern metal footpath divider" },
      { id: "fence-3", name: "绿化融合栏杆", nameEn: "Planter-Box Railing", desc: "带花槽的隔离栏杆，兼具绿化与隔离功能", descEn: "Safety railing integrated with blooming planter boxes" },
      { id: "fence-4", name: "儿童区防护栏杆", nameEn: "Play-Zone Safety Fence", desc: "儿童活动区安全防护围栏，高1.2米", descEn: "1.2m friendly protective enclosure for play areas" },
      { id: "fence-5", name: "社区景观栏杆", nameEn: "Artistic Feature Railing", desc: "造型艺术款隔离栏杆，提升社区颜值", descEn: "Decorative neighborhood identity railing" },
    ],
  },
  {
    id: "traffic-blocks",
    name: "交通隔离 - 隔离墩类",
    nameEn: "Bollards & Dividers",
    description: "分隔人行道与机动车道、防护安全、防止车辆侵占步行空间。",
    descriptionEn: "Preventing sidewalk parking encroachment with human-scale bollards.",
    items: [
      { id: "block-1", name: "标准混凝土隔离墩", nameEn: "Concrete Bollard", desc: "市政常规款人车分流隔离墩", descEn: "Standard concrete pedestrian-zone bollard" },
      { id: "block-2", name: "彩色涂装隔离墩", nameEn: "Painted Art Bollard", desc: "社区特色彩色隔离墩，醒目安全", descEn: "Playfully painted community bollard for visibility" },
      { id: "block-3", name: "小型塑料隔离墩", nameEn: "Flexible Safety Bollard", desc: "轻便式社区内部步道隔离墩", descEn: "Lightweight flexible bollard for internal lanes" },
      { id: "block-4", name: "圆球石墩", nameEn: "Granite Sphere Bollard", desc: "天然石材球形隔离墩，复古耐用", descEn: "Classic carved stone sphere bollard" },
      { id: "block-5", name: "组合式隔离墩", nameEn: "Modular Planter Bollard", desc: "可拼接组合的模块化隔离墩", descEn: "Modular interlocking street-edge traffic divider" },
      { id: "block-6", name: "防撞隔离墩", nameEn: "Heavy-Duty Entry Bollard", desc: "机动车出入口加厚防撞隔离墩", descEn: "Reinforced protective bollard at driveway entries" },
    ],
  },
  {
    id: "infra",
    name: "配套基础设施类",
    nameEn: "Civic Infrastructure",
    description: "补充修复性设计必备的无障碍与社区功能设施。",
    descriptionEn: "Essential accessibility, drainage, sanitation, and wellness fixtures.",
    items: [
      { id: "infra-1", name: "标准化树池", nameEn: "Standard Tree Pit Grate", desc: "适配围树椅的圆形/方形树池，防滑边缘", descEn: "Flush non-slip tree pit surround" },
      { id: "infra-2", name: "户外垃圾桶", nameEn: "Sorted Recycling Bin", desc: "分类式社区垃圾桶，搭配座椅、步道布置", descEn: "Clean two-stream recycling & waste bin" },
      { id: "infra-3", name: "无障碍坡道", nameEn: "Barrier-Free Curb Ramp", desc: "社区全区域无障碍坡道，适配老人、残疾人", descEn: "Gentle tactile accessible curb ramp with handrails" },
      { id: "infra-4", name: "雨水篦子", nameEn: "Stormwater Drain Grate", desc: "社区排水设施，修复地面积水问题", descEn: "Flush eco drainage grate preventing pavement puddles" },
      { id: "infra-5", name: "户外健身器材", nameEn: "Senior Fitness Station", desc: "社区成人健身设施，与座椅区相邻布置", descEn: "Low-impact outdoor community exercise equipment" },
    ],
  },
];
