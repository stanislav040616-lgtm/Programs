// ================================================================
//  МАРСИАНСКИЙ ФОРПОСТ — ПОЛНАЯ ВЕРСИЯ v10 (перетаскиваемое древо)
//  (C) 2025, стратегия выживания на Марсе
// ================================================================

// -------------------- СОСТОЯНИЕ ИГРЫ ----------------------------
const G = {
    resources: { oxygen: 30, energy: 40, water: 20, metal: 15, science: 0, food: 15 },
    storage: { oxygen: 120, energy: 120, water: 120, metal: 120, science: 999999, food: 120 },
    grid: Array(25).fill(null),
    population: 0,
    maxPopulation: 0,
    totalColonists: 0,
    research: { drills: 0, energy: 0, biotech: 0, terraforming: 0, colonization: 0 },
    researchProgress: {},
    terraformingLevel: 0,
    gameTime: 0,
    tick: 0,
    eventTimer: 60,
    eventActive: null,
    damagedCells: [],
    speed: 1,
    gameOver: false,
    win: false,
    victoryAchieved: false,
    progressScore: 0,
    startTime: Date.now(),
    victoryTime: null,
    lastTreeOpenTime: Date.now(),
    // Константы (снижены на 30%)
    rates: { drill: 0.42, solar: 0.70, generator: 0.35, lab: 0.25, farm: 0.28, water_extractor: 0.21 },
    upgradeCostBase: 1.6,
    livingPop: 8,
    warehouseBonus: 25,
    consumption: { oxygen: 0.013, water: 0.007, food: 0.011 },
    eventCooldown: 120,
    researchCosts: { drills: 60, energy: 80, biotech: 100, terraforming: 150, colonization: 200 },
    researchTimes: { drills: 15, energy: 18, biotech: 22, terraforming: 30, colonization: 40 },
    buildCosts: {
        drill: { metal: 12, energy: 4 },
        solar: { metal: 6, energy: 2 },
        generator: { metal: 10, energy: 4 },
        lab: { metal: 18, energy: 6, water: 3 },
        living: { metal: 25, energy: 12, water: 6 },
        warehouse: { metal: 12, energy: 6 },
        farm: { metal: 15, energy: 8, water: 5 },
        water_extractor: { metal: 20, energy: 10, water: 0 },
        port: { metal: 80, energy: 50, science: 40, food: 30 }
    },
    upgradeTree: {
        root: {
            id:'root', name:'🚀 Основы колонии', desc:'Начало пути',
            maxLevel:1, baseCost:0, costMultiplier:1, resource:'science',
            children:['mining','energy','life','science','terraforming']
        },
        mining: {
            id:'mining', name:'⛏️ Добыча', desc:'+6% добычи металла за уровень',
            maxLevel:5, baseCost:20, costMultiplier:1.4, resource:'science',
            children:['mining_auto','mining_deep']
        },
        mining_auto: {
            id:'mining_auto', name:'Автоматизация бурения', desc:'+8% скорости буров за уровень',
            maxLevel:3, baseCost:35, costMultiplier:1.6, resource:'science',
            children:['robotics']
        },
        mining_deep: {
            id:'mining_deep', name:'Глубокое бурение', desc:'+9% металла за уровень',
            maxLevel:3, baseCost:30, costMultiplier:1.5, resource:'science',
            children:['robotics']
        },
        robotics: {
            id:'robotics', name:'🤖 Робототехника', desc:'+4% ко всем доходам за уровень',
            maxLevel:4, baseCost:50, costMultiplier:1.7, resource:'science',
            children:['space_tech'], requires:['mining_auto','mining_deep']
        },
        energy: {
            id:'energy', name:'⚡ Энергетика', desc:'+8% энергии от панелей за уровень',
            maxLevel:5, baseCost:25, costMultiplier:1.4, resource:'science',
            children:['solar_boost','battery']
        },
        solar_boost: {
            id:'solar_boost', name:'☀️ Усиление панелей', desc:'+6% энергии от панелей за уровень',
            maxLevel:3, baseCost:30, costMultiplier:1.5, resource:'science',
            children:['space_tech']
        },
        battery: {
            id:'battery', name:'🔋 Аккумуляторы', desc:'+12% к хранилищу энергии за уровень',
            maxLevel:4, baseCost:30, costMultiplier:1.5, resource:'science',
            children:[]
        },
        life: {
            id:'life', name:'🌱 Жизнеобеспечение', desc:'Снижение потребления воды/еды на 2.5% за уровень',
            maxLevel:5, baseCost:20, costMultiplier:1.4, resource:'science',
            children:['water_purify','hydroponics','oxygen_gen']
        },
        water_purify: {
            id:'water_purify', name:'💧 Очистка воды', desc:'+12% воды от вододобытчиков за уровень',
            maxLevel:4, baseCost:30, costMultiplier:1.5, resource:'science',
            children:['ecology']
        },
        hydroponics: {
            id:'hydroponics', name:'🌿 Гидропоника', desc:'+10% еды от ферм за уровень',
            maxLevel:4, baseCost:30, costMultiplier:1.5, resource:'science',
            children:['ecology']
        },
        oxygen_gen: {
            id:'oxygen_gen', name:'🌬️ Генерация O₂', desc:'+8% кислорода от генераторов за уровень',
            maxLevel:4, baseCost:25, costMultiplier:1.4, resource:'science',
            children:['ecology']
        },
        ecology: {
            id:'ecology', name:'🌍 Экология', desc:'+4% ко всем доходам',
            maxLevel:3, baseCost:60, costMultiplier:1.8, resource:'science',
            children:['terraforming'], requires:['water_purify','hydroponics','oxygen_gen']
        },
        science: {
            id:'science', name:'🔬 Наука', desc:'+8% науки от лабораторий за уровень',
            maxLevel:5, baseCost:25, costMultiplier:1.4, resource:'science',
            children:['lab_boost','science_income']
        },
        lab_boost: {
            id:'lab_boost', name:'🧪 Ускорение исследований', desc:'Исследования на 12% быстрее за уровень',
            maxLevel:3, baseCost:40, costMultiplier:1.7, resource:'science',
            children:['space_tech']
        },
        science_income: {
            id:'science_income', name:'📊 Генерация науки', desc:'+8% науки от лабораторий за уровень',
            maxLevel:4, baseCost:30, costMultiplier:1.5, resource:'science',
            children:[]
        },
        terraforming: {
            id:'terraforming', name:'🌎 Терраформинг', desc:'+1 уровень (всего 4)',
            maxLevel:4, baseCost:70, costMultiplier:1.9, resource:'science',
            children:['terra_boost'], requires:['ecology']
        },
        terra_boost: {
            id:'terra_boost', name:'🌡️ Ускорение терраформинга', desc:'+6% к бонусам терраформинга за уровень',
            maxLevel:3, baseCost:50, costMultiplier:1.7, resource:'science',
            children:[]
        },
        space_tech: {
            id:'space_tech', name:'🛰️ Космические технологии', desc:'+4% ко всем доходам',
            maxLevel:3, baseCost:80, costMultiplier:2.0, resource:'science',
            children:['colonization'], requires:['robotics','solar_boost','lab_boost']
        },
        colonization: {
            id:'colonization', name:'👨‍🚀 Колонизация', desc:'Рост населения +25%, открывает Космопорт',
            maxLevel:1, baseCost:120, costMultiplier:1.0, resource:'science',
            children:[], requires:['space_tech']
        },
        grid_expand: {
            id:'grid_expand', name:'📐 Расширение базы', desc:'+1 плитка (всего +10)',
            maxLevel:10, baseCost:50, costMultiplier:1.9, resource:'metal',
            children:[], requires:['root']
        }
    },
    upgradeLevels: {},
    leaderboard: [],
    victoryShown: false,
    currentSlot: 1,
    gameStarted: false,
    gameLoopInterval: null,
    // Для дерева
    selectedTreeNode: null,
    // Перетаскивание
    treePanX: 0,
    treePanY: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragStartPanX: 0,
    dragStartPanY: 0,
};

// Инициализация уровней
function initUpgradeLevels() {
    for (const key in G.upgradeTree) G.upgradeLevels[key] = 0;
    G.upgradeLevels['root'] = 1;
}
initUpgradeLevels();

