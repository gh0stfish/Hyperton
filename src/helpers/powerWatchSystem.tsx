import type { HeroRecord, NewsWorldState } from "./newsSystem";
import { publishNewsArticle } from "./newsSystem";
import { randomName } from "./generateLore";
import { DAYS_PER_WEEK, weekNumber } from "./hypertonCalendar";

export type PowerWatchAlignment = "Hero" | "Villain";
export interface PowerWatchRank {
  characterId: string;
  position: number;
  previousPosition: number | null;
  score: number;
  week: number;
}
export interface PowerWatchState {
  heroRankings: PowerWatchRank[];
  villainRankings: PowerWatchRank[];
  lastRankingDay: number;
  rankingHistory: { day:number; heroes:PowerWatchRank[]; villains:PowerWatchRank[] }[];
  activityLog: { id:string; day:number; characterId:string; text:string; kind:"recognized"|"activity"|"status" }[];
}
/** The Power Watch record id of the player's own masked persona. */
export const PLAYER_HERO_ID = "player";
export const PROTECTED_POWERWATCH_NAMES = new Set(["sentinel","the wraith","leadtool","jobber","the elbow"]);
const HERO_NAMES=["Voltage","Afterimage","Northstar","Glasswing","Pulse","Ironclad","Daybreak","Mirage","Wildfire","Starlight","Tempest","Atlas","Ember"];
const VILLAIN_NAMES=["Blackout","Gravemind","Razorwing","Nullpoint","Red Static","The Undertow","Nightfall","Hex","Deadlock","Vandal","Warden","Crowbar","Vesper"];
const HERO_POWERS=[["Electrokinesis","Enhanced reflexes"],["Super speed","Kinetic redirection"],["Light manipulation","Flight"],["Force fields","Enhanced durability"],["Energy projection","Heightened senses"],["Metal control","Superhuman strength"],["Solar projection","Flight"],["Illusions","Stealth"],["Pyrokinesis","Heat resistance"]];
const VILLAIN_POWERS=[["Shadow control","Fear projection"],["Gravity distortion","Superhuman strength"],["Blade generation","Enhanced agility"],["Power nullification","Energy absorption"],["Electricity manipulation","EMP bursts"],["Water manipulation","Pressure control"],["Darkness concealment","Enhanced senses"],["Hex energy","Illusions"],["Kinetic absorption","Shockwaves"]];
const protectedCharacter=(h:HeroRecord)=>PROTECTED_POWERWATCH_NAMES.has(h.id.toLowerCase())||PROTECTED_POWERWATCH_NAMES.has(h.name.toLowerCase());
const clamp=(n:number)=>Math.max(0,Math.min(100,Math.round(n)));
function makeCharacter(id:string,name:string,alignment:PowerWatchAlignment,index:number,day:number):HeroRecord {
  const powers=(alignment==="Hero"?HERO_POWERS:VILLAIN_POWERS)[index%9];
  const score=alignment==="Hero"?68-index*3:64-index*2.5;
  return {id,name,powers:[...powers],secretIdentity:randomName(),identityPublic:false,status:alignment==="Hero"?"Active":"Villain",reputation:clamp(score),affiliation:alignment==="Hero"?"Independent · Hyperton":"Unknown",avatarSeed:name,history:[{day,text:alignment==="Hero"?"Recognized as an emerging protector in Hyperton.":"Identified by authorities as an emerging superpowered threat."}],alignment,recognition:clamp(score),threatLevel:alignment==="Villain"?clamp(72-index*3):clamp(15+index),historicalScore:clamp(score),recentScore:0,successfulRescues:alignment==="Hero"?index+1:0,crimeRecord:alignment==="Villain"?index+1:0,activity:alignment==="Hero"?"Responding to incidents across Hyperton":"Under observation by city authorities"};
}
export function ensurePowerWatchRoster(heroes:HeroRecord[],day=1):HeroRecord[] {
  const next:HeroRecord[]=heroes.map(h=>protectedCharacter(h)?{...h,history:[...(h.history||[])]}:{...h,history:[...(h.history||[])],alignment:h.alignment||(h.status==="Villain"?"Villain":"Hero"),recognition:h.recognition??h.reputation,historicalScore:h.historicalScore??h.reputation,recentScore:h.recentScore??0,threatLevel:h.threatLevel??(h.status==="Villain"?h.reputation:10),successfulRescues:h.successfulRescues??0,crimeRecord:h.crimeRecord??0,activity:h.activity||"No recent public activity"});
  const protectedOrKnown=new Set(next.map(h=>h.id));
  for(let i=0;i<HERO_NAMES.length;i++){const id="pw-hero-"+(i+1);if(!protectedOrKnown.has(id)&&!next.some(h=>h.name.toLowerCase()===HERO_NAMES[i].toLowerCase()))next.push(makeCharacter(id,HERO_NAMES[i],"Hero",i,day));}
  for(let i=0;i<VILLAIN_NAMES.length;i++){const id="pw-villain-"+(i+1);if(!protectedOrKnown.has(id)&&!next.some(h=>h.name.toLowerCase()===VILLAIN_NAMES[i].toLowerCase()))next.push(makeCharacter(id,VILLAIN_NAMES[i],"Villain",i,day));}
  return next;
}
export function emptyPowerWatchState(day=1):PowerWatchState{return {heroRankings:[],villainRankings:[],lastRankingDay:day,rankingHistory:[],activityLog:[]};}
export function initialPowerWatchState(heroes:HeroRecord[],day=1):PowerWatchState {
  const state=emptyPowerWatchState(day);const week=weekNumber(day);
  state.heroRankings=rank(heroes,"Hero",[],week);state.villainRankings=rank(heroes,"Villain",[],week);return state;
}
function heroScore(h:HeroRecord):number {
  const recognition=h.recognition??h.reputation;
  return clamp((h.historicalScore??recognition)*0.62+recognition*0.2+(h.recentScore??0)*0.18+(h.successfulRescues??0)*1.4);
}
function villainScore(h:HeroRecord):number {
  const fear=h.threatLevel??h.reputation;
  return clamp((h.historicalScore??fear)*0.5+fear*0.25+(h.recentScore??0)*0.25+(h.crimeRecord??0)*1.5);
}
function rank(heroes:HeroRecord[],alignment:PowerWatchAlignment,previous:PowerWatchRank[],week:number):PowerWatchRank[] {
  const eligible=heroes.filter(h=>h.status!=="Deceased"&&h.status!=="Missing"&&h.status!=="Retired"&&h.status!=="Arrested"&&(alignment==="Hero"?(h.status==="Active"||h.status==="Exposed")&&h.alignment!=="Villain":(h.status==="Villain"||h.status==="Wanted")&&(h.alignment!=="Hero"||h.status==="Wanted")));
  const scoreFn=alignment==="Hero"?heroScore:villainScore;
  const old=new Map(previous.map(x=>[x.characterId,x.position]));
  return eligible.map(h=>({characterId:h.id,score:scoreFn(h),position:0,previousPosition:old.get(h.id)??null,week})).sort((a,b)=>b.score-a.score).slice(0,10).map((x,i)=>({...x,position:i+1}));
}
export function calculateWeeklyPowerWatch(s:NewsWorldState & PowerWatchState):void {
  if(s.day-s.lastRankingDay<DAYS_PER_WEEK)return;
  const previousHeroes=s.heroRankings||[], previousVillains=s.villainRankings||[];
  // Copy on write: hero records may be shared with the previous (immutable) game state.
  s.heroes=s.heroes.map(h=>({...h}));
  for(const h of s.heroes){
    if(protectedCharacter(h))continue;
    const isVillain=h.alignment==="Villain"||h.status==="Villain"||h.status==="Wanted";
    const activity=Math.max(0,h.recentScore??0);
    h.historicalScore=clamp((h.historicalScore??h.reputation)*0.94+activity*0.06);
    h.recentScore=clamp(activity*0.55);
    h.recognition=clamp((h.recognition??h.reputation)*0.96+(isVillain?0:activity*0.04));
    if(isVillain)h.threatLevel=clamp((h.threatLevel??h.reputation)*0.96+activity*0.04);
  }
  const week=weekNumber(s.day);
  // The player's persona earns its record on patrol: the random weekly activity is for NPCs only.
  const activeHeroes=s.heroes.filter(h=>h.alignment!=="Villain"&&h.status==="Active"&&!protectedCharacter(h)&&h.id!==PLAYER_HERO_ID);
  const activeVillains=s.heroes.filter(h=>h.alignment==="Villain"&&h.status==="Villain"&&!protectedCharacter(h)&&h.id!==PLAYER_HERO_ID);
  if(activeHeroes.length&&Math.random()<0.65){const h=activeHeroes[Math.floor(Math.random()*activeHeroes.length)];recordPowerWatchActivity(s,h.id,"rescue",5+Math.floor(Math.random()*8));}
  if(activeVillains.length&&Math.random()<0.55){const h=activeVillains[Math.floor(Math.random()*activeVillains.length)];recordPowerWatchActivity(s,h.id,"villainy",5+Math.floor(Math.random()*9));}
  if(activeHeroes.length&&activeVillains.length&&Math.random()<0.28){const hero=activeHeroes[Math.floor(Math.random()*activeHeroes.length)];const villain=activeVillains[Math.floor(Math.random()*activeVillains.length)];if(Math.random()<0.55){recordPowerWatchActivity(s,hero.id,"defeat",12);villain.threatLevel=clamp((villain.threatLevel??villain.reputation)-4);}else{recordPowerWatchActivity(s,villain.id,"escape",10);hero.recognition=clamp((hero.recognition??hero.reputation)-3);}}
  const heroes=rank(s.heroes,"Hero",previousHeroes,week);
  const villains=rank(s.heroes,"Villain",previousVillains,week);
  const notable=(next:PowerWatchRank[],old:PowerWatchRank[],label:string)=>{
    const oldTop=old[0],newTop=next[0];
    if(newTop&&newTop.characterId!==oldTop?.characterId){
      const h=s.heroes.find(x=>x.id===newTop.characterId)!;
      publishNewsArticle(s,{headline:h.name+" takes the number one "+label+" ranking",outletId:"herowatch",category:"Superheroes",summary:h.name+" has reached the top of the latest Power Watch rankings.",body:"Power Watch's weekly assessment places "+h.name+" at number one, reflecting public recognition, recent activity and their longer record.",relatedHeroId:h.id,eventKey:"powerwatch-top-"+label+"-"+week,verified:true});
    }
    for(const entry of next){
      const oldPosition=old.find(x=>x.characterId===entry.characterId)?.position;
      if(oldPosition&&oldPosition-entry.position>=4){
        const h=s.heroes.find(x=>x.id===entry.characterId)!;
        publishNewsArticle(s,{headline:h.name+" makes a major move in Power Watch rankings",outletId:"hero-gossip",category:"Superheroes",summary:h.name+" has climbed several places in the weekly rankings.",body:"The latest Power Watch assessment shows a significant rise for "+h.name+". Analysts point to recent public activity and growing recognition.",relatedHeroId:h.id,eventKey:"powerwatch-rise-"+h.id+"-"+week,verified:true});
      }
    }
  };
  notable(heroes,previousHeroes,"hero");
  notable(villains,previousVillains,"villain");
  s.rankingHistory=[...(s.rankingHistory||[]),{day:s.day,heroes:previousHeroes.map(x=>({...x})),villains:previousVillains.map(x=>({...x}))}].slice(-26);
  s.heroRankings=heroes;s.villainRankings=villains;s.lastRankingDay=s.day;
}
export function recordPowerWatchActivity(s:NewsWorldState & PowerWatchState,id:string,kind:"rescue"|"villainy"|"defeat"|"escape"|"publicity",amount=8):void {
  const idx=s.heroes.findIndex(x=>x.id===id);if(idx<0||protectedCharacter(s.heroes[idx]))return;
  // Copy on write: the hero record may be shared with the previous (immutable) game state.
  const h={...s.heroes[idx]};s.heroes=s.heroes.map((x,i)=>i===idx?h:x);
  const gain=Math.max(1,Math.min(30,amount));
  h.recentScore=clamp((h.recentScore||0)+gain);
  h.activity=kind==="rescue"?"Completed a public rescue":kind==="villainy"?"Linked to a criminal incident":kind==="defeat"?"Defeated a notable opponent":kind==="escape"?"Escaped a major confrontation":"Received significant public attention";
  if(kind==="rescue"){h.successfulRescues=(h.successfulRescues||0)+1;h.recognition=clamp((h.recognition??h.reputation)+gain*0.5);}
  if(kind==="villainy"){h.crimeRecord=(h.crimeRecord||0)+1;h.threatLevel=clamp((h.threatLevel??h.reputation)+gain*0.5);}
  h.history=[...(h.history||[]),{day:s.day,text:h.activity}].slice(-60);
  s.activityLog=[...(s.activityLog||[]),{id:`pw-event-${s.day}-${s.activityLog.length+1}`,day:s.day,characterId:id,text:h.activity,kind:"activity" as const}].slice(-100);
}
/** Where a character would land if the rankings were recalculated right now (1-based), or null if outside the top 10. */
export function projectedPosition(heroes:HeroRecord[],id:string):number|null {
  const h=heroes.find(x=>x.id===id);if(!h)return null;
  const side:PowerWatchAlignment=h.alignment==="Villain"?"Villain":"Hero";
  const list=rank(heroes,side,[],0);
  const hit=list.find(x=>x.characterId===id);
  return hit?hit.position:null;
}
