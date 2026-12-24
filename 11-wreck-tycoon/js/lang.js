// Translations. English lives in js/strings.js; anything missing here falls back to it.
// The language follows the browser; ?lang=zh or the picker in the yard / pause menu overrides it.
window.LANGS = { en: 'English', zh: '简体中文' };
window.STRINGS.zh = {
  tab_parts: '零件', slot_blade: '铲刀', slot_engine: '引擎', slot_tracks: '履带', slot_plate: '装甲',
  set_wrecker: '拆迁者', set_gold: '淘金', set_titan: '泰坦', set_turbo: '涡轮', set_magnet: '磁铁', set_legend: '传奇',
  st_power: '力量', st_speed: '速度', st_size: '体型', st_value: '金币', st_shard: '零件掉落',
  b4_shock: '楼倒时放出巨大冲击波', b4_goldrush: '金楼出现率 3 倍', b4_crusher: '石头和钢受到 2 倍伤害', b4_nitro: '连击 30 以上：速度和金币 +30%', b4_magnet: '每次掉零件多掉 1 个', b4_army: '拆迁队 3 倍力量，多 3 辆',
  boss_only: '只有地标会掉', next: '下一星', craft: '打造', upgrade: '升星', shards: '碎片', equip: '装上',
  parts_hint: '拆楼捡碎片，攒够就能打造和升星。同一套装 2 件或 4 件有额外效果。',
  ach_bonus: '每领一个成就，金币永久 +1%。已领：{n}',
  a_blocks: '拆楼狂人', ad_blocks: '拆掉 {n} 块', a_collapses: '推倒专家', ad_collapses: '推倒 {n} 栋楼', a_gold: '淘金客', ad_gold: '拆掉 {n} 栋金楼', a_combo: '停不下来', ad_combo: '连击达到 {n}', a_maxStage: '开疆拓土', ad_maxStage: '解锁第 {n} 区',
  a_stages: '寸草不留', ad_stages: '清空 {n} 个街区', a_bosses: '地标猎人', ad_bosses: '拆掉 {n} 座地标', a_crafts: '机械师', ad_crafts: '打造或升星 {n} 次', a_sets: '收藏家', ad_sets: '集齐 {n} 套零件', a_stars: '星光闪闪', ad_stars: '零件总星数达到 {n}', a_vehicles: '车队', ad_vehicles: '拥有 {n} 台车', a_crewMax: '工头', ad_crewMax: '雇 {n} 辆小车',
  a_orders: '守信用', ad_orders: '完成 {n} 个每日订单', a_earned: '拆迁大亨', ad_earned: '累计赚到 {n} 金币', a_runs: '常客', ad_runs: '玩 {n} 局', a_level: '手感火热', ad_level: '一局升到 {n} 级', a_evos: '疯狂科学家', ad_evos: '武器进化 {n} 次', a_codex: '发明家', ad_codex: '发现 {n} 种进化', a_mast: '武器大师', ad_mast: '武器精通总等级 {n}', a_facs: '建设者', ad_facs: '基地总等级 {n}', a_arms: '军火库', ad_arms: '拥有 {n} 种武器', a_buys: '大主顾', ad_buys: '在商店买 {n} 次', a_deals: '供应商', ad_deals: '交货 {n} 次', a_mats: '囤货王', ad_mats: '收集 {n} 份材料',
  coll_note: '每种楼都拆一拆。每颗星金币永久 +2%。现在共 +{n}%', coll_up: '图鉴升星：{name}',
  k_shed: '棚屋', k_house: '小房子', k_brick: '砖楼', k_shop: '商店', k_apt: '公寓', k_factory: '工厂', k_tower: '高塔', k_gold: '金楼', k_townhall: '市政厅', k_bank: '大银行', k_plant: '发电厂', k_stadium: '体育场', k_castle: '老城堡',
  o_kind: '推倒 {n} 栋{name}', o_blocks: '拆掉 {n} 块', o_gold: '拆掉 {n} 栋金楼', o_collapses: '推倒 {n} 栋楼', o_runs: '玩 {n} 局', o_bosses: '拆掉 {n} 座地标', o_evos: '武器进化 {n} 次', o_level: '一局升到 {n} 级',
  lv: '{n} 级', max: '满级', landmark: '拆掉了{name}！', collect: '领取', combo: 'x{n}', crew: '拆迁队', garage: '车库', equipped: '使用中', use: '开这台',
  veh_loader: '铲车', veh_dozer: '推土机', veh_crane: '吊球车', veh_drill: '钻头车', vt_loader: '样样都行', vt_dozer: '铲刀更宽，撞楼不弹回', vt_crane: '甩着铁球砸一圈', vt_drill: '专钻石头和钢',
  k_or: '或', k_drive: '开车', k_click: '点一下画面，再用键盘',
  c_1: '带劲！', c_2: '停不下来！', c_3: '拆疯了！', c_4: '夷为平地！', c_5: '全城轰动！',
  r_free: '免费', r_site: '第 {n} 区', r_goal: '时间结束前，拆掉{name}！', r_clear: '整片推平！', r_clear_sub: '+{n} 秒，下一片更硬！', r_boss_sub: '+10 秒，接着拆！', r_done: '本局结束', r_timeup: '时间到！',
  r_levelup: '{n} 级！选一个', r_start_pick: '选一件开局武器', r_evolves: '可让{name}进化', r_needs: '搭配{name}可进化', r_evolution: '进化', r_new: '新', r_reroll: '换一批（{n}）', r_codex: '新进化：武器伤害永久 +5%', r_paused: '暂停', r_resume: '继续', r_endrun: '结束本局',
  r_win: '拆迁成功！', r_lose: '{name}还没倒', r_s1: '拆掉地标', r_s2: '还剩 25 秒以上', r_s3: '整片推平', r_stats: '拆了 {b} 块，推倒 {n} 栋，升到 {l} 级', r_unlocked: '解锁第 {n} 区！', r_toyard: '回基地', r_x2: '双倍', r_start: '开拆！',
  t_truck: '车辆', t_parts: '零件', t_shop: '商店', t_arms: '武器', t_yard: '基地', t_orders: '合同', t_lab: '实验室', t_ach: '成就', t_coll: '图鉴',
  m_wood: '木头', m_brick: '砖', m_glass: '玻璃', m_stone: '石头', m_steel: '钢',
  u_power: '力量', ud_power: '车和武器伤害 {n}', u_size: '体型', ud_size: '车身大小 {n}', u_speed: '速度', ud_speed: '最高速度 {n}', u_value: '收入', ud_value: '金币 {n}', u_time: '油箱', ud_time: '每局时间 {n}', u_xp: '经验', ud_xp: '经验 {n}',
  r_needhq: '先升总部', r_crew: '跟着你一起拆的小车',
  w_rocket: '火箭', wd_rocket: '朝附近的楼发射火箭', wu_rocket: '火箭更多，爆炸更大', w_saw: '锯片', wd_saw: '锯片绕着车转', wu_saw: '多 1 片，伤害更高', w_quake: '地震锤', wd_quake: '猛砸车周围的地面', wu_quake: '砸得更广更狠', w_tnt: '炸药', wd_tnt: '扔出炸药，大范围爆炸', wu_tnt: '爆炸更大，数量更多',
  w_zap: '闪电', wd_zap: '同时劈中好几栋楼', wu_zap: '多劈 1 下，伤害更高', w_drone: '无人机', wd_drone: '在你周围投炸弹', wu_drone: '飞机更多，炸弹更大', w_laser: '激光', wd_laser: '切穿前方的一切', wu_laser: '更长，伤害更高', w_twister: '龙卷风', wd_twister: '自己去找楼拆', wu_twister: '更大，更持久',
  e_rocket: '地毯轰炸', ed_rocket: '六发火箭，几乎不停', e_saw: '锯片风暴', ed_saw: '八片锯，内外两圈', e_quake: '裂地者', ed_quake: '范围巨大，频率翻倍', e_tnt: '终极大炸弹', ed_tnt: '一颗炸平一片街区', e_zap: '雷神', ed_zap: '连锁闪电到处劈', e_drone: '黄金轰炸机', ed_drone: '五架飞机，炸到的多给钱', e_laser: '死亡射线', ed_laser: '两道激光转个不停', e_twister: '飓风', ed_twister: '三个巨型龙卷风，整局不散',
  p_power: '大力', pd_power: '伤害 +15%', p_area: '大爆炸', pd_area: '武器范围 +12%', p_haste: '快手', pd_haste: '武器攻击快 8%', p_engine: '涡轮引擎', pd_engine: '速度 +8%', p_size: '重金属', pd_size: '车身 +8%', p_greed: '贪心', pd_greed: '金币和材料 +15%', p_xp: '学得快', pd_xp: '经验 +12%', p_crit: '弱点', pd_crit: '10% 几率 3 倍伤害',
  x_cash: '金币', xd_cash: '一大堆金币',
  r_armsnote: '精通是永久的。发现的进化让武器伤害 +{n}%。', r_mast: '伤害 +{n}%', r_unlock: '解锁', r_yardnote: '用拆来的材料建设基地。',
  f_hq: '总部', fd_hq: '车辆升级上限 +5', f_smelter: '熔炉', fd_smelter: '每块多得 10% 材料', f_scrap: '废料场', fd_scrap: '不在线也攒材料（最多 8 小时）', f_market: '市场', fd_market: '商店便宜 3%，每 2 级多一件货', f_radar: '雷达', fd_radar: '零件掉落 +5%，每 2 级多换 1 次卡',
  r_boosts: '下一局的增益', r_stock: '货架', r_restock: '再玩 {n} 局换货', r_refresh: '换货', r_trade: '换材料', r_gems: '宝石', r_gemsd: '用金币换宝石', r_crate: '零件箱', r_crated: '随机 {n} 个碎片，可能出传奇', r_sold: '已买',
  b_fuel: '备用油', bd_fuel: '+15 秒', b_head: '抢先一步', bd_head: '开局多选 2 次', b_scrap: '双倍材料', bd_scrap: '材料 x2', b_gold: '黄金许可', bd_gold: '金楼 4 倍', b_tnt: '炸药包', bd_tnt: '开局自带 2 级炸药',
  r_on: '已装上', r_deals: '交货', r_dealsd: '交材料，换稀有奖励', r_deliver: '交货', r_daily: '每日订单', r_claim: '领取',
  r_labnote: '拆地标和拿新星星能得蓝图。累计蓝图让金币 +{n}%。', l_cash: '投资人', ld_cash: '金币 +10%', l_dmg: '硬化钢', ld_dmg: '伤害 +5%', l_time: '加班', ld_time: '每局 +3 秒', l_start: '有备而来', ld_start: '开局多选 1 次', l_shard: '废料分拣', ld_shard: '零件掉落 +15%', l_crew: '队员培训', ld_crew: '拆迁队力量 +20%', l_gold: '金鼻子', ld_gold: '金楼几率 +3%',
  r_evos: '进化', r_evosd: '每种武器伤害 +5%，现在共 +{n}%', r_lang: '语言'
};
(function () {
  var KEY = 'wreck-tycoon-lang', pick = null;
  function ok(l) { l = String(l || '').toLowerCase().slice(0, 2); return window.LANGS[l] ? l : null; }
  try { pick = ok(new URLSearchParams(location.search).get('lang')) || ok(localStorage.getItem(KEY)); } catch (e) {}
  if (!pick) (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]).some(function (l) { return (pick = ok(l)); });
  // the older modes have English text only
  var old = /[?&](mode=|ctrl=)/.test(location.search);
  function apply(l) { window.LANG = old ? 'en' : l; document.documentElement.lang = window.LANG; document.documentElement.dir = window.LANG === 'ar' ? 'rtl' : 'ltr'; }
  apply(pick || 'en');
  window.setLang = function (l) { if (!ok(l)) return; apply(l); try { localStorage.setItem(KEY, l); } catch (e) {} };
})();