// -------------------- DOM-РЕФЫ ----------------------------
const $ = id => document.getElementById(id);
const gridEl = $('grid');
const buildOverlay = $('build-overlay');
const buildOptions = $('build-options');
const buildClose = $('build-close');
const eventLog = $('event-log');
const guideModal = $('guide-modal');
const guideText = $('guide-text');
const guideIcon = $('guide-icon');
const victoryModal = $('victory-modal');
const victoryMessage = $('victory-message');
const victoryTime = $('victory-time');

const resMap = {
    oxygen: { el: $('r-oxygen'), max: $('r-oxygen-max'), bar: $('r-oxygen-bar') },
    energy: { el: $('r-energy'), max: $('r-energy-max'), bar: $('r-energy-bar') },
    water: { el: $('r-water'), max: $('r-water-max'), bar: $('r-water-bar') },
    metal: { el: $('r-metal'), max: $('r-metal-max'), bar: $('r-metal-bar') },
    science: { el: $('r-science'), max: $('r-science-max'), bar: $('r-science-bar') },
    food: { el: $('r-food'), max: $('r-food-max'), bar: $('r-food-bar') },
};

// -------------------- ХЕЛПЕРЫ ----------------------------
function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function rand(min,max){return Math.random()*(max-min)+min;}
function randInt(min,max){return Math.floor(rand(min,max+1));}
function formatNum(n){
    if(n>=1e6)return (n/1e6).toFixed(1)+'M';
    if(n>=1e3)return (n/1e3).toFixed(1)+'k';
    return Math.floor(n).toString();
}
function formatTime(seconds){
    const m=Math.floor(seconds/60);
    const s=seconds%60;
    return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}

function getBuildCost(type){
    const c=G.buildCosts[type];
    if(!c)return {};
    const base=G.research.energy?0.8:1;
    const result={};
    for(const k in c) result[k]=Math.ceil(c[k]*base);
    return result;
}

function getUpgradeCost(type,level){
    const baseCost=G.buildCosts[type];
    if(!baseCost)return {};
    const mult=Math.pow(G.upgradeCostBase,level-1);
    const result={};
    for(const k in baseCost){
        let val=Math.ceil(baseCost[k]*mult*0.6);
        if(G.research.energy && (k==='energy'||k==='water')) val=Math.ceil(val*0.8);
        result[k]=Math.max(1,val);
    }
    return result;
}

function getProduction(type,level){
    const base=G.rates[type]||0;
    const mult=1+(level-1)*0.3;
    let val=base*mult;
    // Бонусы (снижены)
    const miningLvl=G.upgradeLevels.mining||0;
    const miningAuto=G.upgradeLevels.mining_auto||0;
    const miningDeep=G.upgradeLevels.mining_deep||0;
    const energyLvl=G.upgradeLevels.energy||0;
    const solarBoost=G.upgradeLevels.solar_boost||0;
    const lifeLvl=G.upgradeLevels.life||0;
    const waterPurify=G.upgradeLevels.water_purify||0;
    const hydro=G.upgradeLevels.hydroponics||0;
    const oxygenGen=G.upgradeLevels.oxygen_gen||0;
    const scienceLvl=G.upgradeLevels.science||0;
    const scienceIncome=G.upgradeLevels.science_income||0;
    const robotics=G.upgradeLevels.robotics||0;
    const ecology=G.upgradeLevels.ecology||0;
    const spaceTech=G.upgradeLevels.space_tech||0;
    const terraBonus=1+(G.terraformingLevel*0.035);
    const terraBoost=G.upgradeLevels.terra_boost||0;
    const finalTerraBonus=terraBonus*(1+terraBoost*0.06);

    if(type==='drill'){
        val*=(1+miningLvl*0.06);
        val*=(1+miningAuto*0.08);
        val*=(1+miningDeep*0.09);
        if(G.research.drills) val*=2;
    }
    if(type==='solar'){
        val*=(1+energyLvl*0.08);
        val*=(1+solarBoost*0.06);
        if(G.research.energy) val*=1.3;
    }
    if(type==='generator'){
        val*=(1+oxygenGen*0.08);
        val*=(1+lifeLvl*0.025);
    }
    if(type==='farm'){
        val*=(1+hydro*0.10);
        val*=(1+lifeLvl*0.025);
        if(G.research.biotech) val*=1.5;
    }
    if(type==='water_extractor'){
        val*=(1+waterPurify*0.12);
        val*=(1+lifeLvl*0.025);
    }
    if(type==='lab'){
        val*=(1+scienceLvl*0.08);
        val*=(1+scienceIncome*0.08);
        if(G.research.colonization) val*=1.2;
    }
    val*=(1+robotics*0.04);
    val*=(1+ecology*0.04);
    val*=(1+spaceTech*0.04);
    val*=finalTerraBonus;
    return val;
}

function getModuleLabel(type){
    const map={drill:'Бур',solar:'Панель',generator:'Генератор',lab:'Лаборатория',living:'Жилой блок',warehouse:'Склад',farm:'Ферма',water_extractor:'Вододобытчик',port:'Космопорт'};
    return map[type]||type;
}
function getModuleIcon(type){
    const map={drill:'⛏️',solar:'☀️',generator:'💨',lab:'🧪',living:'🏠',warehouse:'📦',farm:'🌾',water_extractor:'💧',port:'🚀'};
    return map[type]||'❓';
}

function canAfford(cost){
    for(const k in cost) if((G.resources[k]||0)<cost[k]) return false;
    return true;
}
function spendResources(cost){
    for(const k in cost){ G.resources[k]=(G.resources[k]||0)-cost[k]; if(G.resources[k]<0)G.resources[k]=0; }
}
function addResource(type,amount){
    const max=G.storage[type]||999999;
    G.resources[type]=(G.resources[type]||0)+amount;
    if(G.resources[type]>max)G.resources[type]=max;
    if(G.resources[type]<0)G.resources[type]=0;
}
function isCellEmpty(index){return G.grid[index]===null;}
function hasLivingBlock(){ for(const cell of G.grid) if(cell&&cell.type==='living')return true; return false; }
function hasLab(){ for(const cell of G.grid) if(cell&&cell.type==='lab')return true; return false; }

// -------------------- СОХРАНЕНИЕ / ЗАГРУЗКА (2 слота) --------------------
function getSaveKey(slot){ return 'mars_forpost_save_v9_slot'+slot; }

function saveGame(slot, silent){
    slot=slot||G.currentSlot;
    try{
        const data={
            resources:G.resources, storage:G.storage, grid:G.grid,
            population:G.population, maxPopulation:G.maxPopulation,
            totalColonists:G.totalColonists, research:G.research,
            researchProgress:G.researchProgress, terraformingLevel:G.terraformingLevel,
            gameTime:G.gameTime, tick:G.tick, eventTimer:G.eventTimer,
            eventActive:G.eventActive, damagedCells:G.damagedCells,
            upgradeLevels:G.upgradeLevels, leaderboard:G.leaderboard,
            victoryAchieved:G.victoryAchieved, gameOver:G.gameOver,
            progressScore:G.progressScore, startTime:G.startTime,
            victoryTime:G.victoryTime, victoryShown:G.victoryShown
        };
        localStorage.setItem(getSaveKey(slot), JSON.stringify(data));
        if(!silent) addEventLog(`💾 Сохранено в слот ${slot}`, 'good');
    }catch(e){}
}

function loadGame(slot){
    slot=slot||G.currentSlot;
    try{
        const raw=localStorage.getItem(getSaveKey(slot));
        if(!raw)return false;
        const data=JSON.parse(raw);
        Object.assign(G.resources, data.resources||{});
        Object.assign(G.storage, data.storage||{});
        G.grid=data.grid||Array(25).fill(null);
        G.population=data.population||0;
        G.maxPopulation=data.maxPopulation||0;
        G.totalColonists=data.totalColonists||0;
        if(data.research) Object.assign(G.research, data.research);
        G.researchProgress=data.researchProgress||{};
        G.terraformingLevel=data.terraformingLevel||0;
        G.gameTime=data.gameTime||0;
        G.tick=data.tick||0;
        G.eventTimer=data.eventTimer||60;
        G.eventActive=data.eventActive||null;
        G.damagedCells=data.damagedCells||[];
        if(data.upgradeLevels) Object.assign(G.upgradeLevels, data.upgradeLevels);
        if(data.leaderboard) G.leaderboard=data.leaderboard;
        G.victoryAchieved=data.victoryAchieved||false;
        G.gameOver=data.gameOver||false;
        G.progressScore=data.progressScore||0;
        G.startTime=data.startTime||Date.now();
        G.victoryTime=data.victoryTime||null;
        G.victoryShown=data.victoryShown||false;
        for(const idx of G.damagedCells) if(G.grid[idx]) G.grid[idx].damaged=true;
        return true;
    }catch(e){return false;}
}

