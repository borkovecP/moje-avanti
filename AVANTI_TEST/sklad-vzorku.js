'use strict';
window.avSampleWarehouse=Object.freeze({api:1,version:'1.0.5',mount(host,bridge){
 const {getSampleCatalog,saveSampleCatalog,localToday,sampleQuantity,avBranches,askCodesForNewSample,renderSampleManager,getDetachedSamples}=bridge;
 host.innerHTML="<div id=\"swPanel\" class=\"panel wh-panel\" hidden>\n<style>\n#swPanel [hidden]{display:none!important}\n#swPanel .wh-toolbar{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}\n#swPanel .wh-toolbar>*{min-width:0;max-width:100%;min-height:42px}\n#swPanel input,#swPanel select{padding:9px;border:1px solid #ccd5dc;border-radius:8px;font-size:16px;background:white;color:#192f45}\n#swPanel input[type=number]{width:94px}\n#swPanel small{display:block;color:#637386;margin-top:4px}\n#swPanel .loss{color:#ae2034;font-weight:700}\n#swPanel .gain{color:#137256;font-weight:700}\n#swPanel .wh-table td{vertical-align:middle}\n#swPanel tr:hover{background:#f4f8fa}\n#swPanel .wh-table td:first-child{min-width:145px}\n#swPanel .wh-table td.num{white-space:nowrap}\n#swPanel .wh-table button{padding:8px}\n#swPanel #swQuery{flex:1 1 200px}\n#swPanel #swSummary{padding:12px;background:#eef5f8;color:#213b50;border-radius:9px}\n#warehouseView #swPanel .wh-table.sw-stock{max-width:920px;table-layout:fixed}\n#warehouseView #swPanel .sw-stock th:nth-child(2),#warehouseView #swPanel .sw-stock td:nth-child(2){width:170px;text-align:center;white-space:nowrap}\n#warehouseView #swPanel .sw-stock th:nth-child(3),#warehouseView #swPanel .sw-stock td:nth-child(3){width:110px;text-align:center}\n#warehouseView #swPanel .sw-stock td:nth-child(2) b{font-size:20px;font-variant-numeric:tabular-nums}\n@media(max-width:650px){#warehouseView #swPanel .wh-table.sw-stock{min-width:320px}#warehouseView #swPanel .sw-stock th:nth-child(2),#warehouseView #swPanel .sw-stock td:nth-child(2){width:95px;white-space:normal}#warehouseView #swPanel .sw-stock th:nth-child(3),#warehouseView #swPanel .sw-stock td:nth-child(3){width:78px}#warehouseView #swPanel .sw-stock td:nth-child(2) b{font-size:18px}}\n</style>\n<div class=\"wh-top\"><h2>Sklad vzorků</h2><button class=\"secondary\" id=\"swBack\">← Sklady</button></div>\n<details class=\"wh-form\" id=\"swTools\">\n<summary style=\"cursor:pointer;font-weight:600\">Číselník a záloha TEST</summary>\n<p id=\"swSourceState\" role=\"status\"></p>\n<div class=\"wh-toolbar\">\n<button type=\"button\" class=\"secondary\" id=\"swSource\">Doplnit z Moje AVANTI</button>\n<button type=\"button\" id=\"swChoose\">Načíst jen číselník</button>\n<input hidden id=\"swFile\" type=\"file\" accept=\".json,application/json\">\n</div>\n<p class=\"wh-muted\">Z úplné zálohy JSON se doplní pouze chybějící položky. Stávající počty, zákazníci a návštěvy zůstanou beze změny.</p>\n<div class=\"wh-toolbar\"><button type=\"button\" class=\"secondary\" id=\"swBackup\">Zálohovat TEST</button><button type=\"button\" class=\"secondary\" id=\"swRestore\">Obnovit celý TEST</button></div>\n<p class=\"wh-muted\">Pro přenos zákazníků, návštěv i skladu ze Safari do Docku použij úplnou zálohu TEST. Obnova nahradí zdejší testovací data. Poznámky se zálohují samostatně.</p>\n</details>\n<div class=\"wh-toolbar\" id=\"swModes\">\n<button data-mode=\"stock\">Stav skladu</button><button data-mode=\"in\">Příjem</button><button data-mode=\"count\">Inventura</button><button data-mode=\"out\">Výdej na firmu</button><button data-mode=\"log\">Historie pohybů</button><button data-mode=\"add\">+ Nová položka</button>\n</div>\n<p class=\"wh-muted\" id=\"swHint\"></p>\n<div class=\"wh-toolbar\">\n<select id=\"swCat\" aria-label=\"Kategorie\"></select>\n<select id=\"swKind\" aria-label=\"Provedení\"></select>\n<select id=\"swSort\" aria-label=\"Řazení položek\"><option value=\"name\">Řazení: podle názvu</option><option value=\"qtyAsc\">Množství: od nejmenšího</option><option value=\"qtyDesc\">Množství: od největšího</option></select>\n<input type=\"search\" id=\"swQuery\" placeholder=\"Hledat název nebo číslo…\" aria-label=\"Hledat\">\n</div>\n<form id=\"swNew\" class=\"wh-form\" hidden>\n<label class=\"field\">Název položky<input id=\"swName\" required maxlength=\"120\"></label>\n<button>Přidat do databáze</button>\n</form>\n<div id=\"swBody\">\n<div id=\"swSummary\" role=\"status\"></div>\n<div class=\"wh-toolbar\" id=\"swSaveBar\" hidden>\n<input id=\"swDate\" type=\"date\" aria-label=\"Datum\">\n<input id=\"swNote\" maxlength=\"250\" placeholder=\"Poznámka\" aria-label=\"Poznámka\">\n<button id=\"swSave\">Uložit</button><button class=\"secondary\" id=\"swCancel\">Zrušit</button>\n</div>\n<div class=\"wh-scroll\"><table class=\"wh-table\"><thead id=\"swHead\"></thead><tbody id=\"swRows\"></tbody></table></div>\n</div></div>\n";
const el=id=>document.getElementById('sw'+id);
const importButton=document.createElement('button');importButton.type='button';importButton.className='secondary';importButton.textContent='Import skladových karet 801';el('Tools').appendChild(importButton);importButton.hidden=true;
const resetButton=document.createElement('button');resetButton.type='button';resetButton.className='secondary';resetButton.textContent='Vynulovat sklad TEST';el('Tools').appendChild(resetButton);
resetButton.onclick=()=>{
 if(!bridge.connected()||entries.size)return alert('Ověř připojení a dokonči rozepsaný pohyb.');
 if(!confirm('Vynulovat všechny skladové počty TEST a odstranit ruční skladové pohyby? Číselník a evidence zákazníků zůstanou.'))return;
 const c=getSampleCatalog(), ids=new Set(c.stockResetIgnored||[]);
 const collect=e=>{if(e.sw278&&e.id)ids.add(e.id)};
 for(const customer of bridge.getCustomers())for(const e of customer.sampleEvents||[])collect(e);
 for(const e of getDetachedSamples())collect(e);
 for(const v of bridge.getVisits())for(const e of v.av273SampleEvents||[])collect(e);
 c.stock278=[];c.stockResetIgnored=[...ids];
 try{saveSampleCatalog(c);switchTo('stock',true);message('Sklad TEST vynulován.')}catch(e){alert(e.message)}
};
const importData=[["*KU-SMARTSTRAND", "KUFR SMARTSTRAND LANO 2022-2024", 0], ["*KU-SMARTSTRAND 3", "KUFR SMARTSTRAND 3 LANO 2025-2029", 1], ["*ORC MD017-003", "MD017-003 ORAC DUROFOAM DISPLAY", 0], ["*STOJ-ECO55", "STOJAN VINYL ECO55 (na 16ks lamel) 2022-2023", 0], ["*STOJ-ECO55 ATYP", "STOJAN VINYL ECO55 (na 16ks lamel) 2022-2023 ATYP", 0], ["*STOJ-VINYL ONE. XL", "STOJAN VINYL ONEFLOR VIP XL 2022-2023", 0], ["*STOJ-VINYL ONEFLOR", "STOJAN VINYL ONEFLOR VIP 2022-2023", 0], ["*VZ-2TEC2", "SADA VZORKŮ 2tec2 20x20cm 2025-2026", 1], ["*VZ-2TEC2 BR.HYB/INF", "VZOR. BROŽURA 2tec2 - HYBRID + INFINITE 2025-2026", 1], ["*VZ-2TEC2 BR.MINERAL", "VZOR. BROŽURA 2tec2 - MINERALS 2025-2026", 0], ["*VZ-2TEC2 KN.ALHAMBR", "VZOR. KNIHA 2tec2 - ALHAMBRA/PALMA  2025-2026", 0], ["*VZ-2TEC2 KN.COLORFU", "VZOR. KNIHA 2tec2 - COLORFUL 2025-2026", 0], ["*VZ-2TEC2 KN.HYBRID", "VZOR. KNIHA 2tec2 - HYBRID/INFINITE (UNIVERSE) 2025-2026", 0], ["*VZ-2TEC2 KN.MARBLE", "VZOR. KNIHA 2tec2 - MARBLE/DESERT/SILVA 2025-2026", 0], ["*VZ-2TEC2 KN.STRATA", "VZOR. KNIHA 2tec2 - STRATA 2025-2026", 0], ["*VZ-ARID 20X20", "VZOREK 2tec2 ARID (Cracked Earth) 20x20cm (1ks) 2025-2026", 1], ["*VZ-COAL 20X20", "VZOREK 2tec2 COAL (Strata) 20x20cm (1ks) 2025-2026", 1], ["*VZ-DIAMOND 20X20", "VZOREK 2tec2 DIAMOND (Barcode) 20x20cm (1ks) 2025-2026", 1], ["*VZ-FIOR 20X20", "VZOREK 2tec2 FIOR (Marble) 20x20cm (1ks) 2025-2026", 1], ["*VZ-GOBI 20X20", "VZOREK 2tec2 GOBI (Desert) 20x20cm (1ks) 2025", 1], ["*VZ-ITC KN. ELEGANCE", "VZOR. KNIHA ITC ELEGANCE 2026-2029", 0], ["*VZ-ITC KN. ESSENCE", "VZOR. KNIHA ITC ESSENCE 2026-2029", 0], ["*VZ-ITC KN. GALAXY", "VZOR. KNIHA ITC GALAXY 2026-2029", 0], ["*VZ-JUNO 20X20", "VZOREK 2tec2 JUNO (Infinite) 20x20cm (1ks) 2025-2026", 1], ["*VZ-KU CREA. 2028", "KUFR CREATUFT 2025-2028", 0], ["*VZ-KU FASCINATION", "KUFR FASCINATION #1 2024-2027", 0], ["*VZ-KU INFL. HOME", "KUFR INFLOOR HOME COLLECTION 2022-2024", 1], ["*VZ-KU IVC LOGITEX", "KUFR LOGITEX ULTIMATE 2025-2026", 0], ["*VZ-KU LAN PILOTIS2", "KUFR LANO PILOTIS 2 2024-2027", 0], ["*VZ-KU LANO PILOTIS", "KUFR LANO PILOTIS 2019-2023", 0], ["*VZ-KU LANO X.", "KUFR LANO X  2018-2022", 0], ["*VZ-KU LANO X. 2024", "KUFR LANO X  2024-2027", 0], ["*VZ-KU NOR STAY 2023", "KUFR NOR STAY COLLECTION 2023-2026", 1], ["*VZ-KU TASIBEL", "KUFR TASIBEL 2024-2028", 0], ["*VZ-KU VOR PASS. 22", "KUFR VORWERK PASSION 2022", 0], ["*VZ-KU VOR PASS. 25", "KUFR VORWERK PASSION 2026-2029", 0], ["*VZ-KU VOR PROJECT.", "KUFR VORWERK PROJECTION #1 2025-2028", 0], ["*VZ-KU VORWERK B2B", "KUFR VORWERK Best Of Contract", 0], ["*VZ-LAN AVE SET", "VZOREK LAN AVENUE III RUNNER SET 34x25", 0], ["*VZ-LAN KN.BAS", "VZOR. KNIHA LAN BASALT VINTAGE X-CONCEPT", 0], ["*VZ-LAN KN.CAR.", "VZOR. KNIHA LAN CARVE CONCEPT", 0], ["*VZ-LAN KN.MAT", "VZOR. KNIHA LAN MATRIX - celá kolekce", 0], ["*VZ-LAN KN.SCA", "VZOR. KNIHA LAN SCALA - celá kolekce", 1], ["*VZ-LAN KN.SOF", "VZOR. KNIHA LAN SOFIA SMARTSTRAND FOREVER CLEAN", 0], ["*VZ-LAN KN.ZEN", "VZOR. KNIHA LAN ZEN CONTRACT", 0], ["*VZ-LAN KN.ZEN.DES.", "VZOR. KNIHA LAN ZEN DESIGN CONCEPT", 0], ["*VZ-LAN KN.ZEN.FUS.", "VZOR. KNIHA LAN ZEN FUSION CONTRACT", 0], ["*VZ-LAN SPE ELE", "VZOREK LAN SPE 0462 - ELEGANCE 30/40cm", 2], ["*VZ-LAN SPE PUR", "VZOREK LAN SPE 0462 - PURE 30/40cm", 2], ["*VZ-METEOR 20X20", "VZOREK 2tec2 METEOR (Hybrid) 20x20cm (1ks) 2023-2024", 1], ["*VZ-MOON. N. OR. 20X", "VZOREK 2tec2 MOONLESS NIGHT ORANGE (Stripes) 20x20cm (1ks) 2023-2024", 1], ["*VZ-MORION B. 20X20", "VZOREK 2tec2 MORION BROWN (Lustre) 20x20cm (1ks) 2023-2024", 1], ["*VZ-OLIVE 20X20", "VZOREK 2tec2 OLIVE (Silva) 20x20cm (1ks) 2023-2024", 1], ["*VZ-ONE AR-HOME30", "VZOR. KNIHA ONE HOME30", 0], ["*VZ-ONE AR-HOME30GC", "VZOR. KARTA ONE HOME30", 1], ["*VZ-ONE AR-WRK55", "VZOR. KNIHA ONE WORKSHOP 55", 0], ["*VZ-ONE AR-WRK55GC", "VZOR. KARTA ONE WORKSHOP 55", 1], ["*VZ-ONE ECOLAY70 25", "VZOR. KNIHA ONE ECOLAY 70 2025-2026", 0], ["*VZ-OYSTER 20X20", "VZOREK 2tec2 OYSTER (Herringbone) 20x20cm (1ks) 2023-2024", 1], ["*VZ-RIN KN.CUT", "VZOR. KNIHA RINOS CUT LENGTHS 2023-2025", 1], ["*VZ-SCALA OPTIMA", "V-vzorky SCALA OPTIMA10x30 2026-2027", 0], ["*VZ-TAP BOX KUSOVKY", "TAPIBEL BOX KUSOVKY", 0], ["*VZ-TAP BOX SIGNATUR", "TAPIBEL BOX SIGNATURE", 0], ["*VZ-TAP CLASSIC", "VZORNÍK TAP CLASSIC 2023-2024", 0], ["*VZ-TAP KN.ARTISAN", "VZOR. KNIHA TAP ARTISAN TWEED 2022-2023", 0], ["*VZ-TAP KN.BELFLOR", "VZOR. KNIHA TAP BELFLOR SDN LUXE 2022-2023", 0], ["*VZ-TAP KN.COBAL CRE", "VZOR. KNIHA TAP COBALT CREATION 2022", 0], ["*VZ-TAP KN.COBAL SDN", "VZOR. KNIHA TAP COBALT SDN 2022", 1], ["*VZ-TAP KN.COUNTRY", "VZOR. KNIHA TAP COUNTRY SDN 2023-2024", 0], ["*VZ-TAP KN.CROSSLINE", "VZOR. KNIHA TAP CROSSLINE 2025-2026", 0], ["*VZ-TAP KN.DIAMOND", "VZOR. KNIHA TAP DIAMOND ART 2022-2023", 1], ["*VZ-TAP KN.DIPLOMAT", "VZOR. KNIHA TAP DIPLOMAT 2024-2026", 2], ["*VZ-TAP KN.ELEMENT.", "VZOR. KNIHA TAP ELEMENTAL 2025-2026", 0], ["*VZ-TAP KN.ELEMENTAL", "VZOR. KNIHA TAP ELEMENTAL DESIGN COLLECTION 2025-2026", 0], ["*VZ-TAP KN.ELITE DE", "VZOR. KNIHA ELITE+ DE 2021", 0], ["*VZ-TAP KN.EXPRESS", "VZOR. KNIHA TAP EXPRESSION 2022", 0], ["*VZ-TAP KN.GROOVEII", "VZOR. KNIHA TAP GROOVE/GROOVE TONES 2022-2023", 0], ["*VZ-TAP KN.GROOVEIII", "VZOR. KNIHA TAP GROOVE BRICK & GROVE TONES 2024-2026", 0], ["*VZ-TAP KN.GRUNGE", "VZOR. KNIHA TAP GRUNGE 2022", 0], ["*VZ-TAP KN.HEXAGON", "VZOR. KNIHA TAP HEXAGON ART 2022", 0], ["*VZ-TAP KN.MILANOII", "VZOR. KNIHA TAP MILANO II 2022-2023", 2], ["*VZ-TAP KN.NIMBUS", "VZOR. KNIHA TAP NIMBUS 2025-2026", 0], ["*VZ-TAP KN.OAK", "VZOR. KNIHA TAP OAK 2023-2024", 0], ["*VZ-TAP KN.PRESI2022", "VZOR. KNIHA TAP PRESIDENT E 2022-2023", 0], ["*VZ-TAP KN.RELINED", "VZOR. KNIHA TAP RELINED 2022", 1], ["*VZ-TAP KN.SHORELINE", "VZOR. KNIHA TAP SHORELINE 2022-2023", 1], ["*VZ-TAP KN.SIENNA", "VZOR. KNIHA TAP SIENNA 2025-2026", 0], ["*VZ-TAP KN.URBAN", "VZOR. KNIHA TAP URBAN TEXTURES 2022-2023", 1], ["*VZ-TAP KN.VINTAGE", "VZOR. KNIHA TAP VINTAGE 2023-2024", 0], ["*VZ-TAP KUSOVKA", "TAPIBEL MINIKUSOVKA (1KS)", 0], ["*VZ-ZENITH 20X20", "VZOREK 2tec2 ZENITH (Colourful) 20x20cm (1ks) 2023-2024", 1], ["*VZ. LAN. SMARTS. KA", "KARTY LANO SMARTSTRAND DO STOJANU LANO PŘEKLÁPĚCÍ", 0], ["*VZ. LANO MAISONS", "KNIHA LANO - MAISON S 2023-2025", 2], ["*VZ. LANO MOOD", "KNIHA LANO - MOOD CARPETS", 0], ["*VZ. LANO X. KART 24", "KARTY LANO X DO STOJANU LANO PŘEKLÁPĚCÍ 2024-2027", 0], ["*VZ. ONE MERCURY", "VZORNÍK KOLEKCE MERCURY 2.0", 1], ["*VZ. OST KASHQAI", "VZORKY OSTA KASHQAI 20x30", 0], ["*VZ.JOB BAR PRIMA", "BAREVNICE JOBET PRIMA 2025-2028", 0], ["*VZ.JOB BAR PRIME", "BAREVNICE JOBET PRIME 2025-2028", 0], ["553-007-40X60", "ROHOŽKA 553 Briljant - 007 antracit 40x60cm", 0], ["553-012-40X60", "ROHOŽKA 553 Briljant - 012 hnědá 40x60cm", 0], ["553-015-40X60", "ROHOŽKA 553 Briljant - 015 černá 40x60cm", 1], ["ČP-CLEAN & DRY KAPSL", "JAMES FLOOR CLEANER CLEAN & QUICK DRY -KAPSLE - čistič pro každodenní čištění na vinyl, PVC", 3], ["ČP-HADŘÍK NA SKVRNY", "HADŘÍK NA SKVRNY", 0], ["ČP-REMOVER 250 ML", "JAMES REMOVER 250 ml - odstraňovač skvrn na vinyl, PVC", 1], ["ČP-STARTERSET CARPET", "JAMES STARTERSET CARPET  & UPHOLSTERY - startovací set pro čištění koberů", 3], ["ČP-STARTERSET HARD", "JAMES STARTERSET HARD FLOORS - startovací set pro čištění vinylů, PVC", 3], ["FOR 159-16KG", "LEPIDLO na parkety EUROWOOD MS PRO 159-16kg", 0], ["NÁ-94702", "SADA NA LAMINÁTY 94702", 0], ["VZ-000182", "V-Sada vzorků SYDNEY 30x20 ORO NEOBŠ. ruční", 0], ["VZ-000198", "V-Sada vzorků NEW MELODY 20x30 TAP NEOBŠ. ruční", 0], ["VZ-000250", "V-Sada vzorků ČISTÍCÍ ZÓNY 20x30 ORO (6ks) 2025-2026", 2], ["VZ-000261", "V-Sada vzorků BINGO 20x30 VOR.", 0], ["VZ-000319", "V-Sada vzorků LOFT 30X40 obš.TIM. (8ks) 2025-2026", 0], ["VZ-000329", "V-Sada vzorků LOFT TIM 20X30 (8ks) 2025-2026", 0], ["VZ-000425", "V-Sada vzorků ECO55 stojan 2016-2018", 0], ["VZ-000426", "V-Sada vzorků ALFAWOOL RUČNÍ 20x30 ARI 2016-2019", 0], ["VZ-000428", "V-Sada vzorků ALFAWOOL 30x40 ARI (3ks)", 0], ["VZ-000429", "V-Sada vzorků ALFAWOOL 30x40 do stojanu PAROBOLA (3ks) 2025-2026", 0], ["VZ-000431", "V-Sada vzorků GRANITE 20x30 TAP.neobš. (4ks) 2022-2023", 0], ["VZ-000446", "V-Sada vzorků LOFT 30x50 PARABOLA (8ks) 2025-2026", 0], ["VZ-000447", "V-Sada vzorků ALFAWOOL 30x50 PARABOLA (3ks) 2025-2026", 0], ["VZ-000452", "V-Sada vzorků lišt SLK50+EP60 PRO ECO55  2016-2018", 0], ["VZ-000456", "V-Sada vzorků SUPER TRILINE+SUPERRIB 20X30 ruční TAP. (10ks) 2025-2026", 0], ["VZ-000460", "V-Sada vzorků MAMMUT TIM.20x30 (10ks) 2025-2026", 2], ["VZ-000465", "V-Sada vzorků OMEGA 20x30 TAP NEOBŠ. ruční (8ks) 2025-2026", 0], ["VZ-000470", "V-Sada vzorků PVC TEXLINE 30X40 (9ks) 2022-2023 GER", 0], ["VZ-000474", "V-Sada vzorků ECO30 20X40 RUČNÍ 2017-2019", 0], ["VZ-000477", "V-Sada vzorků kob.čtverce OMEGA 10x10cm TAP (8ks) 2025-2026", 0], ["VZ-000480", "V-Sada vzorků MONTANA LAN.20x30 2017-2019", 0], ["VZ-000482", "V-Sada vzorků ECO55 vč. podložky ECOSTEP 20X40 RUČNÍ 2016-2018(14 DEKORŮ)", 0], ["VZ-000483", "V-Sada vzorků OPTIMA ESSENTIAL 20x30 LAN NEOBŠ. ruční (8ks) 2022-2023", 0], ["VZ-000484", "V-Sada vzorků ECO30   90X31 PŘEKLÁPĚCÍ 2017-2019", 0], ["VZ-000487", "V-Sada vzorků OPTIMA ESSENTIAL 30x40 LAN OBŠ. (8ks) 2022-2023", 0], ["VZ-000488", "V-Sada vzorků OPTIMA ESSENTIAL 30x40 LAN S UCHEM OBŠ. (8ks) 2022-2023", 0], ["VZ-000491", "V-Sada vzorků ATLANTIC 20x30 TAP NEOBŠ. ruční (8ks) 2022-2023", 0], ["VZ-000492", "V-Sada vzorků OPTIMA 30x50 PARABOLA (8ks) 2022-2023", 0], ["VZ-000496", "V-Sada vzorků SENSO PREMIUM CLIC 90X31 PŘEKLÁPĚCÍ 2018-2019", 0], ["VZ-000497", "V-Sada vzorků ECO55+ECOCLICK55 90X31 PŘEKLÁPĚCÍ 2018-2019", 0], ["VZ-000500", "V-Sada vzorků ATLANTIC 30x40 TAP OBŠ. (8ks) 2022-2023", 0], ["VZ-000501", "V-Sada vzorků NEW TECHNO 20x30 TIM NEOBŠ. ruční (10ks) 2025-2026", 4], ["VZ-000505", "V-Sada vzorků NEW TECHNO 30x40 TIM OBŠ.STOJ. 1/2 PARABOLA (10ks) 2025-2026", 0], ["VZ-000506", "V-Sada vzorků MAMMUT 30x50 TIM OBŠ.STOJ. 1/2 PARABOLA (10ks) 2025-2026", 0], ["VZ-000510", "V-Sada vzorků SATINE 25x40 LAN S UCHEM OBŠ. (8ks) 2022-2023", 0], ["VZ-000513", "V-Sada vzorků PVC LOFTEX STOJAN POLYSTYL GER (14ks) 2022-2023", 0], ["VZ-000514", "V-Sada vzorků PVC LOFTEX 30X40 GER (14ks) 2022-2023", 0], ["VZ-000515", "V-Sada vzorků NEW MILANO 20x30 TAP NEOBŠ. ruční (14ks) 2025-2026", 0], ["VZ-000517", "V-Sada vzorků FASCINATION NEW 30x50 PARABOLA  2019", 0], ["VZ-000518", "V-Sada vzorků FASCINATION NEW 20x30 LAN NEOBŠ. ruční", 0], ["VZ-000519", "V-Sada vzorků FASCINATION NEW 30x40 LAN OBŠ.  2019", 0], ["VZ-000520", "V-Sada vzorků SOLIDE CLICK 55XL 20X40 RUČNÍ 2022-2023", 0], ["VZ-000524", "V-Sada vzorků ECO55+ECOCLICK55 53x90cm PŘEKLÁPĚCÍ 2020", 0], ["VZ-000525", "V-Sada vzorků ECO30+ECOCLICK30+SOLIDE CLICK30 53x90cm (8ks) PŘEKLÁPĚCÍ VIP 2025-2026", 0], ["VZ-000526", "V-Sada vzorků SOLIDE CLICK 55 XL 44x90cm (3ks) PŘEKLÁPĚCÍ 2022-2023", 0], ["VZ-000527", "V-Sada vzorků TRÁVA LAN.RUČNÍ 25x40 (6ks) 2025-2026", 2], ["VZ-000528", "V-Sada vzorků TRÁVA LAN.STOJAN DŘEVĚNÝ (6ks) 2025-2026", 0], ["VZ-000529", "V-Sada vzorků CORAL+CORAL LINES ČTVERCE 25x25 TAP ruční (10ks) 2025-2026", 5], ["VZ-000530", "V-Sada vzorků INCATI KNIHA ZÁTĚŽOVÉ KOBERCE 2020", 0], ["VZ-000533", "V-Sada vzorků PVC do stojanu PARABOLA 30X50cm 2020 HOMETEX", 0], ["VZ-000536", "V-Sada vzorků LOFT NOVÉ BARVY 30X40cm  2020", 0], ["VZ-000537", "V-Sada vzorků LOFT NOVÉ BARVY do stojanu PARABOLA 30X50cm 2020", 0], ["VZ-000539", "V-Sada vzorků ECO 30,SOLIDE CLICK 30,ECO CLICK 30 20X40 (16ks) RUČNÍ 2025-2026", 0], ["VZ-000540", "V-Sada vzorků SOLIDE CLICK 30,ECO 30, (celé lamely 16ks) STOJAN ECO55 2025-2026", 0], ["VZ-000544", "V-Sada vzorků SUPERSOFT 25x40 LAN S UCHEM OBŠ. (8ks) 2025-2026", 0], ["VZ-000546", "V-Sada vzorků PVC FLEXAR PUR 20X30 (19ks) 2025-2026 LEN", 0], ["VZ-000547", "V-Sada vzorků PVC FLEXAR PUR  STOJAN POLYSTYL (19ks) 2025-2026", -1], ["VZ-000548", "V-Sada vzorků PVC do stojanu PARABOLA 30X50cm FLEXAR PUR (19ks) 2025-2026", 1], ["VZ-000551", "V-Sada vzorků ECO/SOLIDE CLICK 30 90X34,5 (8ks) VANIČKA 2025-2026", 0], ["VZ-000552", "V-Sada vzorků lišt ORAC (20ks) 2025-2026", 0], ["VZ-000553", "V-Sada vzorků DUBLIN-ALFAWOOL RUČNÍ 25x40 (7ks) 2025-2026", 0], ["VZ-000555", "V-Sada vzorků BLOOM  RUČNÍ 25x40 2021", 0], ["VZ-000556", "V-Sada vzorků GLORY RUČNÍ 25x40 (6ks) 2025-2026", 0], ["VZ-000557", "V-Sada vzorků SPARKLE-SENSE RUČNÍ 25x40 2022-2023", 0], ["VZ-000558", "V-Sada vzorků DUBLIN 30X40 PARABOLA (4ks) 2025-2026", 0], ["VZ-000559", "V-Sada vzorků PVC TRAFFIC STOJAN POLYSTYL (8ks) 2022-2023 LEN", 0], ["VZ-000560", "V-Sada vzorků PVC HOMETEX/TRAFFIC 30X40 (14ks) 2022-2023 LEN", 0], ["VZ-000562", "V-Sada vzorků DUBLIN 30x40 ARI (4ks) 2025-2026", 0], ["VZ-000563", "V-Sada vzorků SUPERSOFT 30x40 (8ks) 2025-2026", 0], ["VZ-000564", "V-Sada vzorků NEW TECHNO 30x40 TIM OBŠ. (10ks) 2025-2026", 0], ["VZ-000565", "V-Sada vzorků MAMMUT 30x40 OBŠ. (10ks) 2025-2026", 0], ["VZ-000566", "V-Sada vzorků PVC TRAFFIC 30X50 PARABOLA (8ks) 2022-2023", 0], ["VZ-000567", "V-Sada vzorků GLORY 30X50 PARABOLA (6ks) 2025-2026", 0], ["VZ-000568", "V-Sada vzorků ROLEX /SIDNEY 20x30 ORO NEOBŠ. (15ks) 2022-2023", 0], ["VZ-000569", "V-Sada vzorků MALMO TIM 20X30 (6ks) 2025-2026", 0], ["VZ-000570", "V-Sada vzorků MALMO 30X50 obš.TIM. PARABOLA (6ks) 2025-2026", 0], ["VZ-000571", "V-Sada vzorků ECO 55,SOLIDE CLICK 55 20X40 (16ks) RUČNÍ 2025-2026", 0], ["VZ-000575", "V-Sada vzorků ENSO TRÁVA LAN.RUČNÍ 25x40 (4ks) 2025-2026", 0], ["VZ-000576", "V-Sada vzorků BINGO 30x40 VOR. (10ks) 2025-2026", 0], ["VZ-000577", "V-Sada vzorků BINGO 20x30 VOR. (10ks) 2025-2026", 0], ["VZ-000578", "V-Sada vzorků BINGO 30x50 PARABOLA (10ks) 2025-2026", 1], ["VZ-000579", "V-Sada vzorků ČISTÍCÍ ZÓNA ROBUST 20x30 (5ks) 2025-2026", 0], ["VZ-000580", "V-Sada vzorků ECO55 + SOLIDECLICK55 53x90cm (8ks) PŘEKLÁPĚCÍ VIP 2025-2026", 0], ["VZ-000581", "V-Sada vzorků svařovacích šnůr,lišt,hran FATRA-FLEXAR PUR", 0], ["VZ-000582", "V-Sada vzorků NATURA 30X50 obš.TIM. PARABOLA (6ks) 2025-2026", 0], ["VZ-000583", "V-Sada vzorků NATURA TIM 30X40 OBŠ. (6ks) 2025-2026", 0], ["VZ-000584", "V-Sada vzorků COBALT SDN 20x30 TAPIBEL (20ks) 2025-2026", 1], ["VZ-000585", "V-Sada vzorků COBALT SDN 30x40 obš. PARABOLA TAP. (20ks)  2025-2026", 0], ["VZ-000586", "V-Sada vzorků PVC TRAFFIC  20X30 LEN (8ks) 2022-2023", 0], ["VZ-000587", "V-Sada vzorků MALMO 30X40 obš.TIM. (6ks) 2025-2026", 0], ["VZ-000588", "V-Sada vzorků ČISTÍCÍ ZÓNA ROBUST 10x10 (5ks) 2025-2026", 0], ["VZ-000590", "V-Sada vzorků NEAPOL TIM 20X30 (4ks) 2025-2026", 5], ["VZ-000591", "V-Sada vzorků lišt SLK50+EP60  2025-2026", 0], ["VZ-000592", "V-Sada vzorků NANO SMART RUČNÍ 25x40 (12ks) 2025", 0], ["VZ-000593", "V-Sada vzorků ECO55 + SOLIDECLICK55 35x90cm (8ks) VANIČKA 2025-2026", 0], ["VZ-000594", "V-Sada vzorků ECO55/SOLIDE CLICK 55 celé lamely (16ks) 2025-2026", 1], ["VZ-000595", "V-Sada vzorků NATURA TIM 25X40 RUČNÍ (6ks) 2025-2026", 0], ["VZ-000596", "V-Sada vzorků ECO55 - CHEVRON/HERRINGBONES 53x90cm (1ks) PŘEKLÁPĚCÍ VIP 2025-2026", 0], ["VZ-000597", "V-Sada vzorků ECO55 - CHEVRON/HERRINGBONES 100x200cm 2022", 0], ["VZ-000598", "V-Sada vzorků ČISTÍCÍ ZÓNA COLLECT/ROBUST 20x30 (8ks) 2025-2026", 2], ["VZ-000599", "V-Sada vzorků NEAPOL TIM 30X40 PARABOLA (4ks) 2025-2026", 0], ["VZ-000606", "V-Sada vzorků ECO55 CHEVRON/HERRINGBONES - ruční (6ks) 2025-2026", 0], ["VZ-000607", "V-Sada vzorků COBALT SDN 30x40 obš. TAP. (20ks)  2025-2026", 0], ["VZ-000608", "V-Sada vzorků NEAPOL TIM 30X40 obš. (4ks) 2025-2026", 0], ["VZ-000609", "V-Sada vzorků BELFLOR SDN LUXE ČTVERCE 25x25 TAP ruční (6ks) 2025-2026", 2], ["VZ-000611", "V-Sada vzorků ALFAWOOL 30x40 (3ks) 2025-2026", 0], ["VZ-000612", "V-Sada vzorků CHARISMA 20x30 RUČNÍ (10ks) 2025", 3], ["VZ-000613", "V-Sada vzorků CHARISMA 30x40 (10ks) 2025", 0], ["VZ-000614", "V-Sada vzorků CHARISMA 30x50 PARABOLA (10ks) 2025", 1], ["VZ-000615", "V-Sada vzorků KUSOVEK OSTA 20x30 RUČNÍ (5ks) 2025-2026", 2], ["VZ-000616", "V-Sada vzorků PVC LOGITEX ULTIMATE 55 30X40 (16ks) 2025-2026 IVC", 0], ["VZ-000617", "V-Sada vzorků PVC LOGITEX ULTIMATE 55 30X50 PARABOLA(16ks) 2025-2026 IVC", 2], ["VZ-000618", "V-Sada vzorků PVC LOGITEX ULTIMATE 55 STOJAN POLYSTYL (16ks) 2025-2026 IVC", -1], ["VZ-000619", "V-Sada vzorků ČISTÍCÍ ZÓNA BRILJANT/UNIVERSAL 20x30 (6ks) 2025-2026", 0], ["VZ-000621", "V-Sada vzorků ČISTÍCÍ ZÓNA S LEMEM ROBUST/COLLECT 20x30 (2ks) 2025-2026", 0], ["VZ-000622", "V-Sada vzorků DAYTONA 25x40 RUČNÍ (4ks) 2025-2026", 0], ["VZ-000623", "V-Sada vzorků MINERVA 20x30 RUČNÍ (10ks) 2025-2026", 0], ["VZ-000624", "V-Sada vzorků CLASSIC + RIGID 55XL - RUČNÍ (6ks) 2025-2026", 0], ["VZ-000625", "V-Sada vzorků ALLURA FLEX 55 - RUČNÍ (12ks) 2025-2026", 3], ["VZ-000626", "V-Sada vzorků PVC FLEXAR PUR DOPLNĚNÍ STOJAN POLYSTYL (4ks) 2022-2023", 0], ["VZ-000627", "V-Sada vzorků PVC do stojanu PARABOLA 30X50cm DOPLNĚNÍ FLEXAR PUR (4ks) 2022-2023", 4], ["VZ-000628", "V-Sada vzorků GOLDRACE 20x30 RUČNÍ (8ks) 2025-2026", 0], ["VZ-000629", "V-Sada vzorků CLASSIC/RIGID 55 XL 50x90cm (3ks+1lamela) PŘEKLÁPĚCÍ VIP 2025-2026", 2], ["VZ-000630", "V-Sada vzorků ALLURA FLEX 55 - (celé lamely 24ks) STOJAN ALLURA 2025-2026", 0], ["VZ-000631", "V-Sada vzorků COLORADO 25x67 RUČNÍ (2ks) 2025-2026", 0], ["VZ-000632", "V-Sada vzorků DAYTONA 30x40 (4ks) 2025-2026", 2], ["VZ-000633", "V-Sada vzorků DAYTONA 30x40 PARABOLA (4ks) 2024-2025", 0], ["VZ-000634", "V-Sada vzorků CLASSIC 55 XL celé lamely (6 ks) 2025-2026", 0], ["VZ-000635", "V-Sada vzorků PVC COMFYTEX 30X40 (12ks) 2025-2026 IVC", 0], ["VZ-000636", "V-Sada vzorků EASY CALIFORNIA TRÁVA LAN.RUČNÍ 25x40 (3ks) 2025-2026", 0], ["VZ-000637", "V-Sada vzorků PVC LOGITEX ULTIMATE 55 30x40 STOJAN VĚŽ (16ks) 2025-2026 IVC", 0], ["VZ-000638", "V-Sada vzorků GLORY 30x40 (6ks) 2025-2026", 0], ["VZ-000639", "V-Sada vzorků NANO SMART 30x40 (12ks) 2025", 0], ["VZ-000640", "V-Sada vzorků MINERVA 30x40 (10ks) 2025-2026", 0], ["VZ-000641", "V-Sada vzorků MINERVA 30x40 PARABOLA (10ks) 2025-2026", 0], ["VZ-000642", "V-Sada vzorků PVC COMFYTEX 30X50 PARABOLA (12ks) 2025-2026 IVC", 0], ["VZ-000643", "V-Sada vzorků PVC COMFYTEX 40X50 POLYSTYL (12ks) 2025-2026 IVC", -1], ["VZ-000644", "V-Sada vzorků PVC TRAFFIC 50  20X30 LEN (7ks) 2025-2026", 0], ["VZ-000645", "V-Sada vzorků PVC TRAFFIC 50 40X50 POLYSTYL (7ks) 2025-2026 IVC", -1], ["VZ-000646", "V-Sada vzorků PVC TRAFFIC 50 30X50 PARABOLA (7ks) 2025-2025 IVC", 0], ["VZ-000647", "V-Sada vzorků SCALA 20x30  RUČNÍ (12ks) 2025-2026", 0], ["VZ-000648", "V-Sada vzorků SCALA 30x40 (12ks) 2025-2026", 0], ["VZ-000649", "V-Sada vzorků MACRO ČTVERCE 25x25 AW ruční (5ks) 2025-2026", 0], ["VZ-000650", "V-Sada vzorků SCALA 30x50 PARABOLA (12ks) 2025-2026", 1], ["VZ-000651", "V-Sada vzorků MACRO celé čtverce AW (5ks) 2025-2026", 0], ["VZ-000652", "V-Sada vzorků GAZON 50mm 30x40 (1ks) 2025-2026", 1], ["VZ-000653", "Volný čtverec MACRO 97 AW (1 ks) 2025-2026", 0], ["VZ-000654", "V-Sada vzorků Q-STEP I 30x40 HAL ruční (ks) 2025-2026", 0], ["VZ-000655", "V-Sada vzorků Q-STEP II 30x40 HAL ruční (ks) 2025-2026", 0], ["VZ-000656", "V-Sada vzorků DIPLOMAT 20x30 RUČNÍ (16ks) 2025-2026", 2], ["VZ-000657", "V-Sada vzorků SMART CITY  30x40 (1ks) 2025-2026", 0], ["VZ-000658", "V-Sada vzorků TRÁVA LAN. 50x100 (7ks) 2025-2026", 0], ["VZ-000659", "V-Sada vzorků DIPLOMAT 30x40 (16ks) 2025-2026", 0], ["VZ-000660", "V-Sada vzorků SMART CITY 30x50 PARABOLA (1ks) 2025-2026", 0], ["VZ-000661", "V-Sada vzorků MATRIX O ČTVERCE 25x25 LANO ruční (8ks) 2025-2026", 9], ["VZ-000662", "V-Sada vzorků 2TEC2 25x25 ruční (6ks) 2025-2026", 0], ["VZ-000663", "V-Sada vzorků MARS 20x30 RUČNÍ (5ks) 2025-2026", 0], ["VZ-000664", "V-Sada vzorků MARS 30x40 (5ks) 2025-2026", 0], ["VZ-000665", "V-Sada vzorků MARS 30x50 PARABOLA (5ks) 2025-2026", 0], ["VZ-000666", "V-Sada vzorků MATRIX O ČTVERCE celé čtverce  LANO  (8ks) 2025-2026", 0], ["VZ-000667", "V-Sada vzorků VENKOVNÍ KOBERCE 30x40 RUČNÍ (5ks) 2025-2026", 1], ["VZ-000668", "V-Sada vzorků 2TEC2 celé čtverce (6ks) 2025-2026", 0], ["VZ-000669", "V-Sada vzorků HOMOGENNÍ VINYL (10ks) 2025-2026", 0], ["VZ-000670", "V-Sada vzorků lišt SELECT (2ks) 2025-2026", 0], ["VZ-000671", "V-Sada vzorků VENKOVNÍ KOBERCE 20x30 RUČNÍ (5ks) 2025-2026", 0], ["VZ-000672", "V-Sada vzorků DESIRE 20x30 RUČNÍ (8ks) 2025-2026", 0], ["VZ-000673", "V-Sada vzorků SUPERSOFT ENSO DOPLŇUJÍCÍ BARVY STOJAN 30x40 (2ks) 2025-2026", 0], ["VZ-000674", "V-Sada vzorků DESIRE 30x40 (8ks) 2025-2026", 0], ["VZ-000675", "V-Sada vzorků DESIRE 30x40 obš. PARABOLA (8ks) 2025-2026", 1], ["VZ-000676", "V-Sada vzorků HOTEL NOW ! 30x40 HAL ruční (12ks) 2026-2027", 1], ["VZ-000677", "V-Sada vzorků SCALA OPTIMA 20x30  RUČNÍ (6ks) 2026-2027", 3], ["VZ-000678", "V-Sada vzorků  MERCURY ACOUSTIC 55 20X40 (8ks) RUČNÍ 2026-2027", 0], ["VZ-000679", "V-Sada vzorků 2TEC2 50x100cm (3ks+1ks) PŘEKLÁPĚCÍ VIP 2026-2027", 0], ["VZ-000680", "V-Sada vzorků MERCURY ACOUSTIC 55 - (celé lamely 16ks) STOJAN VINYL MERCURY ACOUSTIC 55 2026-2029", 0], ["VZ-000681", "V-Sada vzorků GAZON LAN.STOJAN DŘEVĚNÝ  2025-2026", 1], ["VZ-000683", "V-Sada vzorků MATRIX S ČTVERCE 10x10 LANO ruční (8ks) 2026-2027", 0], ["VZ-000684", "V-Sada vzorků MATRIX T ČTVERCE 10x10 LANO ruční (8ks) 2026-2027", 0], ["VZ-000685", "V-Sada vzorků ČISTÍCÍ ZÓNA FRASE/PEBBLE/AQUA 55 20x30 (6ks) 2026-2027", 20], ["VZ-TAP KN.ACCENT", "VZOR. KNIHA TAP ACCENT INCATI 2016-2018", 0], ["VZ-TAP KN.DIPLOMAT", "VZOR. KNIHA TAP DIPLOMAT 2022-2023", 0], ["VZ-TAP N.DIPL", "VZOR.TAP NEW DIPLOMAT 20X30", 0], ["VZ-TAP PRELUDE", "VZOR.TAP PRELUDE 20X30", 0], ["VZ-TAP RETRO", "VZOR.TAP RETRO 20X30", 0]];
importButton.onclick=()=>{
 if(!bridge.connected()||entries.size)return alert('Nejprve dokonči rozpracovaný pohyb a ověř připojení.');
 const c=getSampleCatalog(), snapshot=JSON.stringify(c), original=build(c).rows;
 if(c.stock801Imported)return alert('Tento soubor již byl importován.');
 const next=JSON.parse(snapshot);let cat=next.categories.find(x=>x.id==='stock801_cards');
 if(!cat){cat={id:'stock801_cards',name:'Firemní skladové karty',active:true,items:[]};next.categories.push(cat)}
 let matched=0,added=0;const plan=[];
 for(const [code,name,qty] of importData){
  const num=/^VZ-0*(\d+)$/.exec(code)?.[1];
  const candidates=num?original.filter(r=>!r.archive&&String(r.code).replace(/^0+/,'')===num):[];
  if(candidates.length===1){plan.push({key:candidates[0].key,code,qty});matched++;continue}
  const id='stock801_'+code;let item=cat.items.find(i=>i.id===id);
  if(!item){item={id,name:code+' · '+name,active:true,codes:{}};cat.items.push(item);added++}
  plan.push({key:JSON.stringify([cat.id,id,'']),code,qty});
 }
 const current=build(next).rows;const changes=plan.map(p=>{const r=current.find(x=>x.key===p.key);if(!r)throw Error('Chybí karta '+p.code);return {cat:r.cat,category:r.category,item:r.item,name:r.name,kind:r.kind,type:'Inventura',date:localToday(),note:'Import 801 · '+p.code,before:r.balance,actual:p.qty,delta:p.qty-r.balance}});
 if(new Set(plan.map(p=>p.key)).size!==plan.length)return alert('Duplicitní párování, import zastaven.');
 if(!confirm('Import TEST: '+matched+' spárovaných, '+added+' nových karet. 4 záporné stavy budou zachovány. 1 karta v bm vynechána. Nespárované karty budou v samostatné kategorii; původní nespárované stavy zůstanou. Nastavit množství podle Excelu?'))return;
 if(JSON.stringify(getSampleCatalog())!==snapshot)return alert('Data se změnila. Opakuj import.');
 next.stock278=[...(next.stock278||[]),...changes];next.stock801Imported=true;
 try{saveSampleCatalog(next);switchTo('stock',true);message('Import 801 uložen: '+changes.length+' karet.');renderSampleManager()}catch(e){alert(e.message)}
};

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v||'').trim().toLocaleLowerCase('cs').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const opt=(id,label)=>'<option value="'+esc(id)+'">'+esc(label)+'</option>';
const signed=n=>n===0?'0':'<span class="'+(n<0?'loss':'gain')+'">'+(n>0?'+':'')+n+'</span>';
const fmt=d=>String(d||'').split('-').reverse().join('.');
const hints={
 stock:'Stav v kusech od zavedení skladu. Počáteční množství zadej inventurou. Dodání a zápůjčky odečítáme, vrácené zápůjčky přičítáme.',
 in:'Zadej přijaté množství u jedné nebo více položek.',
 out:'Zadej počet kusů vrácených na firmu. Výdej zákazníkovi se zapisuje automaticky z jeho karty nebo návštěvy.',
 count:'Zadej skutečný počet kusů včetně nul. Prázdné řádky zůstanou beze změny. Zadaný počet nastaví nový stav.',
 log:'Pohyby podle data. Výdeje zákazníkům opravíš v původním záznamu.',
 add:'Vyber kategorii a doplň název. Položka bude dostupná i na kartě zákazníka.'};
const actions={in:'Příjem',out:'Výdej na firmu',count:'Inventura'};
let mode='stock',catalog,rows,history,visible,editing,entries=new Map(),detail='';
function build(c){
 const map=new Map(),moves=[],seen=new Set(),lookup=new Map();
 function ensure(cat,item,kind=''){
  const key=JSON.stringify([cat.id,item.id||item.name,kind]);
  if(!map.has(key))map.set(key,{key,cat:cat.id,category:cat.name,item:item.id,name:item.name,kind,code:item.codes?.[kind]||'',balance:0,received:0,issued:0,returned:0,adjust:0,archive:cat.active===false||item.active===false});
  return map.get(key)
 }
 for(const cat of c.categories)for(const item of cat.items){
  lookup.set(JSON.stringify([cat.id,item.name.trim().toLowerCase()]),item);
  if(cat.active===false||item.active===false)continue;
  const assigned=cat.name==='Vzorky'?Object.entries(item.codes||{}).filter(([kind,code])=>kind.trim()&&String(code??'').trim()).map(([kind])=>kind):[];
  for(const kind of assigned.length?assigned:[''])ensure(cat,item,kind).listed=true
 }
 function post(m){
  const cat=c.categories.find(x=>x.id===m.cat)||{id:m.cat,name:m.category,items:[],active:false};
  const item=(m.item&&cat.items.find(x=>x.id===m.item))||lookup.get(JSON.stringify([cat.id,m.name.trim().toLowerCase()]))||{name:m.name,id:m.item,active:false};
  const generic=map.get(JSON.stringify([cat.id,item.id||item.name,'']));
  const row=generic?.listed?generic:ensure(cat,item,m.kind||'');
  if(!row.listed&&!row.archive)row.unassigned=true;
  row.balance+=m.delta;
  if(m.type==='Inventura')row.adjust+=m.delta;
  else if(m.type==='Výdej na firmu')row.returned-=m.delta;
  else if(m.delta<0)row.issued-=m.delta;
  else row.received+=m.delta;
  moves.push({...m,row})
 }
 for(const m of c.stock278||[])post(m);
 function auto(e,who){
  if((c.stockResetIgnored||[]).includes(e.id)||!e.sw278||seen.has(e.id)||!['Dodáno','Zapůjčeno','Vráceno'].includes(e.action))return;
  seen.add(e.id);
  post({cat:e.categoryId,category:e.categoryName,item:e.swItem,name:e.itemName,kind:e.kind,type:e.action,date:e.date,delta:(e.action==='Vráceno'?1:-1)*sampleQuantity(e),note:[who,e.note].filter(Boolean).join(' · ')})
 }
 for(const customer of bridge.getCustomers())for(const e of customer.sampleEvents||[]){
  const branch=e.branchId&&avBranches(customer).find(b=>b.id===e.branchId);
  auto(e,[customer.company||customer.person,branch?.name||branch?.city].filter(Boolean).join(' – '))
 }
 for(const e of getDetachedSamples())auto(e,e.formerCustomerName||'Archiv');
 for(const v of bridge.getVisits())for(const e of v.av273SampleEvents||[])auto(e,v.otherName);
 return {rows:[...map.values()].filter(r=>!r.unassigned).sort((a,b)=>a.category.localeCompare(b.category,'cs')||a.name.localeCompare(b.name,'cs',{numeric:true})),history:moves.reverse().sort((a,b)=>String(b.date).localeCompare(String(a.date)))}
}
function switchTo(next,force=false){
 if(!force&&entries.size&&!confirm('Zahodit rozepsané počty?'))return;
 mode=next;entries.clear();detail='';editing=!!actions[mode];
 catalog=getSampleCatalog();({rows,history}=build(catalog));
 el('Hint').textContent=hints[mode]+(history.some(m=>m.row.unassigned)?' V historii jsou pohyby mimo číselník. Do stavů se nezapočítávají.':'');
 for(const b of el('Modes').children)b.className=b.dataset.mode===mode?'':'secondary';
 el('Cat').innerHTML=(mode==='add'?'':opt('','Všechny kategorie'))+catalog.categories.filter(x=>mode!=='add'||x.active!==false).map(x=>opt(x.id,x.name)).join('');
 el('Kind').innerHTML=opt('','Všechna provedení')+[...new Set((mode==='log'?history.map(m=>m.row):rows).map(r=>r.kind).filter(Boolean))].map(k=>opt(k,k)).join('');
 el('Query').value=el('Note').value=el('Name').value='';el('Date').value=localToday();
 el('New').hidden=mode!=='add';el('Body').hidden=el('Query').hidden=mode==='add';
 el('SaveBar').hidden=!editing;el('Save').textContent=mode==='count'?'Uložit inventuru':'Uložit pohyb';
 el('Query').placeholder=mode==='log'?'Položka, zákazník, pohyb…':'Hledat název nebo číslo…';
 draw()
}
function label(r){return '<strong>'+esc(r.name)+'</strong><small>'+esc([r.category,r.kind,r.code?'č. '+r.code:'',r.archive?'Archiv':r.unassigned?'Mimo číselník':''].filter(Boolean).join(' · '))+'</small>'}
function draw(){
 const cat=el('Cat').value,q=norm(el('Query').value);
 el('Kind').hidden=mode==='add'||(!!cat&&catalog.categories.find(c=>c.id===cat)?.name!=='Vzorky');
 const kind=el('Kind').hidden?'':el('Kind').value;
 const matches=(r,extra='')=>(!cat||r.cat===cat)&&(!kind||kind===r.kind)&&norm([r.name,r.code,r.category,r.kind,extra].join(' ')).includes(q);
 const log=mode==='log';
 el('Sort').hidden=log||mode==='add';
 visible=log?history.filter(m=>(!detail||m.row.key===detail)&&matches(m.row,m.note+' '+m.type)):rows.filter(r=>matches(r)&&(!r.archive||r.balance||!editing));
 // Řadíme jen zobrazené řádky; původní pořadí při shodě množství zůstává.
 if(!log){
  const sort=el('Sort').value;
  if(sort==='qtyAsc'||sort==='qtyDesc')visible.sort((a,b)=>(sort==='qtyAsc'?1:-1)*(a.balance-b.balance));
 }

 const headers=log?['Položka','Datum','Pohyb','Ks','Zákazník / poznámka']:editing?['Položka','Stav',mode==='count'?'Skutečnost':'Počet ks','Nový stav']:['Položka','Aktuální stav (ks)',''];
 el('Head').closest('table').classList.toggle('sw-stock',mode==='stock');
 el('Head').innerHTML='<tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr>';
 el('Rows').innerHTML=visible.map((r,i)=>{
  if(log)return '<tr><td>'+label(r.row)+'</td><td>'+esc(fmt(r.date))+'</td><td>'+esc(r.type)+(r.type==='Inventura'?'<small>'+esc(r.before)+' → '+esc(r.actual)+'</small>':'')+'</td><td>'+(r.type==='Inventura'?esc(r.actual):signed(r.delta))+'</td><td>'+esc([!r.row.kind&&r.kind,r.note].filter(Boolean).join(" · "))+'</td></tr>';
  const value=entries.get(r.key)??'';
  return '<tr><td>'+label(r)+'</td>'+(editing?'<td>'+r.balance+'</td><td><input aria-label="'+esc(r.name+' '+r.kind)+'" type="number" inputmode="numeric" min="'+(mode==='count'?0:1)+'" step="1" max="999999" data-i="'+i+'" value="'+value+'"></td><td>'+preview(r,value)+'</td>':['<b class="'+(r.balance<0?'loss':'')+'">'+r.balance+'</b>','<button class="secondary" data-log="'+i+'">Historie</button>'].map(x=>'<td class="num">'+x+'</td>').join(''))+'</tr>'
 }).join('')||'<tr><td colspan="'+headers.length+'">Žádné odpovídající záznamy.</td></tr>';
 summary()
}
function delta(r,v){return mode==='count'?v-r.balance:mode==='out'?-v:+v}
function preview(r,v){return v===''?'—':mode==='count'?String(v):String(r.balance+delta(r,v))}
function summary(){
 const diffs=rows.filter(r=>entries.has(r.key)&&delta(r,entries.get(r.key))!==0);
 el('Summary').textContent=mode==='log'?'Počet pohybů: '+visible.length+(detail?' · Pro všechny položky zvol znovu Historie pohybů.':''):editing?'Zadáno položek ve všech filtrech: '+entries.size+(mode==='count'?' · Rozdíly: '+diffs.length:''):'Zobrazeno: '+visible.length+' · Celkem '+visible.reduce((a,r)=>a+r.balance,0)+' ks · Záporné stavy: '+visible.filter(r=>r.balance<0).length;
 el('Save').disabled=!entries.size
}
el('Rows').oninput=e=>{
 const input=e.target,r=visible[input.dataset.i];if(!r)return;
 if(input.value===''||!input.validity.valid)entries.delete(r.key);else entries.set(r.key,+input.value);
 input.parentElement.nextElementSibling.innerHTML=preview(r,entries.get(r.key)??'');summary()
};
el('Rows').onclick=e=>{const i=e.target.dataset.log;if(i!==undefined){const key=visible[i].key;switchTo('log');detail=key;draw()}};
el('Save').onclick=()=>{
 const invalid=el('Rows').querySelector?.('input:invalid');if(invalid){invalid.reportValidity();return}
 const date=el('Date').value;if(!date)return alert('Vyplň datum.');
 const changes=[];
 for(const r of rows)if(entries.has(r.key)){
  const v=entries.get(r.key),d=delta(r,v);
  if(mode==='out'&&v>r.balance)return alert(r.name+' '+r.kind+' – nelze vydat '+v+' ks. Stav je '+r.balance+' ks.');
  changes.push({cat:r.cat,category:r.category,item:r.item,name:r.name,kind:r.kind,type:actions[mode],date,note:el('Note').value.trim(),before:r.balance,actual:r.balance+d,delta:d})
 }
 if(!changes.length)return;
 const list=changes.filter(m=>mode==='count'||m.delta).map(m=>[m.category,m.name,m.kind].filter(Boolean).join(' · ')+': '+(mode==='count'?m.actual+' ks':m.before+' → '+m.actual+' ('+(m.delta>0?'+':'')+m.delta+' ks)'));
 if(!confirm(actions[mode]+' · '+fmt(date)+' · '+changes.length+' položek\n'+(mode==='count'?'Rozdíly: '+list.length+'\n':'')+list.join('\n')+'\n\nUložit změny?'))return;
 const c=getSampleCatalog();
 if(JSON.stringify(c)!==JSON.stringify(catalog)||JSON.stringify(build(c).rows)!==JSON.stringify(rows))return alert('Stav se změnil. Otevři sklad znovu a ověř počty.');
 c.stock278=[...(c.stock278||[]),...changes];
 try{saveSampleCatalog(c)}catch(e){return alert('Pohyb se neuložil. '+e.message)}
 switchTo('stock',true);el('Hint').textContent='Uloženo · '+changes[0].type+' · '+changes.length+' položek.'
};

el('New').onsubmit=e=>{
 e.preventDefault();const c=getSampleCatalog(),cat=c.categories.find(x=>x.id===el('Cat').value),name=el('Name').value.trim();
 if(!cat||!name)return alert('Vyber kategorii a zadej název.');
 const item=cat.items.find(x=>norm(x.name)===norm(name));
 if(item&&item.active!==false)return alert('Tato položka už existuje.');
 if(item){if(!confirm('Položka je v archivu. Obnovit?'))return;item.active=true}
 else{
  const codes=askCodesForNewSample(cat,name);if(codes===null)return;
  cat.items.push({id:'si_'+Date.now()+'_'+Math.random().toString(36).slice(2),name,active:true,codes})
 }
 try{saveSampleCatalog(c)}catch(e){return alert('Položku se nepodařilo uložit. '+e.message)}
 switchTo('stock',true);el('Cat').value=cat.id;el('Query').value=name;draw();renderSampleManager()
};
el('Modes').onclick=e=>{if(e.target.dataset.mode)switchTo(e.target.dataset.mode)};
el('Cat').onchange=()=>{el('Kind').value='';draw()};el('Kind').onchange=el('Query').oninput=el('Sort').onchange=draw;
el('Cancel').onclick=()=>switchTo('stock');
el('Back').onclick=()=>{if(!entries.size||confirm('Zahodit rozepsané počty?'))document.getElementById('tileWarehouse').click()};
// Čteme pouze číselník. Nikdy nezapisujeme do ostré aplikace.
function mergeCatalog(target,source){
 if(!Array.isArray(source?.categories))throw Error('Číselník není dostupný. Použij zálohu ze Safari.');
 const out=JSON.parse(JSON.stringify(target)),key=x=>String(x||'').trim().toLocaleLowerCase('cs');
 let added=0,skipped=0;
 const empty=!out.categories.some(c=>c.items.length)&&!out.stock278?.length;
 if(empty)out.categories=[];
 for(const raw of source.categories){
  if(!raw||typeof raw.name!=='string'||!key(raw.name)||typeof raw.id!=='string'||!raw.id||!Array.isArray(raw.items))throw Error('Neplatná kategorie v číselníku.');
  let cat=out.categories.find(c=>key(c.name)===key(raw.name));
  if(!cat){
   if(out.categories.some(c=>c.id===raw.id)){skipped+=raw.items.length;continue}
   cat={id:raw.id,name:raw.name,items:[],active:raw.active!==false};out.categories.push(cat)
  }
  if(Array.isArray(raw.kinds))cat.kinds=[...new Set([...(cat.kinds||[]),...raw.kinds.filter(x=>typeof x==='string')])];
  const occupied=new Set(cat.items.flatMap(x=>Object.values(x.codes||{})).filter(Boolean).map(String));
  for(const item of raw.items){
   if(!item||typeof item.name!=='string'||!key(item.name)||typeof item.id!=='string'||!item.id)throw Error('Neplatná položka číselníku.');
   if(cat.items.some(i=>i.id===item.id||key(i.name)===key(item.name))){skipped++;continue}
   const codes=Object.fromEntries(Object.entries(item.codes||{}).filter(([k,v])=>k.trim()&&['string','number'].includes(typeof v)&&String(v).trim()));
   if(Object.values(codes).some(v=>occupied.has(String(v)))){skipped++;continue}
   for(const v of Object.values(codes))occupied.add(String(v));
   cat.items.push({id:item.id,name:item.name,active:item.active!==false,codes});added++
  }
 }
 return {out,added,skipped}
}
function syncSource(source,automatic=false){
 if(!bridge.connected()||entries.size)throw Error('Nejprve dokonči nebo zruš rozpracovaný pohyb.');
 const current=getSampleCatalog();
 if(automatic&&current.categories.some(c=>c.items.length))return '';
 const {out,added,skipped}=mergeCatalog(current,source);
 if(!added)return 'Žádné nové položky. Stávající číselník zůstal beze změny.';
 if(!automatic&&!confirm('Doplnit do TEST '+added+' položek? Přeskočeno shodných nebo konfliktních položek: '+skipped+'. Stávající položky a pohyby zůstanou zachované.'))return '';
 saveSampleCatalog(out);
 return 'Do TEST načteno '+added+' položek. Uloženo v tomto okně aplikace.'
}
function message(text){el('SourceState').textContent=text}
function importSource(read){
 try{
  const result=syncSource(read());
  if(result){switchTo('stock',true);message(result)}
 }catch(e){message(e.message)}
}
el('Source').onclick=()=>importSource(bridge.readSource);
el('File').onchange=async e=>{
 const input=e.target,file=input.files[0];if(!file)return;
 try{
  const json=JSON.parse(await file.text());
  if(!host.isConnected||!host.contains(input))return;
  importSource(()=>json.sampleCatalog||json)
 }catch(err){message('Soubor se nepodařilo načíst. Vyber zálohu JSON z Moje AVANTI.')}
 finally{input.value=''}
};
el('Choose').onclick=()=>el('File').click();
el('Backup').onclick=bridge.backup;
el('Restore').onclick=()=>{if(!entries.size&&confirm('Obnovit celý TEST ze zálohy? Tato volba nahradí i zákazníky, návštěvy a pohyby. Pro samotné vzorky použij „Načíst jen číselník“.'))bridge.restore();else if(entries.size)message('Nejprve dokonči nebo zruš rozpracovaný pohyb.')};
return {open(){
 let result='';
 if(!getSampleCatalog().categories.some(c=>c.items.length)){
  try{result=syncSource(bridge.readSource(),true)}catch(e){result=e.message}
 }
 switchTo('stock',true);document.getElementById('whOverview').hidden=true;el('Panel').hidden=false;window.scrollTo(0,0);
 const empty=!catalog.categories.some(c=>c.items.length);
 el('Tools').open=empty;
 message(empty?'Číselník je prázdný. V Safari vytvoř úplnou zálohu a zde vyber „Načíst jen číselník“.':result||'Data TEST se ukládají v tomto prohlížeči nebo aplikaci.');
}}

}});

