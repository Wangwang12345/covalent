'use strict';
/**
 * Covalent content engine.
 * Turns one sentence of natural language into a structured product brief:
 * domain, keywords, brand, hero copy, features, pricing, FAQ, stats, quotes.
 * Deterministic — same idea always yields the same product.
 */

const STOP = new Set([
  '我要', '我想', '帮我', '做', '一个', '一款', '一款产品', '网站', '网页', '平台', '系统', '产品', '应用',
  '的', '了', '和', '与', '及', '或者', '还有', '可以', '能', '需要', '支持', '用户', '他们', '我们',
  '请', '你', '给', '个', '吧', '啊', '这个', '那个', '基于', '通过', '以及', '让', '把', '用',
  'build', 'make', 'create', 'a', 'an', 'the', 'for', 'with', 'app', 'website', 'site', 'platform',
  'to', 'of', 'and', 'my', 'that', 'using', 'me', 'please',
]);

const DOMAINS = {
  saas: {
    label: 'SaaS 工具',
    detect: ['saas', '协作', '管理', '效率', '工作流', '团队', 'crm', '审批', '项目', '看板', '自动化', '工具', '后台', '运营'],
    brands: ['Stackline', 'Orbitly', 'Nimbus', 'Forma', 'Loopwork'],
    nouns: ['团队协作', '业务流程', '日常工作'],
    headlines: [
      { h: '{k1}，不该花掉团队一半的时间', s: '{brand} 把排期、文档、审批和交付物收进同一个空间，让协作回到"做事情"本身。' },
      { h: '让 {k1} 变成一键完成的默认动作', s: '规则替你值班，人只处理例外。{brand} 上线第一天就能跑通你现有的流程。' },
      { h: '你的团队，值得一个不添乱的系统', s: '{brand} 用越少，越说明它做对了——{k1} 该被自动化吃掉的部分，我们全吃掉。' },
    ],
    features: [
      { t: '一处收齐所有工作流', d: '需求、任务、文档与交付物在同一空间，切换成本归零。' },
      { t: '规则替你值班', d: '排期、提醒、周报交给自动化引擎，人只处理真正的例外。' },
      { t: '权限精细到字段', d: '按角色、部门、项目授权，外部协作者只看该看的那一列。' },
      { t: '开放 API 与 Webhook', d: '与现有系统双向同步，不要求团队改掉已经形成的习惯。' },
      { t: '实时看板', d: '关键指标一屏可见，异常自动标红并推到群里。' },
      { t: '数据留在自己手里', d: '支持私有化部署与全量导出，随时可以带着数据离开。' },
    ],
    pricing: [
      { name: '个人版', price: '¥0', unit: '/ 永久', note: '一个工作区，先把流程跑顺', feats: ['3 个项目', '基础自动化', '社区支持'], hi: false },
      { name: '团队版', price: '¥199', unit: '/ 席位 · 月', note: '最常被选中的方案', feats: ['无限项目与成员', '全部自动化能力', 'SSO 与审计日志'], hi: true },
      { name: '企业版', price: '定制', unit: '', note: '私有化、合规与专属支持', feats: ['私有化部署', '专属客户成功', '99.99% SLA'], hi: false },
    ],
    faq: [
      { q: '数据存在哪里？', a: '默认存放在国内多可用区对象存储，静态加密；企业版可完全部署在你自己的 VPC 内。' },
      { q: '迁移进来要多久？', a: '支持从表格、Jira、飞书多维表格一键导入，历史数据带字段映射，通常半天内完成。' },
      { q: '会不会要团队改习惯？', a: '不会。我们优先适配你已有的流程，只把重复环节自动化，界面按你的角色裁剪。' },
      { q: '可以按年付吗？', a: '可以，年付享受 8 折，且支持随团队规模变化按季度调整席位。' },
    ],
    stats: [{ v: '12,000+', k: '团队在用' }, { v: '99.98%', k: '过去一年可用性' }, { v: '4.9 / 5', k: '平均满意度' }],
    quotes: [
      { q: '以前周报要人肉汇总两小时，现在它自己出现在群里。', n: '陈静', r: '某消费品牌 运营负责人' },
      { q: '迁移只花了半天，第二周团队就不肯退回去了。', n: '李维', r: '技术合伙人' },
    ],
    nav: ['产品', '方案', '定价', '文档'],
    cta: { primary: '免费开始', secondary: '预约演示' },
    visual: 'dashboard',
  },
  ai: {
    label: 'AI 应用',
    detect: ['ai', '人工智能', '大模型', '智能', 'agent', '助手', '生成', '对话', 'llm', '模型', '问答'],
    brands: ['Synapse', 'Latent', 'Tokenly', 'Cortexa', 'Verba'],
    nouns: ['这套智能能力', '你的业务数据', '重复的脑力活'],
    headlines: [
      { h: '把 {k1} 变成一条会自己干活的流水线', s: '{brand} 把模型、工具和数据接成一条链，输入一件事，输出可以直接交付的结果。' },
      { h: '不是又一个聊天框，是能交活的 {k1}', s: '会调用工具、会检索资料、会自检结果。{brand} 交付的是成果，不是一段看起来很像的解释。' },
      { h: '{k1} 的最后一公里，交给我们', s: '从提示到上线，{brand} 处理评估、回退与成本，让智能功能像普通功能一样可靠。' },
    ],
    features: [
      { t: '可信的知识底座', d: '接入你的文档与数据库，回答永远带出处，找不到就说找不到。' },
      { t: '会调工具的智能体', d: '查库、下单、发消息、跑脚本，多步任务一次交代清楚。' },
      { t: '效果可测量', d: '内置评测集与回归测试，改一次提示就知道有没有变差。' },
      { t: '成本看得见', d: '按会话、按任务、按团队拆分 token 消耗，超预算自动降级。' },
      { t: '人工兜底', d: '低置信度自动转人工，转交时带上完整上下文。' },
      { t: '私有化与合规', d: '支持私有部署，数据不出域，审计日志全量留存。' },
    ],
    pricing: [
      { name: '探索版', price: '¥0', unit: '/ 月', note: '先验证一个场景', feats: ['每月 500 次调用', '1 个知识库', '基础模型'], hi: false },
      { name: '增长版', price: '¥899', unit: '/ 月', note: '适合已跑通场景的团队', feats: ['5 万次调用', '全部工具链', '评测与回归'], hi: true },
      { name: '企业版', price: '定制', unit: '', note: '私有化与专属模型', feats: ['专属推理集群', '数据不出域', 'SLA 保障'], hi: false },
    ],
    faq: [
      { q: '会不会编造答案？', a: '所有回答强制绑定检索片段，无依据时返回"资料中没有"，并给出可点击的来源。' },
      { q: '支持哪些模型？', a: '主流商用与开源模型均可接入，也支持在同一工作流里按任务难度自动切换。' },
      { q: '多久能看到效果？', a: '标准场景（客服、知识问答、文档处理）通常两周内上线灰度，用你自己的评测集验收。' },
      { q: '我的数据会被用于训练吗？', a: '不会。默认关闭训练用途，企业版可签署零留存协议。' },
    ],
    stats: [{ v: '38M+', k: '每月处理任务' }, { v: '72%', k: '人工工作量下降' }, { v: '<800ms', k: '首字响应' }],
    quotes: [
      { q: '客服首响从 6 分钟压到 12 秒，转人工的比例还降了三分之一。', n: '周越', r: '电商平台 服务负责人' },
      { q: '终于有一个能拿评测集说话的智能体平台了。', n: '林澈', r: 'AI 产品经理' },
    ],
    nav: ['能力', '场景', '定价', '文档'],
    cta: { primary: '免费试用', secondary: '看技术文档' },
    visual: 'chat',
  },
  commerce: {
    label: '电商零售',
    detect: ['电商', '商城', '购物', '商品', '零售', '带货', '店铺', '下单', '订单', '品牌', '卖', '宠物', '猫', '狗', '书店', '图书'],
    brands: ['Marketly', 'Cartel', 'Sundry', 'Kindred', 'Pallet'],
    nouns: ['好物', '你的选品', '每一件商品'],
    headlines: [
      { h: '{k1} 值得被认真讲一次故事', s: '{brand} 用一套干净的页面、可信的细节和顺畅的结算，把浏览变成下单。' },
      { h: '把 {k1} 讲清楚，比打折更有用', s: '不堆促销弹窗。{brand} 把参数、场景和真实评价摆出来，让价格自己站得住。' },
      { h: '从第一眼到付款，只隔三次点击', s: '{brand} 把选品、详情、结算做成一条顺滑的路，弃单率就是这么降下来的。' },
    ],
    features: [
      { t: '会讲故事的详情页', d: '图文、参数、场景与真实评价按节奏铺开，减少反复比较。' },
      { t: '一页结算', d: '地址、优惠、支付同屏完成，支持微信、支付宝与分期。' },
      { t: '库存实时同步', d: '多仓与多平台库存打通，超卖在提交前就被拦住。' },
      { t: '会员与复购', d: '积分、等级、专属价，把一次成交变成一段关系。' },
      { t: '数据看板', d: '看得到每一款商品的转化、退货与毛利，而不是只有一个 GMV。' },
      { t: '七天无理由', d: '退换流程线上化，物流单号自动回填，客服不用来回问。' },
    ],
    pricing: [
      { name: '起步装', price: '¥0', unit: '/ 月', note: '适合刚开张的小店', feats: ['50 个 SKU', '标准模板', '基础支付'], hi: false },
      { name: '成长装', price: '¥299', unit: '/ 月', note: '月销过百单后的选择', feats: ['无限 SKU', '会员体系', '多渠道同步'], hi: true },
      { name: '品牌装', price: '定制', unit: '', note: '独立站 + 全渠道运营', feats: ['定制设计', '专属域名', '运营陪跑'], hi: false },
    ],
    faq: [
      { q: '能对接现有仓库吗？', a: '支持主流 ERP 与快递接口，库存与运单双向同步，无需手工导表。' },
      { q: '支付怎么结算？', a: '货款 T+1 到账，支持对公与个体户，费率按行业标准明示。' },
      { q: '需要自己传图吗？', a: '可以，也支持按商品信息自动排版；尺寸、留白与字号都已预设好。' },
      { q: '能做预售和拼团吗？', a: '预售、拼团、限时折扣、满减都在营销模块里，开关即可用。' },
    ],
    stats: [{ v: '3.2×', k: '平均转化提升' }, { v: '48h', k: '新品上线周期' }, { v: '96%', k: '好评率' }],
    quotes: [
      { q: '换了详情页之后，同款商品的加购率涨了四成。', n: '阿May', r: '独立香氛品牌 主理人' },
      { q: '客服终于不用每天回答"什么时候发货"了。', n: '张一凡', r: '家居店铺 运营' },
    ],
    nav: ['新品', '全部商品', '关于', '会员'],
    cta: { primary: '立即选购', secondary: '加入会员' },
    visual: 'cards',
  },
  edu: {
    label: '教育课程',
    detect: ['课程', '教育', '学习', '培训', '教学', '学员', '知识', '考试', '老师', '网课', '训练营'],
    brands: ['Scholar', 'Pathly', 'Curriculum', 'Lumen', 'Tutorly'],
    nouns: ['这门课', '你的学习路径', '真正想学的技能'],
    headlines: [
      { h: '把 {k1} 学成能用的样子', s: '{brand} 用项目驱动代替视频堆砌：每节课都以一个能放进作品集的成果收尾。' },
      { h: '不是看完，是学会', s: '作业有人批、卡点有人答、进度有人盯。{brand} 对结果负责，而不只是对播放量。' },
      { h: '{k1} 的最短路径，我们替你走过一遍', s: '砍掉用不上的章节，只留下真正会被用到的那 20%。' },
    ],
    features: [
      { t: '项目制课程', d: '每章配一个真实交付物，学完即有一份作品集。' },
      { t: '作业逐份批改', d: '助教 48 小时内给出具体修改意见，不是一句"很棒"。' },
      { t: '学习路径可调', d: '入学测评后按基础分班，快的不用等，慢的不会被落下。' },
      { t: '社群与答疑', d: '同期学员 + 助教常驻，问题不过夜。' },
      { t: '进度可视化', d: '每周学习报告，家长或主管都能看到真实投入。' },
      { t: '结业认证', d: '通过结业项目后颁发可验证证书，附项目链接。' },
    ],
    pricing: [
      { name: '体验课', price: '¥0', unit: '', note: '先上一节，再决定', feats: ['3 节核心课', '1 次作业批改', '社群体验'], hi: false },
      { name: '系统班', price: '¥2,980', unit: '/ 期', note: '最多人报名的班型', feats: ['12 周完整路径', '全部作业批改', '结业项目辅导'], hi: true },
      { name: '一对一', price: '¥680', unit: '/ 小时', note: '针对性补短板', feats: ['定制学习计划', '专属导师', '随时约课'], hi: false },
    ],
    faq: [
      { q: '零基础能跟上吗？', a: '可以。入学测评会把你分到对应起点，前两周有专门的补基础模块。' },
      { q: '错过直播怎么办？', a: '所有直播都有回放与文字稿，配套练习随时可做。' },
      { q: '学完能做什么？', a: '结业项目对标岗位真实任务，作品集可直接用于求职或接单。' },
      { q: '可以退款吗？', a: '开课 7 天内、进度未超过 20% 可全额退款，流程在后台一键提交。' },
    ],
    stats: [{ v: '26,000+', k: '结业学员' }, { v: '91%', k: '完课率' }, { v: '4.8 / 5', k: '课程评分' }],
    quotes: [
      { q: '第三周就把课上的项目放进了简历，面试官问了二十分钟。', n: '苏晓', r: '系统班 学员' },
      { q: '作业批改是真的逐行看，这点很少见。', n: '王铭', r: '转行学员' },
    ],
    nav: ['课程', '路径', '师资', '学员故事'],
    cta: { primary: '免费试听', secondary: '查看 syllabus' },
    visual: 'lesson',
  },
  health: {
    label: '健康运动',
    detect: ['健身', '健康', '运动', '瑜伽', '减肥', '训练', '饮食', '睡眠', '康复', '体检', '跑步'],
    brands: ['Vitalis', 'Cadence', 'Kinetiq', 'Pulse', 'Forma'],
    nouns: ['你的训练', '身体的变化', '能坚持下去的习惯'],
    headlines: [
      { h: '让 {k1} 成为一件不用靠意志力的事', s: '{brand} 把训练拆成每天 20 分钟的可完成动作，进度自己会累积。' },
      { h: '数据会说话，身体也是', s: '训练、心率、睡眠放在一张图上，{brand} 告诉你哪一周真的在变强。' },
      { h: '不追求极限，只追求下周还来', s: '为普通人设计的 {k1} 计划：可调整、可中断、可重新开始。' },
    ],
    features: [
      { t: '自适应训练计划', d: '根据完成度与恢复情况，自动调整下周的强度与组数。' },
      { t: '动作纠正', d: '手机摄像头实时提示关节角度，避免代偿与受伤。' },
      { t: '饮食不做苦行', d: '按口味给出替换选项，不要求称重每一克米饭。' },
      { t: '恢复优先', d: '睡眠与静息心率异常时主动降载，而不是继续加量。' },
      { t: '教练在线', d: '每周一次视频复盘，问题当场改动作。' },
      { t: '数据导出', d: '训练记录可导出为通用格式，随时换工具不丢历史。' },
    ],
    pricing: [
      { name: '自由练', price: '¥0', unit: '/ 月', note: '自己安排节奏', feats: ['基础动作库', '训练记录', '周报'], hi: false },
      { name: '有计划', price: '¥99', unit: '/ 月', note: '有人管进度的版本', feats: ['自适应计划', '动作纠正', '教练答疑'], hi: true },
      { name: '陪跑', price: '¥899', unit: '/ 3 个月', note: '一对一全程陪跑', feats: ['专属教练', '每周视频复盘', '饮食定制'], hi: false },
    ],
    faq: [
      { q: '没有器械可以吗？', a: '可以。计划会按你手边的条件（无器械 / 哑铃 / 健身房）生成。' },
      { q: '受伤过还能练吗？', a: '可以选康复路径，先做评估再给低冲击方案，必要时建议就医。' },
      { q: '每天要花多久？', a: '默认 20–35 分钟，忙的时候可以切成两段 10 分钟完成。' },
      { q: '数据准吗？', a: '兼容主流手表与心率带，也可手动录入；异常数据会被标记而不是直接采信。' },
    ],
    stats: [{ v: '84%', k: '12 周留存' }, { v: '20min', k: '日均训练时长' }, { v: '4.9 / 5', k: '学员评分' }],
    quotes: [
      { q: '第一次有一个计划在我加班那周主动降了强度，而不是怪我掉队。', n: '何雨', r: '产品设计师' },
      { q: '深蹲膝盖不疼了，这是动作纠正的功劳。', n: '赵启', r: '学员' },
    ],
    nav: ['计划', '动作库', '教练', '社区'],
    cta: { primary: '生成我的计划', secondary: '先做体测' },
    visual: 'chart',
  },
  creative: {
    label: '创意工作室',
    detect: ['摄影', '设计', '作品集', '工作室', '视频', '剪辑', '插画', '品牌设计', '影像', '创意', '艺术'],
    brands: ['Atelier', 'Grain', 'Studio Noir', 'Frame', 'Halo'],
    nouns: ['影像', '作品', '每一个项目'],
    headlines: [
      { h: '我们把 {k1} 做成会被记住的东西', s: '{brand} 是一间小工作室：人少、话少、对成品要求高。' },
      { h: '先想清楚，再按快门', s: '从策略到成片，{brand} 用一套完整的视觉语言讲完一个品牌。' },
      { h: '{k1} 不需要更多，只需要对', s: '克制的光线、准确的构图、不多余的修饰。' },
    ],
    features: [
      { t: '策略先行', d: '动工前先定调性、受众与使用场景，避免拍完才发现不对。' },
      { t: '一体化产出', d: '平面、短片、社交素材同批拍摄，视觉语言保持一致。' },
      { t: '小团队直连', d: '对接人就是执行人，中间没有第三层传话。' },
      { t: '两周交付', d: '常规商拍 10 个工作日交付初稿，加急可压到 5 天。' },
      { t: '素材全给', d: '成片与原始素材一并交付，版权清晰。' },
      { t: '长期合作价', d: '按季度签约的品牌享受固定档期与优先排期。' },
    ],
    pricing: [
      { name: '单次合作', price: '¥8,000', unit: '/ 项目起', note: '一次完整的视觉产出', feats: ['1 天拍摄', '20 张精修', '1 版短片'], hi: false },
      { name: '季度陪跑', price: '¥28,000', unit: '/ 季度', note: '持续供应内容', feats: ['4 次拍摄', '月度选题会', '优先排期'], hi: true },
      { name: '年度顾问', price: '定制', unit: '', note: '视觉体系共建', feats: ['品牌视觉规范', '全渠道素材', '专属团队'], hi: false },
    ],
    faq: [
      { q: '外地可以拍吗？', a: '可以，差旅实报实销；长三角与珠三角常驻团队，其他城市提前两周排期。' },
      { q: '版权归谁？', a: '成片商用版权归客户，我方保留作品集展示权，如需独家可另议。' },
      { q: '能只做后期吗？', a: '可以，调色、剪辑、修图单独报价，素材由你提供。' },
      { q: '改稿几次？', a: '含两轮修改，超出按工时计费，报价单里写清楚。' },
    ],
    stats: [{ v: '120+', k: '合作品牌' }, { v: '10 天', k: '平均交付周期' }, { v: '6', k: '团队人数' }],
    quotes: [
      { q: '他们先问了我们卖什么价，然后才谈怎么拍。', n: 'Lynn', r: '服饰品牌 主理人' },
      { q: '素材交付得干净，后期自己改也不费劲。', n: '郑野', r: '市场总监' },
    ],
    nav: ['作品', '服务', '关于', '联系'],
    cta: { primary: '聊聊项目', secondary: '查看作品集' },
    visual: 'gallery',
  },
  food: {
    label: '餐饮本地',
    detect: ['餐厅', '咖啡', '餐饮', '烘焙', '酒吧', '外卖', '门店', '甜品', '茶馆', '主理人'],
    brands: ['Common Ground', 'Mori', 'Daily Batch', 'Ember', 'Tenth Cup'],
    nouns: ['这一杯', '每天的日常', '好吃这件事'],
    headlines: [
      { h: '{k1} 是每天都要发生的小事', s: '{brand} 只做少量、当天、认真做的东西。来的人大多成了熟客。' },
      { h: '离你最近的那家，刚好最好喝', s: '三家门店，同一套配方与豆子。{brand} 不接受"今天状态不好"。' },
      { h: '坐下来，慢一点', s: '有窗边的位置、有插头、有不需要你快点走的音乐。' },
    ],
    features: [
      { t: '当日现做', d: '不隔夜、不预制，卖完即止，菜单随季节换。' },
      { t: '线上预约', d: '选时段、选座位、选套餐，到店直接入座。' },
      { t: '会员储值', d: '充值与积分打通，常客的价格更实在。' },
      { t: '外卖封装配送', d: '防洒包装 + 3 公里内自配送，口感不打折。' },
      { t: '包场与活动', d: '生日、团建、小型发布，按小时预订。' },
      { t: '看得见的后厨', d: '原料产地与烘焙时间公开，不介意你问。' },
    ],
    pricing: [
      { name: '单人套餐', price: '¥48', unit: '/ 位', note: '主菜 + 饮品', feats: ['每日主菜', '手冲或气泡', '免费续水'], hi: false },
      { name: '双人套餐', price: '¥128', unit: '/ 两位', note: '周末最常点', feats: ['两道主菜', '甜品拼盘', '窗边优先'], hi: true },
      { name: '包场', price: '¥1,800', unit: '/ 3 小时', note: '12–20 人', feats: ['独立区域', '定制菜单', '音响与投影'], hi: false },
    ],
    faq: [
      { q: '需要预约吗？', a: '周末建议预约，工作日下午通常有位置，线上可看实时空位。' },
      { q: '有素食选项吗？', a: '每天至少两道素食主菜，点单时备注即可调整。' },
      { q: '能带宠物吗？', a: '户外座位欢迎，室内请牵绳并自备垫子。' },
      { q: '停车方便吗？', a: '楼下地库两小时免费，凭消费小票在前台盖章。' },
    ],
    stats: [{ v: '3', k: '线下门店' }, { v: '4.8 / 5', k: '平台评分' }, { v: '68%', k: '回头客占比' }],
    quotes: [
      { q: '每周三的豆子都不一样，但从来没踩过雷。', n: '钱多', r: '熟客' },
      { q: '包场办了一场读书会，音响和灯光都是现成的。', n: '沈禾', r: '活动主办' },
    ],
    nav: ['菜单', '门店', '预约', '关于'],
    cta: { primary: '在线预约', secondary: '看看菜单' },
    visual: 'menu',
  },
  travel: {
    label: '旅行住宿',
    detect: ['旅行', '旅游', '民宿', '酒店', '住宿', '行程', '攻略', '景点', '度假', '露营'],
    brands: ['Wayfare', 'Ronin', 'Nightly', 'Terra', 'Drift'],
    nouns: ['这趟行程', '住的地方', '周末去处'],
    headlines: [
      { h: '{k1} 不该由攻略决定', s: '{brand} 按你的时间、预算和体力排行程，留出足够的空白。' },
      { h: '住得像本地人，玩得像第一次来', s: '精选小体量民宿与在地向导，{brand} 把"到此一游"换成"待过几天"。' },
      { h: '两天一夜，也值得被认真安排', s: '通勤两小时内的周末方案，含住宿、路线与雨天备选。' },
    ],
    features: [
      { t: '可执行的行程', d: '每个时段有地点、交通方式与耗时，不是一串地名。' },
      { t: '真实住客照片', d: '所有房源实拍，标注采光、噪音与床垫软硬。' },
      { t: '雨天备选', d: '每个户外节点都配一个室内替代，天气变了不用重排。' },
      { t: '在地向导', d: '本地人带路，按小时预约，不做购物点。' },
      { t: '一键改期', d: '行程内住宿支持一次免费改期，旺季除外。' },
      { t: '费用透明', d: '含税总价展示，不在地接环节加价。' },
    ],
    pricing: [
      { name: '周末方案', price: '¥680', unit: '/ 人起', note: '两天一夜', feats: ['1 晚住宿', '行程手册', '雨天备选'], hi: false },
      { name: '深度路线', price: '¥2,400', unit: '/ 人起', note: '四天三晚', feats: ['精选住宿', '在地向导', '接送机'], hi: true },
      { name: '定制', price: '定制', unit: '', note: '家庭 / 团队出行', feats: ['一对一定制', '专属客服', '行程内改期'], hi: false },
    ],
    faq: [
      { q: '可以只订住宿吗？', a: '可以，房源单独可订，行程手册作为附加项。' },
      { q: '临时有事能退吗？', a: '入住前 7 天免费取消，7 天内退 50%，房源页面会单独标注规则。' },
      { q: '带小孩合适吗？', a: '可以按"亲子"筛选，标注是否有电梯、婴儿床与安全护栏。' },
      { q: '行程能改吗？', a: '出发前随时可改；途中也能联系在地客服重新排当天安排。' },
    ],
    stats: [{ v: '1,200+', k: '实测房源' }, { v: '4.7 / 5', k: '住客评分' }, { v: '92%', k: '行程完成度' }],
    quotes: [
      { q: '雨天备选那条真的救了整个下午。', n: '许宁', r: '周末出行' },
      { q: '照片和实际一模一样，这点太难得了。', n: 'Ethan', r: '家庭出行' },
    ],
    nav: ['目的地', '住宿', '行程', '关于'],
    cta: { primary: '开始规划', secondary: '看看房源' },
    visual: 'gallery',
  },
};