// -------------------- ОСНОВНАЯ ЛОГИКА --------------------
function buildModule(index,type){
    if(type==='lab' && !hasLivingBlock()){ showLabLockModal(); return false; }
    if(type==='port'){
        if(G.terraformingLevel<4){ addEventLog('❌ Требуется завершить терраформинг (4 уровня)!','bad'); return false; }
        if(!G.research.colonization){ addEventLog('❌ Требуется исследование "Колонизация"!','bad'); return false; }
        for(const cell of G.grid) if(cell&&cell.type==='port'){ addEventLog('❌ Космопорт уже построен.','bad'); return false; }
    }
    if(!isCellEmpty(index))return false;
    const cost=getBuildCost(type);
    if(!canAfford(cost))return false;
    spendResources(cost);
    G.grid[index]={type, level:1, damaged:false, workers:[]};
    if(type==='living'){
        G.maxPopulation+=G.livingPop;
        const newCount=Math.min(G.livingPop, G.maxPopulation-G.population);
        G.population+=newCount;
        G.totalColonists+=newCount;
    }
    if(type==='warehouse'){
        const bonus=G.warehouseBonus;
        for(const k in G.storage) G.storage[k]+=bonus;
        for(const k in G.storage) if(G.resources[k]>G.storage[k]) G.resources[k]=G.storage[k];
    }
    if(type==='port'){
        G.win=true;
        G.victoryTime=G.gameTime;
        addEventLog('🏆 ПОБЕДА! Космопорт построен!','good');
        updateLeaderboard();
        showVictoryScreen('Космопорт построен! Вы колонизировали Марс!');
    }
    G.progressScore+=10;
    updateUI();
    saveGame(G.currentSlot, true);
    return true;
}

function upgradeModule(index){
    const cell=G.grid[index];
    if(!cell)return false;
    if(cell.damaged)return repairModule(index);
    if(cell.type==='port')return false;
    const cost=getUpgradeCost(cell.type,cell.level);
    if(!canAfford(cost))return false;
    spendResources(cost);
    cell.level+=1;
    if(cell.type==='living'){
        G.maxPopulation+=G.livingPop;
        const newCount=Math.min(G.livingPop, G.maxPopulation-G.population);
        G.population+=newCount;
        G.totalColonists+=newCount;
    }
    if(cell.type==='warehouse'){
        const bonus=G.warehouseBonus;
        for(const k in G.storage) G.storage[k]+=bonus;
        for(const k in G.storage) if(G.resources[k]>G.storage[k]) G.resources[k]=G.storage[k];
    }
    G.progressScore+=5;
    updateUI();
    saveGame(G.currentSlot, true);
    return true;
}

function repairModule(index){
    const cell=G.grid[index];
    if(!cell||!cell.damaged)return false;
    const cost={metal:6+cell.level*2, energy:4+cell.level};
    if(!canAfford(cost))return false;
    spendResources(cost);
    cell.damaged=false;
    const idx=G.damagedCells.indexOf(index);
    if(idx>-1)G.damagedCells.splice(idx,1);
    G.progressScore+=2;
    updateUI();
    saveGame(G.currentSlot, true);
    return true;
}

function damageModule(index){
    const cell=G.grid[index];
    if(!cell||cell.damaged)return;
    cell.damaged=true;
    if(!G.damagedCells.includes(index))G.damagedCells.push(index);
    updateUI();
}

function deleteModule(index){
    const cell=G.grid[index];
    if(!cell)return false;
    const cost=getBuildCost(cell.type);
    for(const k in cost) G.resources[k]=(G.resources[k]||0)+Math.floor(cost[k]*0.5);
    if(cell.type==='living'){
        G.maxPopulation-=G.livingPop;
        if(G.population>G.maxPopulation) G.population=G.maxPopulation;
    }
    if(cell.type==='warehouse'){
        const bonus=G.warehouseBonus;
        for(const k in G.storage) G.storage[k]=Math.max(100,G.storage[k]-bonus);
        for(const k in G.storage) if(G.resources[k]>G.storage[k]) G.resources[k]=G.storage[k];
    }
    G.grid[index]=null;
    const idx=G.damagedCells.indexOf(index);
    if(idx>-1)G.damagedCells.splice(idx,1);
    addEventLog('🗑️ Модуль удалён.','good');
    updateUI();
    saveGame(G.currentSlot, true);
    return true;
}

// Управление рабочими (отдельные кнопки)
function assignWorker(index){
    const cell=G.grid[index];
    if(!cell||cell.damaged)return false;
    if(cell.workers.length>=2){ addEventLog('❌ На модуле уже максимум рабочих (2).','bad'); return false; }
    const freeColonists=G.population-getTotalWorkers();
    if(freeColonists<=0){ addEventLog('❌ Нет свободных колонистов.','bad'); return false; }
    cell.workers.push('w'+Date.now()+randInt(0,999));
    G.progressScore+=1;
    updateUI();
    saveGame(G.currentSlot, true);
    return true;
}
function removeWorker(index){
    const cell=G.grid[index];
    if(!cell||cell.workers.length===0)return false;
    cell.workers.pop();
    updateUI();
    saveGame(G.currentSlot, true);
    return true;
}
function getTotalWorkers(){
    let total=0;
    for(const cell of G.grid) if(cell&&cell.workers) total+=cell.workers.length;
    return total;
}

// -------------------- ДРЕВО УЛУЧШЕНИЙ (НОВАЯ ВЕРСИЯ) --------------------
// Эмодзи для каждого улучшения (вместо вопросительных знаков)
const treeEmojis = {
    root: '🚀',
    mining: '⛏️',
    mining_auto: '⚙️',
    mining_deep: '🛠️',
    robotics: '🤖',
    energy: '⚡',
    solar_boost: '☀️',
    battery: '🔋',
    life: '🌱',
    water_purify: '💧',
    hydroponics: '🌿',
    oxygen_gen: '🌬️',
    ecology: '🌍',
    science: '🔬',
    lab_boost: '🧪',
    science_income: '📊',
    terraforming: '🌎',
    terra_boost: '🌡️',
    space_tech: '🛰️',
    colonization: '👨‍🚀',
    grid_expand: '📐'
};

// Позиции узлов (x, y) в пикселях относительно центра контейнера
function getTreePositions() {
    const pos = {};
    // Корень в центре
    pos.root = { x: 0, y: 0 };
    // Первый уровень (дети корня)
    pos.mining = { x: -250, y: 0 };
    pos.energy = { x: 250, y: 0 };
    pos.life = { x: 0, y: -250 };
    pos.science = { x: 0, y: 250 };
    pos.terraforming = { x: 180, y: 180 };
    // Второй уровень
    pos.mining_auto = { x: -400, y: -30 };
    pos.mining_deep = { x: -400, y: 30 };
    pos.solar_boost = { x: 400, y: -30 };
    pos.battery = { x: 400, y: 30 };
    pos.water_purify = { x: -150, y: -400 };
    pos.hydroponics = { x: 0, y: -400 };
    pos.oxygen_gen = { x: 150, y: -400 };
    pos.lab_boost = { x: 150, y: 400 };
    pos.science_income = { x: -150, y: 400 };
    pos.terra_boost = { x: 300, y: 300 };
    // Третий уровень
    pos.robotics = { x: -400, y: 100 };
    pos.ecology = { x: 0, y: -500 };
    pos.space_tech = { x: 0, y: 150 }; // между ветками
    pos.colonization = { x: 0, y: 250 };
    // Расширение базы (отдельно)
    pos.grid_expand = { x: 350, y: -150 };
    return pos;
}

function isNodeVisible(id) {
    if (id === 'root') return true;
    const node = G.upgradeTree[id];
    if (!node) return false;
    // Проверяем, разблокирован ли родитель
    let parentVisible = false;
    for (const key in G.upgradeTree) {
        if (G.upgradeTree[key].children && G.upgradeTree[key].children.includes(id)) {
            if ((G.upgradeLevels[key] || 0) > 0) {
                parentVisible = true;
                break;
            }
        }
    }
    if (!parentVisible) return false;
    // Проверяем требования
    if (node.requires) {
        for (const req of node.requires) {
            if ((G.upgradeLevels[req] || 0) <= 0) return false;
        }
    }
    return true;
}

