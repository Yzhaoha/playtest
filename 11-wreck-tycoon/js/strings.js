// All player-facing text lives here. Add a new language by copying the `en` block.
window.STRINGS = {
  en: {
    upg_size: 'Size',
    upg_weight: 'Weight',
    site: 'Site {n}',
    site_clear: 'Site cleared!',
    chain: 'Chain x2',
    upg_power: 'Power',
    upg_speed: 'Speed',
    upg_value: 'Value',
    lv: 'Lv {n}',
    max: 'MAX',
    stage: 'Stage {n}',
    boss: 'Boss',
    stage_clear: 'Stage clear!',
    boss_incoming: 'Boss building!',
    boss_townhall: 'Town Hall',
    district_suburbs: 'Suburbs',
    district_factory: 'Factory Yard',
    district_clear: 'District wrecked!',
    next_district: 'Next: {name} (coming soon)',
    landmark: 'Landmark wrecked: {name}',
    welcome_back: 'Welcome back!',
    offline_earned: 'Scrap collected while you were away',
    collect: 'Collect',
    collect_x2: 'Collect x2',
    boost_x2: 'x2 cash',
    free: 'Free',
    truck_tier: 'Truck upgraded!',
    collapse: 'Collapse!',
    combo: 'x{n}',
    sound: 'Sound',
    new_area: 'The city grows!',
    crew: 'Crew',
    crew_unlocked: 'Crew unlocked!',
    crew_hint: 'Hire trucks that wreck for you',
    veh_unlocked: 'New vehicle!',
    veh_loader: 'Loader',
    veh_dozer: 'Bulldozer',
    veh_crane: 'Wrecking Crane',
    veh_drill: 'Drill Tank',
    vt_loader: 'All-rounder',
    vt_dozer: 'Wide blade, never bounces',
    vt_crane: 'Swinging ball smashes all around',
    vt_drill: 'Bores through concrete and steel',
    garage: 'Garage',
    equipped: 'Driving',
    use: 'Drive',
    reach_stage: 'Stage {n}',
    relocate: 'Relocate & rebuild',
    relocate_locked: 'Wreck the Town Hall to unlock. Start over for blueprints: permanent cash bonus.',
    relocate_desc: 'Start over from Stage 1 with your vehicles. Earn {n} blueprints, each +25% cash forever.',
    relocate_go: 'Relocate (+{n})',
    relocate_more: 'Wreck more first',
    relocate_sure: 'Tap again to confirm',
    relocate_unlocked: 'Relocate unlocked in the Garage',
    relocated: 'New town!',
    relocated_sub: 'Cash bonus +{n}%'
  }
};

window.LANG = 'en';
window.t = function (key, vars) {
  var table = window.STRINGS[window.LANG] || window.STRINGS.en;
  var s = table[key] != null ? table[key] : (window.STRINGS.en[key] != null ? window.STRINGS.en[key] : key);
  if (vars) for (var k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
};
