/**
 * Military sites and nuclear power plants. Sites: src/data/military-sites.json, each checked against a public record.
 * Plants: entered by hand from IAEA PRIS, World Nuclear News and the NRC; a subset, not individually re-checked.
 */
import SITES from '../data/military-sites.json'

export type FacilityType =
  | 'airbase' | 'naval_base' | 'army_base' | 'marine_base'
  | 'nuclear_weapons' | 'nuclear_research' | 'nuclear_power'
  | 'missile_defense' | 'intelligence' | 'training' | 'logistics' | 'space'

export interface MilitaryFacility {
  id:          string
  name:        string
  type:        FacilityType
  operator:    string   // nation that operates it
  host:        string   // nation where physically located
  lat:         number
  lng:         number
  status:      'active' | 'suspected' | 'proposed' | 'decommissioned'
  notes:       string
  nuclear?:    boolean  // the cited article ties the site to nuclear weapons or the forces that carry them
  /** what the cited record describes: the site itself, the airport it shares, or the town it is in */
  check:       'site' | 'airport' | 'town'
  url:         string   // the record it was checked against
}

interface RawSite {
  id: string; name: string; type: string; operator: string; host: string; status: string; q: string; check: string
  lat: number; lng: number; nuclear?: boolean; desc: string; article?: string
}

export const FACILITY_COLORS: Record<FacilityType, string> = {
  airbase:          '#00c8ff',
  naval_base:       '#0055ff',
  army_base:        '#00cc55',
  marine_base:      '#cc3300',
  nuclear_weapons:  '#ff0033',
  nuclear_research: '#ff66aa',
  nuclear_power:    '#ffdd00',
  missile_defense:  '#ff6600',
  intelligence:     '#aa00ff',
  training:         '#448866',
  logistics:        '#336699',
  space:            '#00ffaa',
}

export const FACILITY_LABELS: Record<FacilityType, string> = {
  airbase:          'AIR BASE',
  naval_base:       'NAVAL BASE',
  army_base:        'ARMY BASE',
  marine_base:      'MARINE BASE',
  nuclear_weapons:  'NUCLEAR WEAPONS',
  nuclear_research: 'NUCLEAR RESEARCH / FUEL',
  nuclear_power:    'NUCLEAR POWER',
  missile_defense:  'MISSILE DEFENSE',
  intelligence:     'INTELLIGENCE',
  training:         'TRAINING',
  logistics:        'LOGISTICS',
  space:            'SPACE / LAUNCH',
}

/**
 * Every site has been checked against a public record (its Wikidata item and that item's Wikipedia article) by
 * scripts/check-military.mjs: the position and description come from there. Name, type, operator and host are entered by
 * hand. Head counts and founding years were removed because none had a source.
 */
export const MILITARY_FACILITIES: MilitaryFacility[] = (SITES.sites as RawSite[]).map(s => ({
  id: s.id, name: s.name, type: s.type as FacilityType, operator: s.operator, host: s.host, lat: s.lat, lng: s.lng,
  status: s.status as MilitaryFacility['status'], nuclear: s.nuclear, check: s.check as MilitaryFacility['check'],
  notes: s.desc ? s.desc[0].toUpperCase() + s.desc.slice(1) : '',
  url: s.article ? `https://en.wikipedia.org/wiki/${encodeURIComponent(s.article.replace(/ /g, '_'))}` : `https://www.wikidata.org/wiki/${s.q}`,
}))
export const MILITARY_CHECKED = SITES.checked

/** What the cited record is, when it isn't the site itself. */
export const CHECK_NOTE: Record<MilitaryFacility['check'], string> = {
  site: '',
  airport: 'The marker is the airport the base shares.',
  town: 'The marker is the town the base is in, not the base.',
}

// ═══════════════════════════════════════════════════════════════════════════
// NUCLEAR POWER PLANTS
// Sources: IAEA PRIS (Power Reactor Information System), WNN, NRC
// ═══════════════════════════════════════════════════════════════════════════
export interface NuclearPlant {
  id:        string
  name:      string
  country:   string
  lat:       number
  lng:       number
  reactors:  number
  capacity:  number   // MWe net (approx)
  status:    'operating' | 'under_construction' | 'shutdown' | 'planned'
  type:      string   // reactor type (PWR, BWR, PHWR, RBMK, etc.)
  notes:     string
  since?:    string
}