function renderUpgradeTree() {
    const container = $('upgrade-tree-container');
    if (!container) return;
    // Очищаем только дочерние элементы, но сохраняем SVG и узлы
    // Мы будем пересоздавать всё заново, так проще.
    container.innerHTML = '';

    // Применяем панорамирование
    container.style.transform = `translate(${G.treePanX}px, ${G.treePanY}px)`;
    container.style.cursor = 'grab';

    const positions = getTreePositions();
    const allIds = Object.keys(G.upgradeTree);
    const visibleIds = allIds.filter(id => isNodeVisible(id));

    // Определяем размеры контейнера
    const rect = container.getBoundingClientRect();
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;
    const centerX = width / 2;
    const centerY = height / 2;

    // Рисуем линии через SVG
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'tree-svg');
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.position = 'absolute';
    svg.style.top = '0';
    svg.style.left = '0';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '1';
    container.appendChild(svg);

    // Сначала рисуем линии между родителями и детьми (только для видимых)
    for (const id of visibleIds) {
        const node = G.upgradeTree[id];
        if (!node.children) continue;
        for (const childId of node.children) {
            if (!visibleIds.includes(childId)) continue;
            const parentPos = positions[id];
            const childPos = positions[childId];
            if (!parentPos || !childPos) continue;
            const x1 = centerX + parentPos.x;
            const y1 = centerY + parentPos.y;
            const x2 = centerX + childPos.x;
            const y2 = centerY + childPos.y;
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', x1);
            line.setAttribute('y1', y1);
            line.setAttribute('x2', x2);
            line.setAttribute('y2', y2);
            line.setAttribute('stroke', 'rgba(100,180,255,0.15)');
            line.setAttribute('stroke-width', '2');
            svg.appendChild(line);
        }
    }

    // Теперь рисуем узлы
    for (const id of visibleIds) {
        const pos = positions[id];
        if (!pos) continue;
        const node = G.upgradeTree[id];
        const level = G.upgradeLevels[id] || 0;
        const maxLevel = node.maxLevel;
        const isRoot = id === 'root';
        const available = isUpgradeAvailable(id);
        const cost = getUpgradeCostTree(id);
        const canBuy = available && cost !== Infinity && (G.resources[node.resource]||0) >= cost;
        const isUnlocked = level > 0;
        const isSelected = G.selectedTreeNode === id;

        const div = document.createElement('div');
        div.className = 'tree-node-abs';
        if (isUnlocked) div.classList.add('unlocked');
        else if (!available) div.classList.add('locked');
        if (isSelected) div.classList.add('selected');
        div.style.left = (centerX + pos.x) + 'px';
        div.style.top = (centerY + pos.y) + 'px';
        div.dataset.id = id;

        // Иконка (эмодзи)
        const iconSpan = document.createElement('span');
        iconSpan.className = 'node-icon';
        iconSpan.textContent = treeEmojis[id] || '❓';
        div.appendChild(iconSpan);

        // Бейдж уровня
        if (!isRoot && level > 0) {
            const badge = document.createElement('span');
            badge.className = 'node-level-badge';
            badge.textContent = level;
            div.appendChild(badge);
        }

        // Маленькое имя
        const nameSpan = document.createElement('span');
        nameSpan.className = 'node-name-tiny';
        nameSpan.textContent = node.name.replace(/[^\w\s]/g, '').trim();
        div.appendChild(nameSpan);

        // Обработчики кликов
        div.addEventListener('click', (e) => {
            e.stopPropagation();
            // Выделяем узел и показываем панель
            G.selectedTreeNode = id;
            showTreeInfo(id);
            renderUpgradeTree(); // перерисовка для снятия выделения с других
        });
        div.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            // Покупка
            buyTreeNode(id);
        });

        container.appendChild(div);
    }

    // Если есть выбранный узел, обновляем панель
    if (G.selectedTreeNode && visibleIds.includes(G.selectedTreeNode)) {
        showTreeInfo(G.selectedTreeNode);
    } else {
        hideTreeInfo();
    }
}

function showTreeInfo(id) {
    const panel = $('tree-info-panel');
    if (!panel) return;
    const node = G.upgradeTree[id];
    if (!node) return;
    const level = G.upgradeLevels[id] || 0;
    const maxLevel = node.maxLevel;
    const cost = getUpgradeCostTree(id);
    const resource = node.resource;
    const canBuy = cost !== Infinity && (G.resources[resource]||0) >= cost;

    const iconSpan = $('tree-info-icon');
    iconSpan.textContent = treeEmojis[id] || '❓';
    $('tree-info-name').textContent = node.name;
    $('tree-info-desc').textContent = node.desc;
    $('tree-info-cost').textContent = `Стоимость: ${cost === Infinity ? 'MAX' : cost + ' ' + resource} (уровень ${level}/${maxLevel})`;
    panel.style.display = 'block';
    panel.classList.add('visible');
    panel.classList.remove('flash-red');
    const btn = $('tree-buy-btn');
    btn.disabled = !canBuy || level >= maxLevel;
    btn.textContent = level >= maxLevel ? 'MAX' : 'Купить (двойной клик)';
}

function hideTreeInfo() {
    const panel = $('tree-info-panel');
    if (panel) {
        panel.style.display = 'none';
        panel.classList.remove('visible');
    }
}

function buyTreeNode(id) {
    const node = G.upgradeTree[id];
    if (!node) return;
    const level = G.upgradeLevels[id] || 0;
    if (level >= node.maxLevel) return;
    const cost = getUpgradeCostTree(id);
    if (cost === Infinity) return;
    const resource = node.resource;
    if ((G.resources[resource]||0) < cost) {
        // Мигаем красным
        const panel = $('tree-info-panel');
        if (panel) {
            panel.classList.remove('flash-red');
            void panel.offsetWidth;
            panel.classList.add('flash-red');
        }
        const nodes = document.querySelectorAll('.tree-node-abs');
        for (const el of nodes) {
            if (el.dataset && el.dataset.id === id) {
                el.classList.remove('flash-red');
                void el.offsetWidth;
                el.classList.add('flash-red');
            }
        }
        return;
    }
    // Покупаем
    G.resources[resource] -= cost;
    G.upgradeLevels[id] = level + 1;
    G.progressScore += 15;
    if (id === 'terraforming') {
        G.terraformingLevel = Math.min(4, G.terraformingLevel + 1);
        applyTerraforming(G.terraformingLevel);
        if (G.terraformingLevel >= 4 && !G.victoryAchieved) {
            G.victoryAchieved = true;
            G.victoryTime = G.gameTime;
            addEventLog('🌍 Терраформинг завершён! Марс стал пригодным для жизни!','good');
            updateLeaderboard();
            showVictoryScreen('Терраформинг завершён! Марс пригоден для жизни!');
        }
    }
    if (id === 'grid_expand') {
        expandGrid();
    }
    addEventLog(`🌳 Улучшение "${node.name}" повышено до ${G.upgradeLevels[id]} уровня!`,'good');
    updateUI();
    saveGame(G.currentSlot, true);
    renderUpgradeTree();
}

function getUpgradeCostTree(id) {
    const node = G.upgradeTree[id];
    if (!node) return Infinity;
    const level = G.upgradeLevels[id] || 0;
    if (level >= node.maxLevel) return Infinity;
    return Math.floor(node.baseCost * Math.pow(node.costMultiplier, level));
}

function isUpgradeAvailable(id) {
    const node = G.upgradeTree[id];
    if (!node) return false;
    if (id === 'root') return true;
    let parentAvailable = false;
    for (const key in G.upgradeTree) {
        if (G.upgradeTree[key].children && G.upgradeTree[key].children.includes(id)) {
            if ((G.upgradeLevels[key] || 0) > 0) {
                parentAvailable = true;
                break;
            }
        }
    }
    if (!parentAvailable) return false;
    if (node.requires) {
        for (const req of node.requires) {
            if ((G.upgradeLevels[req] || 0) <= 0) return false;
        }
    }
    const level = G.upgradeLevels[id] || 0;
    if (level >= node.maxLevel) return false;
    const cost = getUpgradeCostTree(id);
    if (cost === Infinity) return false;
    const res = G.resources[node.resource] || 0;
    return res >= cost;
}