const KEYS = Object.keys(DOMAINS);

/** Latin words that should never become a brand name. */
const BRAND_BLOCK = new Set(['saas', 'ai', 'app', 'apps', 'web', 'site', 'shop', 'store', 'crm', 'llm',
  'api', 'www', 'com', 'html', 'css', 'js', 'ui', 'ux', 'bot', 'online', 'landing', 'page', 'demo']);

/** Chinese tokens that start with a verb/preposition are noise, not keywords. */
const VERB_PREFIX = /^(有|能|要|可|带|卖|做|支持|包括|需要|以及|还有|展示|提供|给|把|让|帮)/;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h >>> 0;
}

function pick(arr, seed) { return arr[seed % arr.length]; }

function tokenize(idea) {
  const cleaned = idea
    .replace(/[\r\n]+/g, ' ')
    .replace(/[，。！？、；：""''（）()【】\[\]…·~!?,.;:]/g, ' ');
  const raw = cleaned.split(/\s+/).filter(Boolean);
  const out = [];
  for (let t of raw) {
    t = t.replace(/^[^\u4e00-\u9fa5a-zA-Z0-9]+|[^\u4e00-\u9fa5a-zA-Z0-9]+$/g, '');
    if (!t) continue;
    if (STOP.has(t.toLowerCase())) continue;
    if (t.length < 2 && !/^[\u4e00-\u9fa5]$/.test(t)) continue;
    if (/^[0-9]+$/.test(t)) continue;
    out.push(t);
  }
  return out;
}