export const NUCLEAR_PLANTS: NuclearPlant[] = [
  // ── United States ─────────────────────────────────────────────────────────
  { id:'np-palo-verde',      name:'Palo Verde Nuclear Generating Station', country:'US', lat:33.388, lng:-112.862, reactors:3, capacity:3937, status:'operating', type:'PWR',  notes:'Largest nuclear plant in US by capacity. 3 Westinghouse PWRs. Maricopa County, AZ. Cools using treated municipal wastewater — no river or lake cooling.', since:'1986' },
  { id:'np-vogtle',          name:'Plant Vogtle',                          country:'US', lat:33.143, lng:-81.762,  reactors:4, capacity:4492, status:'operating', type:'AP1000',notes:'Georgia Power. Units 1&2 (1987/1989) + Units 3&4 (2023/2024) — first new US reactors in 30 years. Westinghouse AP1000 Gen III+. $35 billion total cost.', since:'1987' },
  { id:'np-south-texas',     name:'South Texas Project',                   country:'US', lat:28.795, lng:-96.049,  reactors:2, capacity:2635, status:'operating', type:'PWR',  notes:'Matagorda County, TX. 2 ABB-Combustion Engineering PWRs. Proposed Unit 3+4 (ABWR) cancelled 2011. Serves Houston metro area.', since:'1988' },
  { id:'np-peach-bottom',    name:'Peach Bottom Atomic Power Station',     country:'US', lat:39.757, lng:-76.271,  reactors:2, capacity:2770, status:'operating', type:'BWR',  notes:'York County, PA. Exelon. 2 GE BWR-4s. Units 2&3. Close to Baltimore-Washington metro. Licensed to 2053-2054.', since:'1974' },
  { id:'np-browns-ferry',    name:'Browns Ferry Nuclear Plant',            country:'US', lat:34.703, lng:-87.119,  reactors:3, capacity:3294, status:'operating', type:'BWR',  notes:'TVA. Athens, AL. 3 GE BWR-4s. Largest US BWR plant. 1975 fire prompted fire safety revolution. Unit 1 restarted 2007 after 22 years.', since:'1974' },
  { id:'np-limerick',        name:'Limerick Generating Station',           country:'US', lat:40.228, lng:-75.588,  reactors:2, capacity:2317, status:'operating', type:'BWR',  notes:'Exelon. Montgomery County, PA. 2 GE BWR-4s. 40-year license extended to 2054. Serves Philadelphia region.', since:'1986' },
  { id:'np-watts-bar',       name:'Watts Bar Nuclear Plant',               country:'US', lat:35.608, lng:-84.789,  reactors:2, capacity:2317, status:'operating', type:'PWR',  notes:'TVA. Spring City, TN. Unit 2 completed 2016 — last US reactor before Vogtle Units 3&4. Produces tritium (for nuclear weapons) in Tritium Producing Burnable Absorber Rods.', since:'1996' },
  { id:'np-oconee',          name:'Oconee Nuclear Station',                country:'US', lat:34.792, lng:-82.897,  reactors:3, capacity:2568, status:'operating', type:'PWR',  notes:'Duke Energy. 3 Babcock & Wilcox PWRs. First large-scale nuclear plant to receive 20-year life extension. Lake Keowee cooling.', since:'1973' },
  { id:'np-braidwood',       name:'Braidwood Generating Station',          country:'US', lat:41.238, lng:-88.231,  reactors:2, capacity:2386, status:'operating', type:'PWR',  notes:'Exelon. Will County, IL. 2 Westinghouse PWRs. 60-year license extended to 2046-2047. Important for Illinois grid stability.', since:'1988' },
  { id:'np-byron',           name:'Byron Generating Station',              country:'US', lat:42.075, lng:-89.283,  reactors:2, capacity:2347, status:'operating', type:'PWR',  notes:'Exelon. Ogle County, IL. 2 Westinghouse PWRs. License extended to 2044-2046.', since:'1985' },
  { id:'np-surry',           name:'Surry Power Station',                   country:'US', lat:37.166, lng:-76.698,  reactors:2, capacity:1676, status:'operating', type:'PWR',  notes:'Dominion. Two oldest operating US reactors (since 1972-1973). License extended to 2032-2033. James River, VA.', since:'1972' },
  { id:'np-north-anna',      name:'North Anna Power Station',              country:'US', lat:38.061, lng:-77.788,  reactors:2, capacity:1892, status:'operating', type:'PWR',  notes:'Dominion. Lake Anna, VA. Suffered August 2011 earthquake (5.8 magnitude) near site — both units safely shut down.', since:'1978' },
  { id:'np-calvert-cliffs',  name:'Calvert Cliffs Nuclear Power Plant',    country:'US', lat:38.435, lng:-76.441,  reactors:2, capacity:1755, status:'operating', type:'PWR',  notes:'EDF/Exelon. Maryland. On Chesapeake Bay. 2 Combustion Engineering PWRs.', since:'1975' },
  { id:'np-salem',           name:'Salem Generating Station',              country:'US', lat:39.460, lng:-75.536,  reactors:2, capacity:2318, status:'operating', type:'PWR',  notes:'PSEG Nuclear. New Jersey. Hope Creek BWR co-located. Delaware River cooling.', since:'1977' },
  { id:'np-nine-mile',       name:'Nine Mile Point Nuclear Station',       country:'US', lat:43.521, lng:-76.409,  reactors:2, capacity:1895, status:'operating', type:'BWR',  notes:'Exelon/National Fuel Gas. Lake Ontario, NY. Unit 1 (1969) among oldest operating reactors. License extended to 2046-2046.', since:'1969' },
  { id:'np-seabrook',        name:'Seabrook Station',                      country:'US', lat:42.897, lng:-70.848,  reactors:1, capacity:1244, status:'operating', type:'PWR',  notes:'NextEra. Seabrook, NH. Atlantic Ocean cooling. Proposed Unit 2 never built. License extended to 2050.', since:'1990' },
  { id:'np-millstone',       name:'Millstone Power Station',               country:'US', lat:41.308, lng:-72.167,  reactors:2, capacity:2090, status:'operating', type:'PWR',  notes:'Dominion. Long Island Sound, CT. Dominion\'s only CT nuclear plant. Powers ~60% of Connecticut\'s electricity.', since:'1975' },
  { id:'np-turkey-point',    name:'Turkey Point Nuclear Plant',            country:'US', lat:25.434, lng:-80.332,  reactors:2, capacity:1632, status:'operating', type:'PWR',  notes:'FPL/NextEra. Miami-Dade, FL. Biscayne Bay. Units 6+7 (new AP1000) proposed. Hot, tropical location requires cooling canal system.', since:'1972' },
  { id:'np-diablo-canyon',   name:'Diablo Canyon Power Plant',             country:'US', lat:35.211, lng:-120.854, reactors:2, capacity:2256, status:'operating', type:'PWR',  notes:'PG&E. San Luis Obispo, CA. California\'s last nuclear plant — license extended to 2030 reversing 2016 closure decision. Near fault lines (Hosgri, Shoreline).', since:'1985' },
  { id:'np-comanche-peak',   name:'Comanche Peak Nuclear Power Plant',     country:'US', lat:32.297, lng:-97.789,  reactors:2, capacity:2430, status:'operating', type:'PWR',  notes:'Vistra. Hood County, TX. Squaw Creek Reservoir cooling. Proposed Units 3+4 under NRC review.', since:'1990' },
  { id:'np-columbia',        name:'Columbia Generating Station',           country:'US', lat:46.474, lng:-119.334, reactors:1, capacity:1207, status:'operating', type:'BWR',  notes:'Energy Northwest. Richland, WA. Only commercial nuclear reactor in Pacific Northwest. Columbia River cooling. 20-year extension to 2043.', since:'1984' },

  // ── France ────────────────────────────────────────────────────────────────
  { id:'np-gravelines',    name:'Gravelines Nuclear Power Plant',   country:'France', lat:50.958, lng:2.133,   reactors:6, capacity:5460, status:'operating', type:'PWR',  notes:'EDF. World\'s largest nuclear complex by reactor count on single site. English Channel cooling. 6 × 900 MWe units. Nord-Pas-de-Calais.', since:'1980' },
  { id:'np-paluel',        name:'Paluel Nuclear Power Plant',       country:'France', lat:49.855, lng:0.629,   reactors:4, capacity:5320, status:'operating', type:'PWR',  notes:'EDF. English Channel coast. 4 × 1,300 MWe. Seine-Maritime.', since:'1985' },
  { id:'np-flamanville',   name:'Flamanville Nuclear Power Plant',  country:'France', lat:49.536, lng:-1.887,  reactors:3, capacity:4580, status:'operating', type:'PWR',  notes:'EDF. Units 1&2 (1986-87) + EPR Unit 3 (1,600 MWe) — delayed 12 years, grid connection 2024 after welding and steam generator issues.', since:'1986' },
  { id:'np-tricastin',     name:'Tricastin Nuclear Power Plant',    country:'France', lat:44.331, lng:4.732,   reactors:4, capacity:3600, status:'operating', type:'PWR',  notes:'EDF + Orano enrichment plant on same site. Drôme/Vaucluse. EURODIF/Georges Besse II uranium enrichment.', since:'1980' },
  { id:'np-chinon',        name:'Chinon Nuclear Power Plant',       country:'France', lat:47.236, lng:0.171,   reactors:4, capacity:3560, status:'operating', type:'PWR',  notes:'EDF. Loire Valley. 4 × 900 MWe CP1 series. France\'s nuclear heritage site — first French nuclear reactor (Zoé) ran nearby in 1948.', since:'1984' },
  { id:'np-cruas',         name:'Cruas-Meysse Nuclear Power Plant', country:'France', lat:44.634, lng:4.764,   reactors:4, capacity:3600, status:'operating', type:'PWR',  notes:'EDF. Ardèche. Rhône River cooling. 4 × 900 MWe. MOX fuel use capacity.', since:'1984' },
  { id:'np-cattenom',      name:'Cattenom Nuclear Power Plant',     country:'France', lat:49.400, lng:6.217,   reactors:4, capacity:5200, status:'operating', type:'PWR',  notes:'EDF. Moselle. 4 × 1,300 MWe. Moselle River cooling. Subject to cross-border concerns from Germany, Luxembourg. Largest French 1,300 MWe plant.', since:'1987' },

  // ── China ─────────────────────────────────────────────────────────────────
  { id:'np-tianwan',       name:'Tianwan Nuclear Power Plant',      country:'China',  lat:34.727, lng:119.466, reactors:8, capacity:7360, status:'operating', type:'VVER', notes:'CNNC + Rosatom. Lianyungang, Jiangsu. Russian-designed VVER-1000 (Units 1-4) and VVER-1200 (Units 5-6). Units 7-8 under construction (ACPR-1000). Largest capacity in China.', since:'2007' },
  { id:'np-hongyanhe',     name:'Hongyanhe Nuclear Power Plant',    country:'China',  lat:39.800, lng:121.499, reactors:6, capacity:6000, status:'operating', type:'PWR',  notes:'CGN. Dalian, Liaoning. 6 × CPR-1000 (first Northern China nuclear plant). Units 5+6 are ACPR-1000. Yellow Sea cooling.', since:'2013' },
  { id:'np-yangjiang',     name:'Yangjiang Nuclear Power Plant',    country:'China',  lat:21.742, lng:111.614, reactors:6, capacity:6720, status:'operating', type:'PWR',  notes:'CGN. Guangdong. 6 × CPR-1000/ACPR-1000. South China Sea cooling. Units 5+6 are HPR-1000 (Hualong One) — Chinese domestic design.', since:'2014' },
  { id:'np-daya-bay',      name:'Daya Bay / Ling Ao Nuclear Power', country:'China',  lat:22.599, lng:114.544, reactors:6, capacity:5904, status:'operating', type:'PWR',  notes:'CGN. Near Shenzhen and Hong Kong. First large commercial nuclear plant in China. Daya Bay 2 × M310 (French design, 1994), Ling Ao 4 × M310/CPR-1000 (2002-2010). Sells 70% power to HK.', since:'1994' },
  { id:'np-qinshan',       name:'Qinshan Nuclear Power Base',       country:'China',  lat:30.437, lng:120.960, reactors:9, capacity:6620, status:'operating', type:'MIXED',notes:'CNNC. Haiyan, Zhejiang. 9 reactors across 3 phases: Qinshan I (300MWe PWR), II (2×650MWe), III (2 CANDU-6 PHWRs), and Fangjiashan expansion. China\'s first domestically-designed nuclear plant (1991).', since:'1991' },
  { id:'np-fuqing',        name:'Fuqing Nuclear Power Plant',       country:'China',  lat:25.448, lng:119.443, reactors:6, capacity:6090, status:'operating', type:'PWR',  notes:'CNNC. Fujian. First deployment of Hualong One (HPR-1000) — China\'s domestic Gen III design, Units 5&6. CPR-1000 Units 1-4. Exported as CNNC\'s flagship design.', since:'2014' },
  { id:'np-fangchenggang', name:'Fangchenggang Nuclear Power Plant',country:'China',  lat:21.734, lng:108.364, reactors:4, capacity:4720, status:'operating', type:'PWR',  notes:'CGN. Guangxi. 4 × ACPR-1000/Hualong One. Close to Vietnam border. Beibu Gulf cooling. Units 5+6 planned.', since:'2016' },
  { id:'np-taishan',       name:'Taishan Nuclear Power Plant',      country:'China',  lat:22.091, lng:112.573, reactors:2, capacity:3400, status:'operating', type:'EPR',  notes:'CGN/EDF joint venture. Guangdong. 2 × EPR reactors (1,750 MWe each) — world\'s only operational EPRs alongside Flamanville. Unit 1 fuel rod damage (2021) forced power reduction.', since:'2018' },
  { id:'np-sanmen',        name:'Sanmen Nuclear Power Plant',       country:'China',  lat:29.079, lng:121.243, reactors:2, capacity:2548, status:'operating', type:'AP1000',notes:'SNPTC. Zhejiang. First AP1000 reactors in the world (Westinghouse passive safety). Commenced 2018. Demonstrated China\'s ability to complete US-designed advanced reactors.', since:'2018' },

  // ── Russia ────────────────────────────────────────────────────────────────
  { id:'np-balakovo',      name:'Balakovo Nuclear Power Plant',     country:'Russia', lat:52.001, lng:47.973,  reactors:4, capacity:4000, status:'operating', type:'VVER', notes:'Rosenergoatom. Saratov Oblast. 4 × VVER-1000. Russia\'s most powerful nuclear plant. Volga River cooling. Generates 22 TWh/yr.', since:'1986' },
  { id:'np-leningrad',     name:'Leningrad Nuclear Power Plant',    country:'Russia', lat:59.832, lng:28.966,  reactors:6, capacity:5500, status:'operating', type:'RBMK/VVER', notes:'Sosnovy Bor. Units 1-4 RBMK-1000 (similar to Chernobyl), Units 5+6 VVER-1200 (newer design). Gulf of Finland cooling.', since:'1974' },
  { id:'np-novovoronezh',  name:'Novovoronezh Nuclear Power Plant', country:'Russia', lat:51.281, lng:39.214,  reactors:7, capacity:6030, status:'operating', type:'VVER', notes:'Voronezh Oblast. 5 historical + 2 new VVER-1200 (Gen III+). Don River. Prototype for VVER design evolution from 1964.', since:'1964' },
  { id:'np-kola',          name:'Kola Nuclear Power Plant',         country:'Russia', lat:67.457, lng:32.455,  reactors:4, capacity:1760, status:'operating', type:'VVER', notes:'Murmansk Oblast. Arctic Circle. 4 × VVER-440. Imandra Lake cooling. Supplies Kola Peninsula and exports to Finland, Norway. Subject to Kola NPP upgrade program.', since:'1973' },
  { id:'np-kursk',         name:'Kursk Nuclear Power Plant',        country:'Russia', lat:51.671, lng:35.599,  reactors:4, capacity:4000, status:'operating', type:'RBMK', notes:'4 × RBMK-1000 (same Chernobyl-type). Old units being replaced by Kursk II (VVER-1200, under construction). 50km from Ukraine border — targeted by Ukrainian drones.', since:'1977' },
  { id:'np-beloyarsk',     name:'Beloyarsk Nuclear Power Plant',    country:'Russia', lat:56.839, lng:61.332,  reactors:4, capacity:1480, status:'operating', type:'FBR',  notes:'World\'s only commercial fast breeder reactors (BN-600, BN-800). BN-1200 under development. Sverdlovsk Oblast. Fast reactors can breed plutonium fuel and burn nuclear waste.', since:'1964' },
  { id:'np-smolensk',      name:'Smolensk Nuclear Power Plant',     country:'Russia', lat:54.151, lng:32.921,  reactors:3, capacity:3000, status:'operating', type:'RBMK', notes:'3 × RBMK-1000. 500km from Moscow. Desna River. Life extensions granted. Replacement plant (Smolensk II) planned.', since:'1983' },
  { id:'np-rostov',        name:'Rostov Nuclear Power Plant (Volgodonsk)',country:'Russia',lat:47.647,lng:41.748,reactors:4,capacity:4000,status:'operating',type:'VVER',notes:'4 × VVER-1000. Tsimlyanskoye Reservoir. Units 3+4 started 2014-2018. One of Russia\'s newest operating plants.', since:'2001' },
  { id:'np-kalinin',       name:'Kalinin Nuclear Power Plant',      country:'Russia', lat:57.911, lng:35.073,  reactors:4, capacity:4000, status:'operating', type:'VVER', notes:'Tver Oblast. 4 × VVER-1000. Udomlya Lake. Central Russia electricity supply. Life extensions to 2024-2028.', since:'1985' },

  // ── Ukraine ───────────────────────────────────────────────────────────────
  { id:'np-zaporizhzhia',  name:'Zaporizhzhia Nuclear Power Plant', country:'Ukraine',lat:47.507, lng:34.583,  reactors:6, capacity:5700, status:'operating', type:'VVER', notes:'⚠ LARGEST IN EUROPE. 6 × VVER-1000. Occupied by Russia since March 4, 2022. IAEA monitoring mission deployed. Multiple shelling incidents. 3 reactors in cold shutdown. Grave nuclear safety concern.', since:'1984' },
  { id:'np-south-ukraine', name:'South Ukraine Nuclear Power Plant',country:'Ukraine',lat:47.837, lng:31.165,  reactors:3, capacity:3000, status:'operating', type:'VVER', notes:'NNEGC Energoatom. Yuzhnoukrainsk. 3 × VVER-1000. Bug River. Under Ukrainian control. Supplemented by Tashlyk hydro storage. Operating under wartime conditions.', since:'1983' },
  { id:'np-rivne',         name:'Rivne Nuclear Power Plant',        country:'Ukraine',lat:51.327, lng:25.878,  reactors:4, capacity:2835, status:'operating', type:'VVER', notes:'Kuznetsovsk. 2 × VVER-440 + 2 × VVER-1000. Styr River. Switching from Russian fuel to Westinghouse fuel assemblies (Ukraine nuclear independence). Operating.', since:'1981' },
  { id:'np-khmelnitsky',   name:'Khmelnitsky Nuclear Power Plant',  country:'Ukraine',lat:50.303, lng:26.642,  reactors:2, capacity:2000, status:'operating', type:'VVER', notes:'NNEGC Energoatom. 2 × VVER-1000. Units 3+4 using unused Soviet-era pressure vessels under EU-supported completion. Styr River tributary.', since:'1987' },

  // ── Japan ─────────────────────────────────────────────────────────────────
  { id:'np-fukushima',     name:'Fukushima Daiichi (decom.)',       country:'Japan',  lat:37.421, lng:141.032, reactors:6, capacity:0,    status:'shutdown',  type:'BWR',  notes:'⚠ TRIPLE MELTDOWN. March 11, 2011 Tōhoku earthquake and tsunami. Units 1-3 meltdowns. 154,000 evacuated. TEPCO decommissioning 30-40 year project. ALPS treated water discharge started 2023.', since:'1971' },
  { id:'np-kashiwazaki',   name:'Kashiwazaki-Kariwa Nuclear Power', country:'Japan',  lat:37.429, lng:138.602, reactors:7, capacity:8212, status:'shutdown',  type:'BWR',  notes:'Tokyo Electric Power (TEPCO). World\'s largest nuclear power station by capacity (8,212 MWe). All 7 reactors suspended since 2011 Fukushima. NRA restart approval 2023 but local governor vetoes pending.', since:'1985' },
  { id:'np-sendai',        name:'Sendai Nuclear Power Plant',       country:'Japan',  lat:31.836, lng:130.193, reactors:2, capacity:1780, status:'operating', type:'PWR',  notes:'Kyushu Electric. First Japanese plant restarted after post-Fukushima safety upgrades (2015). Kagoshima Prefecture. Under NRA 2013 regulatory framework.', since:'1984' },
  { id:'np-ikata',         name:'Ikata Nuclear Power Plant',        country:'Japan',  lat:33.489, lng:132.312, reactors:3, capacity:1846, status:'operating', type:'PWR',  notes:'Shikoku Electric. Ehime Prefecture. Unit 3 MOX fuel use. Unit 2 decommissioning. Narrow Iyo Nada sea location. Local population concerns about evacuation routes.', since:'1977' },
  { id:'np-genkai',        name:'Genkai Nuclear Power Plant',       country:'Japan',  lat:33.571, lng:130.042, reactors:2, capacity:1440, status:'operating', type:'PWR',  notes:'Kyushu Electric. Saga Prefecture. Units 3+4 restarted. Units 1+2 decommissioned. Important for Kyushu Grid stability.', since:'1975' },

  // ── South Korea ───────────────────────────────────────────────────────────
  { id:'np-kori',          name:'Kori / Shin-Kori Nuclear Complex', country:'S.Korea',lat:35.325, lng:129.298, reactors:7, capacity:7320, status:'operating', type:'PWR',  notes:'KHNP. Busan/Ulsan. 7 operating reactors (Kori 2-4, Shin-Kori 1-4; Kori 1 decommissioned). APR-1400 Korean design. World\'s largest nuclear complex by unit count. Units 5+6 under construction.', since:'1978' },
  { id:'np-wolsong',       name:'Wolsong Nuclear Power Plant',      country:'S.Korea',lat:35.710, lng:129.474, reactors:4, capacity:2779, status:'operating', type:'PHWR', notes:'KHNP. Gyeongju. 4 × CANDU-6 pressurized heavy-water reactors (Canadian design). Wolsong 1 permanently shut 2019. Spent fuel dry storage controversy.', since:'1983' },
  { id:'np-hanbit',        name:'Hanbit (Yeonggwang) Nuclear Plant', country:'S.Korea',lat:35.411, lng:126.424, reactors:6, capacity:5900, status:'operating', type:'PWR',  notes:'KHNP. South Jeolla. 6 × OPR-1000/APR-1400 Korean domestic design. One of South Korea\'s largest. Yellow Sea.', since:'1986' },
  { id:'np-hanul',         name:'Hanul (Ulchin) / Shin-Hanul',      country:'S.Korea',lat:37.097, lng:129.383, reactors:8, capacity:8700, status:'operating', type:'PWR',  notes:'KHNP. North Gyeongsang. Hanul 1-6 (OPR-1000) + Shin-Hanul 1-2 (APR-1400). Units 3+4 under construction. East Sea. Korea\'s largest operating complex.', since:'1988' },

  // ── India ─────────────────────────────────────────────────────────────────
  { id:'np-kudankulam',    name:'Kudankulam Nuclear Power Plant',   country:'India',  lat:8.172,  lng:77.713,  reactors:4, capacity:4000, status:'operating', type:'VVER', notes:'NPCIL + Rosatom. Tamil Nadu. Units 1+2 VVER-1000 operating. Units 3+4 under construction. India\'s largest nuclear plant. Arabiian Sea. Controversial protests during construction.', since:'2013' },
  { id:'np-kaiga',         name:'Kaiga Nuclear Generating Station', country:'India',  lat:14.853, lng:74.444,  reactors:4, capacity:880,  status:'operating', type:'PHWR', notes:'NPCIL. Karnataka. 4 × 220 MWe PHWR (Indian design). Kali River. Set world record for continuous operation of PHWR (941 days, Unit 1).', since:'1999' },
  { id:'np-tarapur',       name:'Tarapur Atomic Power Station',     country:'India',  lat:19.834, lng:72.654,  reactors:4, capacity:1400, status:'operating', type:'BWR/PHWR',notes:'NPCIL. Maharashtra. India\'s first nuclear plant (1969, US-built GE BWRs) + 2 Indian PHWR-540s. Arabian Sea coast.', since:'1969' },
  { id:'np-rajasthan',     name:'Rajasthan Atomic Power Station',   country:'India',  lat:24.866, lng:75.604,  reactors:6, capacity:1180, status:'operating', type:'PHWR', notes:'NPCIL. Kota, Rajasthan. 6 × PHWR (220-700 MWe). Chambal River. Original CANDU design, now Indianized. Units 7+8 under construction (PHWR-700).', since:'1973' },

  // ── Canada ────────────────────────────────────────────────────────────────
  { id:'np-bruce',         name:'Bruce Nuclear Generating Station', country:'Canada', lat:44.320, lng:-81.597, reactors:8, capacity:6232, status:'operating', type:'PHWR', notes:'Bruce Power. Largest operating nuclear facility in the world by total installed capacity. 8 × CANDU-6. Lake Huron, Ontario. Life Extension Project to 2064.', since:'1977' },
  { id:'np-darlington',    name:'Darlington Nuclear Generating Station',country:'Canada',lat:43.873,lng:-78.718,reactors:4,capacity:3524,status:'operating',type:'PHWR',notes:'OPG. 4 × CANDU-6 (CANDU-9 sized). Lake Ontario, Clarington. Major refurbishment 2016-2025. Long-term licensing to 2055. First SMR planned on site.', since:'1990' },
  { id:'np-pickering',     name:'Pickering Nuclear Generating Station',country:'Canada',lat:43.810,lng:-79.073,reactors:4,capacity:2064,status:'operating',type:'PHWR',notes:'OPG. Lake Ontario, east of Toronto. 4 × CANDU units (B units operating). Planned shutdown extended to 2026 due to Ontario energy needs. World\'s largest city adjacent to nuclear plant.', since:'1971' },

  // ── UK ────────────────────────────────────────────────────────────────────
  { id:'np-hinkley-c',     name:'Hinkley Point C (under construction)',country:'UK', lat:51.207, lng:-3.135,  reactors:2, capacity:3260, status:'under_construction',type:'EPR',notes:'EDF/CGN JV. Somerset. 2 × EPR (1,630 MWe). Most expensive power plant ever built (~£33bn+). First new UK reactor since 1995. Grid connection expected 2029-2030. French/Chinese joint investment.', since:'2017' },
  { id:'np-sizewell-b',    name:'Sizewell B',                         country:'UK',  lat:52.214, lng:1.620,   reactors:1, capacity:1188, status:'operating', type:'PWR',  notes:'EDF. Suffolk. UK\'s only PWR. North Sea cooling. Sizewell C (2 × EPR) proposed on same site. License to 2035 extended to 2055.', since:'1995' },
  { id:'np-heysham',       name:'Heysham 1+2 Nuclear Power Stations', country:'UK',  lat:54.027, lng:-2.918,  reactors:4, capacity:2440, status:'operating', type:'AGR',  notes:'EDF. Lancashire. 2 × 2 AGR units (Advanced Gas-cooled Reactor — British design). Irish Sea. Life extensions granted to 2028-2030. AGRs use CO2 coolant and graphite moderator.', since:'1983' },
  { id:'np-torness',       name:'Torness Nuclear Power Station',      country:'UK',  lat:55.966, lng:-2.436,  reactors:2, capacity:1364, status:'operating', type:'AGR',  notes:'EDF. East Lothian, Scotland. 2 × AGR. North Sea. License to 2030. 100% Scottish power supply when running. Concerns from SNP about Scottish independence.', since:'1988' },
  { id:'np-hartlepool',    name:'Hartlepool Nuclear Power Station',   country:'UK',  lat:54.638, lng:-1.188,  reactors:2, capacity:1210, status:'operating', type:'AGR',  notes:'EDF. Teesside. 2 × AGR. North Sea. License extension to 2026, now to 2027. EDF reviewing longer operation.', since:'1983' },

  // ── Sweden ────────────────────────────────────────────────────────────────
  { id:'np-forsmark',      name:'Forsmark Nuclear Power Plant',      country:'Sweden', lat:60.408, lng:18.173, reactors:3, capacity:3149, status:'operating', type:'BWR',  notes:'Vattenfall. Uppsala County. 3 × Swedish BWRs. Baltic Sea. Provides ~5% of Swedish electricity. Reactor safety upgrade program ongoing. License to 2050.', since:'1980' },
  { id:'np-ringhals',      name:'Ringhals Nuclear Power Plant',      country:'Sweden', lat:57.260, lng:12.104, reactors:2, capacity:1700, status:'operating', type:'PWR',  notes:'Vattenfall. Halland County. Units 3+4 (PWR) operating. Units 1+2 closed 2019-2020. Kattegat Sea cooling. Life extension to 2040s under consideration.', since:'1975' },
  { id:'np-oskarshamn',    name:'Oskarshamn Nuclear Power Plant',    country:'Sweden', lat:57.417, lng:16.671, reactors:1, capacity:1400, status:'operating', type:'BWR',  notes:'OKG. Kalmar County. Unit 3 only operating (world\'s largest single BWR at 1,400 MWe). Units 1+2 closed 2017. Baltic Sea. Sweden reversing nuclear phase-out policy (2024).', since:'1972' },

  // ── Finland ───────────────────────────────────────────────────────────────
  { id:'np-olkiluoto',     name:'Olkiluoto Nuclear Power Plant',     country:'Finland',lat:61.235, lng:21.446, reactors:3, capacity:4335, status:'operating', type:'BWR/EPR',notes:'TVO. Eurajoki. Units 1+2 BWRs + Unit 3 EPR (1,600 MWe, first EPR worldwide to reach commercial operation March 2023, 13 years late). Baltic Sea. Provides ~35% of Finnish electricity.', since:'1979' },
  { id:'np-loviisa',       name:'Loviisa Nuclear Power Plant',       country:'Finland',lat:60.404, lng:26.358, reactors:2, capacity:1000, status:'operating', type:'VVER', notes:'Fortum. Gulf of Finland. 2 × Soviet-designed VVER-440 with Finnish safety upgrades. Most Western-modified Soviet plants. License to 2027-2030, extended.', since:'1977' },

  // ── Belgium ───────────────────────────────────────────────────────────────
  { id:'np-doel',          name:'Doel Nuclear Power Plant',          country:'Belgium',lat:51.329, lng:4.260,  reactors:4, capacity:2919, status:'operating', type:'PWR',  notes:'Engie. Waasland, Antwerp. 4 × PWR (Belgian design). Scheldt River. Long political drama over closure/extension. Belgian parliament voted to extend Doel 4 and Tihange 3 to 2035.', since:'1975' },
  { id:'np-tihange',       name:'Tihange Nuclear Power Plant',       country:'Belgium',lat:50.526, lng:5.275,  reactors:2, capacity:2000, status:'operating', type:'PWR',  notes:'Engie. Huy, Liège. Meuse River. Tihange 2 had controversial micro-cracks (hydrogen flaking) in reactor vessel. Germany demanded closure. Extended to 2035.', since:'1975' },

  // ── Other Europe ──────────────────────────────────────────────────────────
  { id:'np-cernavoda',     name:'Cernavodă Nuclear Power Plant',     country:'Romania', lat:44.321, lng:28.057, reactors:2, capacity:1413, status:'operating', type:'PHWR', notes:'Nuclearelectrica. Danube River, Constanța. 2 × CANDU-6. Units 3+4 planned with US and Canadian support. Romania reversing from Russian energy dependence.', since:'1996' },
  { id:'np-dukovany',      name:'Dukovany Nuclear Power Plant',      country:'Czechia', lat:49.088, lng:16.148, reactors:4, capacity:2040, status:'operating', type:'VVER', notes:'ČEZ. South Moravia. 4 × VVER-440. Jihlava River. New unit (Dukovany 5) — US/Korean vendors bidding after Czech-Russia rift. Extension to 2035-2037.', since:'1985' },
  { id:'np-temelin',       name:'Temelín Nuclear Power Plant',       country:'Czechia', lat:49.181, lng:14.374, reactors:2, capacity:2160, status:'operating', type:'VVER', notes:'ČEZ. South Bohemia. 2 × VVER-1000. Extensive Western safety upgrades during construction. Vltava River. Proposed Units 3+4.', since:'2002' },
  { id:'np-paks',          name:'Paks Nuclear Power Plant',          country:'Hungary', lat:46.574, lng:18.856, reactors:4, capacity:2040, status:'operating', type:'VVER', notes:'MVM. Danube River. 4 × VVER-440. Provides 50% of Hungary\'s electricity. Paks II (2 × VVER-1200) being built by Rosatom — only new EU nuclear project with Russia despite sanctions debate.', since:'1982' },
  { id:'np-mochovce',      name:'Mochovce Nuclear Power Plant',      country:'Slovakia',lat:48.414, lng:18.527, reactors:4, capacity:1854, status:'operating', type:'VVER', notes:'SE/EPH. 2 × VVER-440 (operating) + 2 × VVER-440 (Units 3+4 completed 2022-2023 after 30 years of construction). Nitra River.', since:'1998' },
  { id:'np-kozloduy',      name:'Kozloduy Nuclear Power Plant',      country:'Bulgaria',lat:43.797, lng:23.786, reactors:2, capacity:2000, status:'operating', type:'VVER', notes:'NEK. Danube River. Units 5+6 (VVER-1000) operating. Units 1-4 (VVER-440) closed under EU accession condition. Provides 33% of Bulgarian electricity. New unit discussions.', since:'1974' },
  { id:'np-goesgen',       name:'Gösgen Nuclear Power Plant',        country:'Switzerland',lat:47.366,lng:7.971,reactors:1, capacity:1010, status:'operating', type:'PWR',  notes:'KKG. Aarau canton. 1 × Westinghouse PWR. Aare River. Swiss voted to phase out nuclear (2017) but no date set. Gösgen may operate to 2050.', since:'1979' },
  { id:'np-beznau',        name:'Beznau Nuclear Power Plant',        country:'Switzerland',lat:47.523,lng:8.115,reactors:2, capacity:730,  status:'operating', type:'PWR',  notes:'Axpo. Aargau. 2 × Westinghouse PWR (373/380 MWe). World\'s oldest operating nuclear power stations (Unit 1 = 1969). Aare River. Pressure vessel inspection disputes.', since:'1969' },

  // ── Spain ─────────────────────────────────────────────────────────────────
  { id:'np-almaraz',       name:'Almaraz Nuclear Power Plant',       country:'Spain',  lat:39.809, lng:-5.695, reactors:2, capacity:2010, status:'operating', type:'PWR',  notes:'Iberdrola/Endesa. Extremadura. Tagus River. Units 1+2 (900 MWe each). License to 2027-2028. Extension debate ongoing. Portugal objects to continued operation.', since:'1981' },
  { id:'np-asco',          name:'Ascó Nuclear Power Plant',          country:'Spain',  lat:41.200, lng:0.569,  reactors:2, capacity:2010, status:'operating', type:'PWR',  notes:'Endesa. Catalonia. Ebro River. 2 × 1,005 MWe PWR. License to 2030-2031.', since:'1984' },
  { id:'np-cofrentes',     name:'Cofrentes Nuclear Power Plant',     country:'Spain',  lat:39.247, lng:-1.061, reactors:1, capacity:1092, status:'operating', type:'BWR',  notes:'Iberdrola. Valencia. 1 × GE BWR. Júcar River. License to 2030. Provides 8% of Spain\'s electricity.', since:'1984' },

  // ── South America ─────────────────────────────────────────────────────────
  { id:'np-atucha',        name:'Atucha Nuclear Power Plant',        country:'Argentina',lat:-33.970,lng:-59.207,reactors:2,capacity:1108,status:'operating',type:'PHWR',notes:'NASA. Buenos Aires Province. Paraná River. Units 1+2 (Siemens-designed PHWR). Atucha II delayed 37 years (finished 2014). Argentina has indigenous nuclear capability.', since:'1974' },
  { id:'np-angra',         name:'Angra Nuclear Power Plant',         country:'Brazil', lat:-23.008, lng:-44.457, reactors:2, capacity:1990, status:'operating', type:'PWR',  notes:'Eletronuclear. Rio de Janeiro state. Units 1 (Westinghouse, 1985) + 2 (KWU/Siemens, 2001). Angra 3 under construction (stalled). Atlantic coast. Brazil has uranium enrichment capability.', since:'1985' },

  // ── Middle East / Africa / Other ─────────────────────────────────────────
  { id:'np-koeberg',       name:'Koeberg Nuclear Power Station',     country:'S.Africa',lat:-33.659,lng:18.434, reactors:2, capacity:1860, status:'operating', type:'PWR',  notes:'Eskom. Cape Town. Africa\'s only nuclear power plant. Atlantic Ocean cooling. 2 × Framatome PWRs. Supply critical for Cape Town grid. 20-year life extension granted 2023.', since:'1984' },
  { id:'np-bushehr',       name:'Bushehr Nuclear Power Plant',       country:'Iran',   lat:28.831, lng:50.891,  reactors:2, capacity:2000, status:'operating', type:'VVER', notes:'AEOI/Rosatom. Persian Gulf. Unit 1 (VVER-1000) operational since 2011. Unit 2 under construction. Iran\'s only commercial reactor. US/Western sanctions complicated construction for 35 years.', since:'2011' },
  { id:'np-barakah',       name:'Barakah Nuclear Power Plant',       country:'UAE',    lat:23.957, lng:52.218,  reactors:4, capacity:5600, status:'operating', type:'APR1400',notes:'ENEC/KEPCO. Abu Dhabi. First Arab nuclear power plant. 4 × Korean APR-1400. Units 1-4 online 2020-2024. Arabian Gulf. Provides 25% of UAE electricity. Controversial in regional nuclear proliferation context.', since:'2020' },
  { id:'np-laguna-verde',  name:'Laguna Verde Nuclear Power Plant',  country:'Mexico', lat:19.727, lng:-96.396, reactors:2, capacity:1610, status:'operating', type:'BWR',  notes:'CFE. Veracruz. Gulf of Mexico. 2 × GE BWR-5. Mexico\'s only nuclear plant. Units 1+2 extended to 2044-2046. 4.3% of Mexico\'s electricity.', since:'1990' },
  { id:'np-el-dabaa',      name:'El Dabaa Nuclear Power Plant',      country:'Egypt',  lat:31.022, lng:28.432,  reactors:4, capacity:4800, status:'under_construction',type:'VVER',notes:'NPPA/Rosatom. Mediterranean coast. 4 × VVER-1200. Construction started 2022. Egypt\'s first nuclear plant — would make it 3rd African nuclear state. $25 billion Russian loan financing.', since:'2022' },
  { id:'np-akkuyu',        name:'Akkuyu Nuclear Power Plant',        country:'Turkey', lat:36.124, lng:33.542,  reactors:4, capacity:4800, status:'under_construction',type:'VVER',notes:'Rosatom/AKKUYU NüGS. Mediterranean coast (Mersin Province). 4 × VVER-1200. Turkey\'s first nuclear plant. Build-Own-Operate model. Unit 1 first fuel load 2023. Earthquake zone concerns.', since:'2021' },
  { id:'np-rooppur',       name:'Rooppur Nuclear Power Plant',       country:'Bangladesh',lat:24.066,lng:89.047, reactors:2, capacity:2400, status:'under_construction',type:'VVER',notes:'BPDB/Rosatom. Pabna, Padma River. 2 × VVER-1200. Bangladesh\'s first nuclear plant. $12.65bn Russian loan. Unit 1 expected 2025-2026. Flooding and seismic zone proximity.', since:'2017' },
  { id:'np-kanupp',        name:'Chashma Nuclear Power Complex',     country:'Pakistan',lat:32.395,lng:71.468,  reactors:4, capacity:1212, status:'operating', type:'PWR',  notes:'PAEC. Punjab. 4 × Chinese-designed (CNP-300/ACP-1000) reactors. Indus River. Chashma 5 (Hualong One) under construction. China-Pakistan nuclear cooperation outside NSG guidelines.', since:'2000' },
]

export const PLANT_STATUS_COLORS: Record<NuclearPlant['status'], string> = {
  operating:          '#ffdd00',
  under_construction: '#ff8800',
  shutdown:           '#445566',
  planned:            '#336688',
}