// -------------------- ТЕРРАФОРМИНГ --------------------
function applyTerraforming(level){
    const body=document.body;
    body.classList.remove('terra-1','terra-2','terra-3','terra-4');
    if(level>=1)body.classList.add('terra-1');
    if(level>=2)body.classList.add('terra-2');
    if(level>=3)body.classList.add('terra-3');
    if(level>=4)body.classList.add('terra-4');
    const labels=['🔴 Марс','🟠 Пустыня','🟢 Саванна','🌿 Земля','🌍 Рай'];
    $('terra-label').textContent=labels[level]||labels[0];
    const colors=[
        'radial-gradient(ellipse at 30% 40%, #1a2a4a 0%, #0b0e1a 80%)',
        'radial-gradient(ellipse at 30% 40%, #4a3a1a 0%, #1a1a0e 80%)',
        'radial-gradient(ellipse at 30% 40%, #1a4a2a 0%, #0a1a0e 80%)',
        'radial-gradient(ellipse at 30% 40%, #1a5a3a 0%, #0a1a1a 80%)',
        'radial-gradient(ellipse at 30% 40%, #1a5a5a 0%, #0a1a2a 80%)'
    ];
    document.body.style.background=colors[level]||colors[0];
    const app=document.getElementById('app');
    app.style.borderColor=['rgba(100,180,255,0.1)','rgba(200,160,80,0.2)','rgba(80,200,120,0.2)','rgba(80,220,160,0.25)','rgba(80,220,220,0.3)'][level]||'rgba(100,180,255,0.1)';
    $('st-terra').textContent=`${level}/4`;
}

// -------------------- ТАБЛИЦА ЛИДЕРОВ --------------------
function updateLeaderboard(){
    if(!G.victoryAchieved&&!G.win)return;
    const entry={
        date:new Date().toISOString().slice(0,10),
        population:Math.floor(G.totalColonists),
        terraforming:G.terraformingLevel,
        time:G.victoryTime!==null?G.victoryTime:G.gameTime,
        victory:G.win?'🚀':'🌍',
        score:G.progressScore
    };
    G.leaderboard.push(entry);
    if(G.leaderboard.length>50)G.leaderboard=G.leaderboard.slice(0,50);
    saveGame(G.currentSlot, true);
}
function renderLeaderboard(mode='score'){
    const container=$('leaderboard-container');
    if(!container)return;
    container.innerHTML='';
    let sorted=[...G.leaderboard];
    if(mode==='score') sorted.sort((a,b)=>b.score-a.score);
    else { sorted=sorted.filter(e=>e.victory); sorted.sort((a,b)=>a.time-b.time); }
    if(sorted.length===0){ container.innerHTML='<div style="color:var(--text-dim);">Нет записей. Достигните победы!</div>'; return; }
    for(let i=0;i<Math.min(sorted.length,20);i++){
        const row=document.createElement('div');
        row.className='lb-row';
        const lb=sorted[i];
        row.innerHTML=`<span class="rank">#${i+1}</span><span class="name">${lb.victory} ${lb.population} кол.</span><span class="score">${mode==='score'?lb.score+' оч.':'🌍 '+lb.terraforming+'/4'}</span><span class="time">⏱️ ${formatTime(lb.time)}</span>`;
        container.appendChild(row);
    }
}

// -------------------- ПОБЕДНЫЙ ЭКРАН --------------------
function showVictoryScreen(message){
    if(G.victoryShown)return;
    G.victoryShown=true;
    victoryMessage.textContent=message;
    victoryTime.textContent=formatTime(G.victoryTime!==null?G.victoryTime:G.gameTime);
    victoryModal.classList.add('active');
}
function closeVictoryScreen(){ victoryModal.classList.remove('active'); }
document.getElementById('victory-close').addEventListener('click',closeVictoryScreen);
document.getElementById('victory-continue').addEventListener('click',closeVictoryScreen);
document.getElementById('victory-leaderboard').addEventListener('click',()=>{ closeVictoryScreen(); openLeaderboard(); });

// -------------------- ПОДСКАЗКИ --------------------
let guideTimeout=null;
function showGuide(message,icon='📖'){
    guideText.textContent=message;
    guideIcon.textContent=icon;
    guideModal.classList.add('active');
    clearTimeout(guideTimeout);
    guideTimeout=setTimeout(()=>{ guideModal.classList.remove('active'); },10000);
}
function closeGuide(){ guideModal.classList.remove('active'); clearTimeout(guideTimeout); }
document.getElementById('guide-close').addEventListener('click',closeGuide);
window.addEventListener('click',(e)=>{ if(e.target===guideModal)closeGuide(); });

// -------------------- ОПОВЕЩЕНИЯ --------------------
function addEventLog(msg,cls=''){
    const div=document.createElement('div');
    div.className='ev'+(cls?' '+cls:'');
    div.textContent=msg;
    eventLog.appendChild(div);
    while(eventLog.children.length>20) eventLog.removeChild(eventLog.firstChild);
    eventLog.scrollTop=eventLog.scrollHeight;
}
function addChoiceEvent(choices){
    const div=document.createElement('div');
    div.className='ev choice';
    div.innerHTML=`<div style="margin-bottom:4px;">Выберите действие:</div><div class="choice-options"></div>`;
    const opts=div.querySelector('.choice-options');
    for(const ch of choices){
        const btn=document.createElement('span');
        btn.className='choice-opt';
        btn.textContent=ch.label;
        btn.addEventListener('click',()=>{ ch.action(); opts.innerHTML='✅ Выполнено'; updateUI(); saveGame(G.currentSlot, true); });
        opts.appendChild(btn);
    }
    eventLog.appendChild(div);
    while(eventLog.children.length>20) eventLog.removeChild(eventLog.firstChild);
    eventLog.scrollTop=eventLog.scrollHeight;
}
function showLabLockModal(){
    const modal=$('lab-lock-modal');
    modal.classList.add('active');
    document.getElementById('lab-lock-close').addEventListener('click',()=>{ modal.classList.remove('active'); });
    window.addEventListener('click',(e)=>{ if(e.target===modal)modal.classList.remove('active'); });
}

// -------------------- ТИК --------------------
function gameTick(){
    if(G.gameOver || !G.gameStarted) return;
    const steps=G.speed;
    for(let s=0;s<steps;s++){
        G.tick++;
        G.gameTime+=1;

        let metalInc=0, energyInc=0, oxygenInc=0, scienceInc=0, foodInc=0, waterInc=0;
        const dustActive=G.eventActive&&G.eventActive.type==='dustStorm';

        for(let i=0;i<G.grid.length;i++){
            const cell=G.grid[i];
            if(!cell||cell.damaged)continue;
            const {type,level,workers}=cell;
            let prod=getProduction(type,level);
            const workerCount=workers?workers.length:0;
            const workerBonus=Math.min(workerCount,2)*0.3;
            prod*=(1+workerBonus);
            if(type==='drill')metalInc+=prod;
            if(type==='solar'){ let p=prod; if(dustActive)p*=0.5; energyInc+=p; }
            if(type==='generator')oxygenInc+=prod;
            if(type==='lab')scienceInc+=prod;
            if(type==='farm')foodInc+=prod;
            if(type==='water_extractor')waterInc+=prod;
        }

        const pop=G.population;
        const terraReduction=1-(G.terraformingLevel*0.02);
        let consumeO2=pop*G.consumption.oxygen*terraReduction;
        let consumeWater=pop*G.consumption.water*terraReduction;
        let consumeFood=pop*G.consumption.food*terraReduction;
        if(G.research.biotech) consumeFood*=0.8;

        oxygenInc-=consumeO2;
        waterInc-=consumeWater;
        foodInc-=consumeFood;

        let livingWater=0;
        for(const cell of G.grid) if(cell&&cell.type==='living'&&!cell.damaged) livingWater+=0.04*cell.level;
        waterInc+=livingWater;

        addResource('metal',metalInc);
        addResource('energy',energyInc);
        addResource('oxygen',oxygenInc);
        addResource('water',waterInc);
        addResource('science',scienceInc);
        addResource('food',foodInc);

        if(pop>0){
            let deaths=0;
            if(G.resources.oxygen<=0) deaths+=pop*0.03;
            if(G.resources.water<=0) deaths+=pop*0.03;
            if(G.resources.food<=0) deaths+=pop*0.03;
            if(deaths>0){
                deaths=Math.min(deaths,pop);
                G.population-=deaths;
                G.totalColonists-=deaths;
                if(G.population<0)G.population=0;
                if(G.population<=0){
                    G.gameOver=true;
                    addEventLog('💀 Игра окончена. Все колонисты погибли.','bad');
                    clearInterval(G.gameLoopInterval);
                    updateUI();
                    return;
                }
            }
        }

        if(G.population<G.maxPopulation && G.resources.food>0 && G.resources.water>0 && G.resources.oxygen>0){
            let growthRate=0.015+(G.maxPopulation-G.population)*0.0008;
            if(G.research.colonization) growthRate*=1.25;
            const foodRatio=G.resources.food/(G.storage.food||1);
            if(foodRatio<0.3) growthRate*=0.3;
            if(foodRatio>0.7) growthRate*=1.2;
            const growth=Math.min(growthRate, G.maxPopulation-G.population);
            if(growth>0){ G.population+=growth; G.totalColonists+=growth; }
            G.population=Math.min(G.population,G.maxPopulation);
        }

        G.eventTimer-=1;
        if(G.eventTimer<=0 && !G.eventActive){ triggerEvent(); G.eventTimer=G.eventCooldown+randInt(-20,40); }
        if(G.eventActive){
            G.eventActive.timeLeft-=1;
            if(G.eventActive.timeLeft<=0){ addEventLog('✅ Событие "'+getEventName(G.eventActive.type)+'" завершено.','good'); G.eventActive=null; updateUI(); }
        }

        if(G.totalColonists>=5000 && !G.victoryAchieved){
            G.victoryAchieved=true;
            G.victoryTime=G.gameTime;
            addEventLog('🌟 5000 колонистов! Вы создали цивилизацию!','good');
            updateLeaderboard();
            showVictoryScreen('5000 колонистов! Марс процветает!');
        }

        if(G.tick%10===0) G.progressScore+=1;
        if(G.tick%30===0) checkTreeReminder();

        updateUI();
        if(G.tick%5===0) saveGame(G.currentSlot, true);
    }
}