function detectDomain(idea, forced) {
  if (forced && DOMAINS[forced]) return forced;
  const low = idea.toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const k of KEYS) {
    let score = 0;
    for (const word of DOMAINS[k].detect) {
      if (low.includes(word)) score += word.length >= 4 ? 3 : 2;
    }
    if (score > bestScore) { bestScore = score; best = k; }
  }
  return best || 'saas';
}

/**
 * Words from the lexicon that actually appear in the idea, ordered by position.
 * This is what makes "给一家独立咖啡店做个官网" yield 咖啡 rather than the whole sentence.
 */
function detectWords(idea) {
  const low = idea.toLowerCase();
  const hits = [];
  const seen = new Set();
  for (const k of KEYS) {
    for (const w of DOMAINS[k].detect) {
      if (w.length < 2 || seen.has(w)) continue;
      const at = low.indexOf(w);
      if (at >= 0) { seen.add(w); hits.push({ w, at, len: w.length }); }
    }
  }
  hits.sort((a, b) => a.at - b.at || b.len - a.len);
  return hits.map((h) => h.w);
}

/** Split a Chinese run into 2-char shingles so "宠物用品电商" can still find keywords. */
function shingles(tokens) {
  const extra = [];
  for (const t of tokens) {
    if (/^[\u4e00-\u9fa5]{4,}$/.test(t)) {
      for (let i = 0; i + 2 <= t.length; i += 2) extra.push(t.slice(i, i + 2));
    }
  }
  return tokens.concat(extra);
}