// -------------------- СОБЫТИЯ --------------------
function getEventName(type){ const map={dustStorm:'Пылевая буря',meteorShower:'Метеоритный дождь',find:'Находка',riot:'Восстание',solarFlare:'Солнечная вспышка'}; return map[type]||type; }
function triggerEvent(){
    const types=['dustStorm','meteorShower','find','riot','solarFlare'];
    if(G.research.energy){ const idx=types.indexOf('dustStorm'); if(idx>-1)types.splice(idx,1); }
    const type=types[randInt(0,types.length-1)];
    if(!type)return;
    G.eventActive={type,timeLeft:25,data:{}};
    switch(type){
        case'dustStorm':
            addEventLog('🌪️ Пылевая буря! Энергия падает на 50% на 25 с. Выберите действие:','bad');
            addChoiceEvent([
                {label:'🔧 Укрепить панели (металл 20)', action:()=>{ if(G.resources.metal>=20){G.resources.metal-=20; G.eventActive.data.reduced=true; addEventLog('✅ Панели укреплены.','good');} else addEventLog('❌ Не хватает металла.','bad'); }},
                {label:'⏳ Переждать', action:()=>{ addEventLog('⏳ Буря продолжается.','bad'); }}
            ]);
            break;
        case'meteorShower':{
            const candidates=[];
            for(let i=0;i<G.grid.length;i++) if(G.grid[i]&&!G.grid[i].damaged) candidates.push(i);
            if(candidates.length>0){
                const count=Math.min(randInt(1,2),candidates.length);
                for(let i=0;i<count;i++){ const idx=candidates.splice(randInt(0,candidates.length-1),1)[0]; damageModule(idx); }
                addEventLog('☄️ Метеоритный дождь! Повреждено '+count+' модулей.','bad');
            } else addEventLog('☄️ Метеоритный дождь! Все модули целы.','good');
            break;
        }
        case'find':{ const bonus=100+randInt(0,120); addResource('metal',bonus); addEventLog('💎 Находка! +'+Math.floor(bonus)+' металла.','good'); break; }
        case'riot':
            addEventLog('👥 Восстание колонистов! Требуют еды. Выберите:','bad');
            addChoiceEvent([
                {label:'🍔 Увеличить пайки (еда 30)', action:()=>{ if(G.resources.food>=30){G.resources.food-=30; addEventLog('✅ Восстание подавлено.','good');} else addEventLog('❌ Не хватает еды.','bad'); }},
                {label:'💪 Подавить силой (потеря колонистов)', action:()=>{ const loss=Math.min(3,G.population); G.population-=loss; G.totalColonists-=loss; addEventLog('💥 Подавление, потеряно '+loss+' колонистов.','bad'); if(G.population<=0){G.gameOver=true; addEventLog('💀 Игра окончена.','bad'); clearInterval(G.gameLoopInterval); updateUI();} }}
            ]);
            break;
        case'solarFlare':
            addEventLog('☀️ Солнечная вспышка! Энергия +30%, но панели могут выйти из строя.','good');
            const panels=[];
            for(let i=0;i<G.grid.length;i++) if(G.grid[i]&&G.grid[i].type==='solar'&&!G.grid[i].damaged) panels.push(i);
            if(panels.length>0){ const idx=panels[randInt(0,panels.length-1)]; damageModule(idx); addEventLog('⚡ Одна панель повреждена.','bad'); }
            break;
    }
    updateUI();
}

// -------------------- UI ОТРИСОВКА --------------------
function updateUI(){
    for(const k in resMap){
        const val=G.resources[k]||0;
        const max=G.storage[k]||999999;
        const el=resMap[k].el;
        const maxEl=resMap[k].max;
        const bar=resMap[k].bar;
        if(el)el.textContent=formatNum(val);
        if(maxEl)maxEl.textContent=k==='science'?'∞':formatNum(max);
        if(bar){ const pct=max>0?Math.min(100,(val/max)*100):0; bar.style.width=pct+'%'; }
    }
    $('pop-count').textContent=Math.floor(G.population);
    $('pop-max').textContent=Math.floor(G.maxPopulation);
    $('progress-score').textContent=G.progressScore;
    if(!G.gameOver&&!G.victoryShown){
        $('st-time').textContent=formatTime(G.gameTime);
    } else {
        $('st-time').textContent=formatTime(G.victoryTime!==null?G.victoryTime:G.gameTime);
    }
    const warehouseCount=G.grid.filter(c=>c&&c.type==='warehouse').length;
    const totalBonus=warehouseCount*G.warehouseBonus;
    $('st-warehouse').textContent='+'+totalBonus+' места';
    renderGrid();
    renderStats();
    renderTerraform();
    // Древо не перерисовываем здесь, чтобы не сбрасывать выделение при обновлении
    // но если окно открыто, обновим?
    if ($('upgrade-tree-modal').classList.contains('active')) {
        renderUpgradeTree();
    }
}

function renderGrid(){
    gridEl.innerHTML='';
    gridEl.style.gridTemplateColumns='repeat(5,1fr)';
    for(let i=0;i<G.grid.length;i++){
        const cell=document.createElement('div');
        cell.className='cell';
        const data=G.grid[i];
        cell.dataset.index=i;
        if(data){
            const icon=getModuleIcon(data.type);
            const label=getModuleLabel(data.type);
            const prod=getProduction(data.type,data.level);
            const prodStr=prod>0?'+'+prod.toFixed(1):'';
            const workerCount=data.workers?data.workers.length:0;
            const cost=getUpgradeCost(data.type,data.level);
            const costStr=Object.entries(cost).map(([k,v])=>`${k}:${v}`).join(' ');
            const canAssign = (G.population - getTotalWorkers()) > 0 && workerCount < 2 && !data.damaged;
            const canRemove = workerCount > 0 && !data.damaged;

            cell.innerHTML=`
                        <span class="mod-icon">${icon}</span>
                        <span class="mod-level">${data.level}</span>
                        ${prodStr?`<span class="mod-prod">${prodStr}</span>`:''}
                        <span class="mod-label">${label}</span>
                        <div class="upgrade-hint">${data.damaged?'🔧 Ремонт':'⬆ Улучшить'} ${costStr?' ('+costStr+')':''}</div>
                        <div class="worker-btns">
                            <button class="worker-btn plus" data-index="${i}" data-action="assign" ${canAssign?'':'disabled'}>+</button>
                            <button class="worker-btn minus" data-index="${i}" data-action="remove" ${canRemove?'':'disabled'}>−</button>
                        </div>
                        ${data.damaged?'<div class="particles"></div>':''}
                    `;
            if(data.damaged)cell.classList.add('damaged');
            cell.addEventListener('click',(e)=>{
                if(e.target.closest('.worker-btn')) return;
                if(data.damaged) repairModule(i);
                else upgradeModule(i);
            });
            cell.addEventListener('contextmenu',(e)=>{ e.preventDefault(); if(confirm('Удалить модуль?')) deleteModule(i); });
            const plusBtn=cell.querySelector('.worker-btn.plus');
            const minusBtn=cell.querySelector('.worker-btn.minus');
            if(plusBtn){
                plusBtn.addEventListener('click',(e)=>{
                    e.stopPropagation();
                    if(!plusBtn.disabled) assignWorker(i);
                });
            }
            if(minusBtn){
                minusBtn.addEventListener('click',(e)=>{
                    e.stopPropagation();
                    if(!minusBtn.disabled) removeWorker(i);
                });
            }
        } else {
            cell.classList.add('empty');
            cell.innerHTML='<span style="opacity:0.15;font-size:20px;">➕</span>';
            cell.addEventListener('click',()=>showBuildMenu(i));
        }
        gridEl.appendChild(cell);
    }
}

function renderStats(){
    let metalInc=0,energyInc=0,oxygenInc=0,scienceInc=0,foodInc=0,waterInc=0;
    let moduleCount=0;
    const dustActive=G.eventActive&&G.eventActive.type==='dustStorm';
    for(const cell of G.grid){
        if(!cell||cell.damaged)continue;
        moduleCount++;
        const prod=getProduction(cell.type,cell.level);
        const workerBonus=(cell.workers?Math.min(cell.workers.length,2):0)*0.3;
        const p=prod*(1+workerBonus);
        if(cell.type==='drill')metalInc+=p;
        if(cell.type==='solar'){ let e=p; if(dustActive)e*=0.5; energyInc+=e; }
        if(cell.type==='generator')oxygenInc+=p;
        if(cell.type==='lab')scienceInc+=p;
        if(cell.type==='farm')foodInc+=p;
        if(cell.type==='water_extractor')waterInc+=p;
    }
    const pop=G.population;
    const terraReduction=1-(G.terraformingLevel*0.02);
    let consumeO2=pop*G.consumption.oxygen*terraReduction;
    let consumeWater=pop*G.consumption.water*terraReduction;
    let consumeFood=pop*G.consumption.food*terraReduction;
    if(G.research.biotech) consumeFood*=0.8;
    let livingWater=0;
    for(const cell of G.grid) if(cell&&cell.type==='living'&&!cell.damaged) livingWater+=0.04*cell.level;
    waterInc+=livingWater;
    waterInc-=consumeWater;
    oxygenInc-=consumeO2;
    foodInc-=consumeFood;

    $('st-colonists').textContent=Math.floor(G.population);
    $('st-modules').textContent=moduleCount;
    $('st-metal').textContent=(metalInc>=0?'+':'')+metalInc.toFixed(1)+'/с';
    $('st-energy').textContent=(energyInc>=0?'+':'')+energyInc.toFixed(1)+'/с';
    $('st-oxygen').textContent=(oxygenInc>=0?'+':'')+oxygenInc.toFixed(1)+'/с';
    $('st-science').textContent=(scienceInc>=0?'+':'')+scienceInc.toFixed(1)+'/с';
    $('st-food').textContent=(foodInc>=0?'+':'')+foodInc.toFixed(1)+'/с';
    $('st-water').textContent=(waterInc>=0?'+':'')+waterInc.toFixed(1)+'/с';
}

function renderTerraform(){
    const pct=(G.terraformingLevel/4)*100;
    $('terra-fill').style.width=pct+'%';
    applyTerraforming(G.terraformingLevel);
}

// -------------------- ПОСТРОЙКА (меню) --------------------
function showBuildMenu(index){
    buildOverlay.classList.add('active');
    buildOptions.innerHTML='';
    const types=['drill','solar','generator','lab','living','warehouse','farm','water_extractor'];
    if(G.research.colonization && G.terraformingLevel>=4){
        let hasPort=false;
        for(const cell of G.grid) if(cell&&cell.type==='port') hasPort=true;
        if(!hasPort) types.push('port');
    }
    const labels={drill:'Бур',solar:'Панель',generator:'Генератор',lab:'Лаборатория',living:'Жилой блок',warehouse:'Склад',farm:'Ферма',water_extractor:'Вододобытчик',port:'Космопорт'};
    const icons={drill:'⛏️',solar:'☀️',generator:'💨',lab:'🧪',living:'🏠',warehouse:'📦',farm:'🌾',water_extractor:'💧',port:'🚀'};
    for(const type of types){
        const cost=getBuildCost(type);
        const can=canAfford(cost);
        let disabled=false;
        if(type==='lab' && !hasLivingBlock()) disabled=true;
        const div=document.createElement('div');
        div.className='build-opt'+(can&&!disabled?'':' disabled');
        const costStr=Object.entries(cost).map(([k,v])=>`${k}: ${v}`).join(' ');
        div.innerHTML=`<span class="b-icon">${icons[type]}</span><div class="b-name">${labels[type]}</div><div class="b-cost">${costStr}</div>${disabled?'<div style="font-size:10px;color:#ef5350;">🔒 Требуется жилой блок</div>':''}`;
        if(can&&!disabled){
            div.addEventListener('click',()=>{
                if(buildModule(index,type)){ addEventLog('🏗️ Построен '+labels[type]+'!','good'); buildOverlay.classList.remove('active'); updateUI(); saveGame(G.currentSlot, true); }
            });
        }
        buildOptions.appendChild(div);
    }
}

// -------------------- ВКЛАДКИ --------------------
document.querySelectorAll('.panel-tab').forEach(tab=>{
    tab.addEventListener('click',()=>{
        if(tab.id==='open-upgrade-tree-full'){ G.lastTreeOpenTime=Date.now(); openUpgradeTreeFull(); return; }
        if(tab.id==='open-leaderboard'){ openLeaderboard(); return; }
        document.querySelectorAll('.panel-tab').forEach(t=>t.classList.remove('active'));
        tab.classList.add('active');
        document.querySelectorAll('.tab-content').forEach(c=>c.classList.remove('active'));
        const target=document.getElementById('tab-'+tab.dataset.tab);
        if(target) target.classList.add('active');
    });
});

// -------------------- МОДАЛЬНЫЕ ОКНА --------------------
function openUpgradeTreeFull(){
    const modal=$('upgrade-tree-modal');
    modal.classList.add('active');
    // Сброс панорамирования при открытии
    G.treePanX = 0;
    G.treePanY = 0;
    renderUpgradeTree();
    G.lastTreeOpenTime=Date.now();
}
function closeUpgradeTreeFull(){ $('upgrade-tree-modal').classList.remove('active'); }
function openLeaderboard(){ const modal=$('leaderboard-modal'); modal.classList.add('active'); renderLeaderboard('score'); document.querySelectorAll('.lb-tab').forEach(tab=>{ tab.addEventListener('click',()=>{ document.querySelectorAll('.lb-tab').forEach(t=>t.classList.remove('active')); tab.classList.add('active'); renderLeaderboard(tab.dataset.lb); }); }); }
function closeLeaderboard(){ $('leaderboard-modal').classList.remove('active'); }
document.querySelector('#upgrade-tree-modal .modal-close').addEventListener('click',closeUpgradeTreeFull);
document.querySelector('#leaderboard-modal .modal-close').addEventListener('click',closeLeaderboard);
window.addEventListener('click',(e)=>{ if(e.target.classList.contains('modal')) e.target.classList.remove('active'); });

// -------------------- УСКОРЕНИЕ --------------------
document.querySelectorAll('.speed-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
        document.querySelectorAll('.speed-btn').forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        G.speed=parseInt(btn.dataset.speed);
    });
});