function fill(str, ctx) {
  return str
    .replace(/\{brand\}/g, ctx.brand)
    .replace(/\{k1\}/g, ctx.k1)
    .replace(/\{k2\}/g, ctx.k2)
    // keep CJK copy tight: drop the space we inserted for Latin keywords
    .replace(/([\u4e00-\u9fa5，。、；：！？])[ ]+([\u4e00-\u9fa5])/g, '$1$2')
    .replace(/([\u4e00-\u9fa5])[ ]+([\u4e00-\u9fa5，。、；：！？])/g, '$1$2');
}

function slugify(brand) {
  const base = String(brand).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'site';
  return base.slice(0, 24);
}

function titleCase(brand) {
  return brand;
}

function build(idea, opts) {
  opts = opts || {};
  const seed = hash(idea + '|' + (opts.industry || '') + '|' + (opts.style || ''));
  const domainKey = detectDomain(idea, opts.industry);
  const d = DOMAINS[domainKey];
  const rawTokens = tokenize(idea).filter((t) => !VERB_PREFIX.test(t));
  const found = detectWords(idea);
  const tokens = shingles(rawTokens);

  const latin = tokens.filter((t) => /^[a-zA-Z][a-zA-Z0-9-]{2,}$/.test(t) && !BRAND_BLOCK.has(t.toLowerCase()));
  const zh = rawTokens.filter((t) => /[\u4e00-\u9fa5]/.test(t) && t.length >= 2 && t.length <= 6);
  const k1 = opts.topic || found[0] || zh[0] || pick(d.nouns, seed);
  const k2 = found[1] || zh.filter((x) => x !== k1)[0] || zh[0] || latin[0] || pick(d.nouns, seed + 3);

  let brand = (opts.brand || '').trim();
  if (!brand) {
    const cand = latin.filter((t) => t.length >= 4 && t.length <= 14)[0];
    brand = cand ? titleCase(cand.charAt(0).toUpperCase() + cand.slice(1)) : pick(d.brands, seed);
  }

  const ctx = { brand, k1, k2 };
  const hero = d.headlines[seed % d.headlines.length];
  const variants = d.headlines.map((h, i) => ({
    id: 'v' + (i + 1),
    headline: fill(h.h, ctx),
    sub: fill(h.s, ctx),
  }));

  const features = d.features.slice(0, 6).map((f) => ({ t: fill(f.t, ctx), d: fill(f.d, ctx) }));
  const pricing = d.pricing.map((p) => ({
    name: p.name,
    price: p.price,
    unit: p.unit,
    note: fill(p.note, ctx),
    feats: p.feats.map((x) => fill(x, ctx)),
    hi: !!p.hi,
  }));
  const faq = d.faq.map((f) => ({ q: fill(f.q, ctx), a: fill(f.a, ctx) }));
  const quotes = d.quotes.map((q) => ({ q: fill(q.q, ctx), n: q.n, r: q.r }));

  const styles = {
    dark: { mode: 'dark' },
    light: { mode: 'light' },
    paper: { mode: 'paper' },
    bold: { mode: 'bold' },
  };
  const styleKey = styles[opts.style] ? opts.style : 'dark';

  return {
    seed,
    domain: domainKey,
    domainLabel: d.label,
    brand,
    slug: slugify(brand),
    topic: k1,
    keywords: Array.from(new Set(found.concat(zh, latin))).slice(0, 8),
    style: styleKey,
    headline: fill(hero.h, ctx),
    sub: fill(hero.s, ctx),
    variants,
    features,
    pricing,
    faq,
    stats: d.stats,
    quotes,
    nav: d.nav,
    cta: d.cta,
    visual: d.visual,
    idea,
  };
}

const ACCENTS = {
  violet: { name: '午夜紫', hex: '#7c5cff', hex2: '#a78bfa', soft: '#efe9ff' },
  cyan: { name: '极光青', hex: '#0ea5b7', hex2: '#22d3ee', soft: '#e2fbff' },
  orange: { name: '暖橙', hex: '#f97316', hex2: '#fbbf24', soft: '#fff3e4' },
  green: { name: '苔原绿', hex: '#0f9f6e', hex2: '#34d399', soft: '#e6fbf2' },
  pink: { name: '品红', hex: '#e0399b', hex2: '#f472b6', soft: '#fdeaf5' },
};

function accentFor(seed) {
  const keys = Object.keys(ACCENTS);
  return keys[seed % keys.length];
}

module.exports = { build, DOMAINS, ACCENTS, accentFor, hash, detectDomain, slugify };