// -------------------- КЛИК ПО РЕСУРСАМ (+2) --------------------
document.querySelectorAll('.res-click').forEach(el=>{
    el.addEventListener('click',()=>{
        const type=el.dataset.res;
        if(!type)return;
        if(type==='science' && !hasLab()){ addEventLog('❌ Нет лаборатории! Нельзя собирать науку.','bad'); return; }
        addResource(type,2);
        G.progressScore+=1;
        const el2=resMap[type]?.el;
        if(el2){ el2.style.transform='scale(1.25)'; el2.style.color='#fff'; setTimeout(()=>{ el2.style.transform=''; el2.style.color=''; },200); }
        updateUI();
    });
});

// -------------------- КЛИК ПО ОЧКАМ (лидеры) --------------------
$('score-display').addEventListener('click',()=>{ openLeaderboard(); });

// -------------------- ЗАКРЫТИЕ ОВЕРЛЕЯ ПОСТРОЙКИ --------------------
buildClose.addEventListener('click',()=>buildOverlay.classList.remove('active'));
buildOverlay.addEventListener('click',(e)=>{ if(e.target===buildOverlay)buildOverlay.classList.remove('active'); });

// -------------------- НАПОМИНАНИЯ О ДРЕВЕ --------------------
let lastTreeReminder=0;
function checkTreeReminder(){
    if(G.gameOver||G.victoryShown)return;
    const now=Date.now();
    if(now-G.lastTreeOpenTime>180000){
        let hasAvailable=false;
        for(const key in G.upgradeTree){
            if(key==='root')continue;
            if(isUpgradeAvailable(key)){ hasAvailable=true; break; }
        }
        if(hasAvailable){
            showGuide('🌳 В древе улучшений есть доступные улучшения! Откройте его, чтобы усилить колонию.','🌳');
            G.lastTreeOpenTime=now;
        }
    }
}

// -------------------- ПЕРЕТАСКИВАНИЕ ДРЕВА --------------------
function initTreePan() {
    const container = $('upgrade-tree-container');
    if (!container) return;

    container.addEventListener('mousedown', (e) => {
        // Не захватываем, если клик по узлу
        if (e.target.closest('.tree-node-abs')) return;
        G.isDragging = true;
        G.dragStartX = e.clientX;
        G.dragStartY = e.clientY;
        G.dragStartPanX = G.treePanX;
        G.dragStartPanY = G.treePanY;
        container.style.cursor = 'grabbing';
        e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
        if (!G.isDragging) return;
        const dx = e.clientX - G.dragStartX;
        const dy = e.clientY - G.dragStartY;
        G.treePanX = G.dragStartPanX + dx;
        G.treePanY = G.dragStartPanY + dy;
        container.style.transform = `translate(${G.treePanX}px, ${G.treePanY}px)`;
    });

    window.addEventListener('mouseup', () => {
        if (G.isDragging) {
            G.isDragging = false;
            container.style.cursor = 'grab';
        }
    });

    // Для сенсорных устройств
    container.addEventListener('touchstart', (e) => {
        if (e.target.closest('.tree-node-abs')) return;
        const touch = e.touches[0];
        G.isDragging = true;
        G.dragStartX = touch.clientX;
        G.dragStartY = touch.clientY;
        G.dragStartPanX = G.treePanX;
        G.dragStartPanY = G.treePanY;
        e.preventDefault();
    }, { passive: false });

    window.addEventListener('touchmove', (e) => {
        if (!G.isDragging) return;
        const touch = e.touches[0];
        const dx = touch.clientX - G.dragStartX;
        const dy = touch.clientY - G.dragStartY;
        G.treePanX = G.dragStartPanX + dx;
        G.treePanY = G.dragStartPanY + dy;
        container.style.transform = `translate(${G.treePanX}px, ${G.treePanY}px)`;
        e.preventDefault();
    }, { passive: false });

    window.addEventListener('touchend', () => {
        if (G.isDragging) {
            G.isDragging = false;
        }
    });
}

// -------------------- ИНИЦИАЛИЗАЦИЯ --------------------
function init(){
    // Загружаем слот 1 по умолчанию
    const loaded = loadGame(1);
    if (!loaded) {
        // Новая игра
        G.resources = { oxygen: 30, energy: 40, water: 20, metal: 15, science: 0, food: 15 };
        G.storage = { oxygen: 120, energy: 120, water: 120, metal: 120, science: 999999, food: 120 };
        G.grid = Array(25).fill(null);
        G.population = 0; G.maxPopulation = 0; G.totalColonists = 0;
        G.research = { drills: 0, energy: 0, biotech: 0, terraforming: 0, colonization: 0 };
        G.terraformingLevel = 0;
        G.eventTimer = 60;
        G.damagedCells = [];
        initUpgradeLevels();
        G.leaderboard = [];
        G.victoryAchieved = false; G.gameOver = false; G.progressScore = 0;
        G.startTime = Date.now(); G.victoryTime = null; G.victoryShown = false;
        G.lastTreeOpenTime = Date.now();
        G.currentSlot = 1;
        // Добавляем начальные модули
        buildModule(12, 'drill');
        buildModule(13, 'solar');
        buildModule(7, 'generator');
        buildModule(17, 'farm');
        buildModule(14, 'water_extractor');
        addEventLog('🚀 Добро пожаловать на Марс! Постройте свои первые модули.','good');
        addEventLog('💡 Клик по пустой ячейке — построить модуль.','good');
        saveGame(1, true);
    } else {
        addEventLog('📡 Загрузка сохранения из слота 1... Привет, командир!','good');
        if (G.victoryAchieved && !G.victoryShown) {
            const msg = G.win ? 'Космопорт построен! Вы колонизировали Марс!' : 'Терраформинг завершён! Марс пригоден для жизни!';
            showVictoryScreen(msg);
        }
    }

    applyTerraforming(G.terraformingLevel);
    updateUI();
    saveGame(1, true);

    // Обработчики кнопок слотов (загрузка)
    document.querySelectorAll('.save-slot-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const slot = parseInt(btn.dataset.slot);
            saveGame(G.currentSlot, true);
            const loaded = loadGame(slot);
            if (!loaded) {
                G.resources = { oxygen: 30, energy: 40, water: 20, metal: 15, science: 0, food: 15 };
                G.storage = { oxygen: 120, energy: 120, water: 120, metal: 120, science: 999999, food: 120 };
                G.grid = Array(25).fill(null);
                G.population = 0; G.maxPopulation = 0; G.totalColonists = 0;
                G.research = { drills: 0, energy: 0, biotech: 0, terraforming: 0, colonization: 0 };
                G.terraformingLevel = 0;
                G.eventTimer = 60;
                G.damagedCells = [];
                initUpgradeLevels();
                G.leaderboard = [];
                G.victoryAchieved = false; G.gameOver = false; G.progressScore = 0;
                G.startTime = Date.now(); G.victoryTime = null; G.victoryShown = false;
                G.lastTreeOpenTime = Date.now();
                G.currentSlot = slot;
                addEventLog(`🆕 Новый слот ${slot} создан.`, 'good');
            } else {
                G.currentSlot = slot;
                addEventLog(`📂 Загружен слот ${slot}.`, 'good');
            }
            applyTerraforming(G.terraformingLevel);
            updateUI();
            saveGame(G.currentSlot, true);
        });
    });

    // Перезапуск
    document.getElementById('restart-btn').addEventListener('click', () => {
        if (confirm('Перезапустить игру? Весь прогресс будет потерян.')) {
            localStorage.removeItem(getSaveKey(1));
            localStorage.removeItem(getSaveKey(2));
            location.reload();
        }
    });

    // Запуск игры по кнопке "Начать"
    document.getElementById('tutorial-start').addEventListener('click', () => {
        document.getElementById('tutorial-modal').classList.remove('active');
        if (!G.gameStarted) {
            G.gameStarted = true;
            G.gameLoopInterval = setInterval(gameTick, 1000);
            addEventLog('⏳ Игра началась! Удачи, командир!','good');
        }
    });

    // Обработчик для кнопки "Купить" в панели (по двойному клику)
    document.getElementById('tree-buy-btn').addEventListener('dblclick', () => {
        if (G.selectedTreeNode) buyTreeNode(G.selectedTreeNode);
    });
    // Также двойной клик по панели
    const infoPanel = $('tree-info-panel');
    if (infoPanel) {
        infoPanel.addEventListener('dblclick', () => {
            if (G.selectedTreeNode) buyTreeNode(G.selectedTreeNode);
        });
    }

    // Инициализация перетаскивания
    initTreePan();
}

// Запуск
init();
console.log('🚀 Марсианский Форпост v10 (перетаскиваемое древо) загружен!');