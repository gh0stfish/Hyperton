import { randomName } from "./generateLore";
import { formatDateHud } from "./hypertonCalendar";

export type NewsCategory = "Top Stories" | "Politics" | "Business" | "Crime" | "Sports" | "Entertainment" | "Superheroes" | "Other";
export type HeroStatus = "Active" | "Retired" | "Missing" | "Deceased" | "Wanted" | "Exposed" | "Villain" | "Arrested" | "Registered";
export interface NewsOutlet { id: string; name: string; focus: NewsCategory[]; reliability: number; voice: string; }
export interface NewsArticle {
  id: string; headline: string; outletId: string; category: NewsCategory; day: number; hour: number;
  summary: string; body: string; relatedCompanyId?: string; relatedHeroId?: string; relatedNpc?: string;
  location?: string; eventKey: string; verified: boolean;
}
export interface HeroRecord {
  id: string; name: string; powers: string[]; secretIdentity: string | null; identityPublic: boolean;
  status: HeroStatus; reputation: number; affiliation: string; avatarSeed: string;
  history: { day: number; text: string }[];
  alignment?: "Hero" | "Villain"; recognition?: number; threatLevel?: number; historicalScore?: number; recentScore?: number;
  successfulRescues?: number; crimeRecord?: number; activity?: string;
}
export interface NewsWorldState {
  day: number; hour: number; money: number; reputation: number; powers: boolean; name: string;
  newsArticles: NewsArticle[]; heroes: HeroRecord[]; lastNewsWorldHour: number; lastNewsDay: number; newsEventCount: number;
}
export const NEWS_OUTLETS: NewsOutlet[] = [
  { id:"hyperton-daily", name:"Hyperton Daily", focus:["Top Stories","Politics","Business","Crime","Other"], reliability:94, voice:"Measured, clear and broadly sourced." },
  { id:"herowatch", name:"HeroWatch", focus:["Superheroes","Crime","Top Stories"], reliability:96, voice:"Safety-first reporting with careful attribution." },
  { id:"hero-gossip", name:"Hero Gossip", focus:["Superheroes","Entertainment","Other"], reliability:48, voice:"Breathless, playful and occasionally wildly speculative." },
  { id:"market-ledger", name:"Market Ledger", focus:["Business","Politics"], reliability:91, voice:"Corporate, financial and executive coverage." },
  { id:"daily-wire", name:"The Hyperton Wire", focus:["Crime","Politics","Top Stories"], reliability:82, voice:"Investigative, punchy and controversy-driven." },
  { id:"hyperton-sports", name:"Hyperton Sports Desk", focus:["Sports"], reliability:90, voice:"Energetic match reports and athlete profiles." },
  { id:"the-spotlight", name:"The Spotlight", focus:["Entertainment","Sports","Other"], reliability:76, voice:"Pop culture, celebrity profiles and public spectacle." },
  { id:"oddly-hyperton", name:"Oddly Hyperton", focus:["Other","Entertainment"], reliability:63, voice:"Deadpan coverage of events nobody can quite explain." }
];
export const INITIAL_HEROES: HeroRecord[] = [
  // Canon characters. They are protected: never randomly retired, arrested or killed, and pinned to a fixed Power Watch rank.
  { id:"sentinel", name:"Sentinel", powers:["Superhuman strength","Flight","Enhanced durability"], secretIdentity:"Clark Dwayne", identityPublic:false, status:"Active", reputation:98, affiliation:"Independent · Hyperton", avatarSeed:"Sentinel", history:[{day:1,text:"A familiar guardian of Hyperton, often seen intervening in major emergencies."}], alignment:"Hero", recognition:98, historicalScore:98, recentScore:0, threatLevel:5, successfulRescues:60, crimeRecord:0, activity:"Guarding Hyperton" },
  { id:"leadtool", name:"Leadtool", powers:["Regenerative healing","Master swordsman","Enhanced reflexes"], secretIdentity:null, identityPublic:false, status:"Active", reputation:66, affiliation:"Independent · Hyperton", avatarSeed:"Leadtool", history:[{day:1,text:"Loud, lead-grey and impossible to ignore. Regularly seen stepping into fights nobody invited him to."}], alignment:"Hero", recognition:66, historicalScore:66, recentScore:0, threatLevel:12, successfulRescues:9, crimeRecord:0, activity:"Making a nuisance of himself, heroically" },
  { id:"the-wraith", name:"The Wraith", powers:["Shadow manipulation","Stealth","Energy projection"], secretIdentity:null, identityPublic:false, status:"Villain", reputation:84, affiliation:"Unknown", avatarSeed:"The Wraith", history:[{day:1,text:"A dangerous recurring threat blamed for attacks across the city."}], alignment:"Villain", recognition:40, historicalScore:84, recentScore:0, threatLevel:84, successfulRescues:0, crimeRecord:12, activity:"Whereabouts unknown" },
  { id:"the-elbow", name:"The Elbow", powers:["Shockwave strikes","Master swordsman","Shadow tactics"], secretIdentity:null, identityPublic:false, status:"Villain", reputation:90, affiliation:"The Elbow Clan", avatarSeed:"The Elbow", history:[{day:1,text:"Leads the Elbow Clan, a ninja syndicate wanted over a string of hostage-takings across Hyperton."}], alignment:"Villain", recognition:35, historicalScore:90, recentScore:0, threatLevel:90, successfulRescues:0, crimeRecord:15, activity:"Directing Elbow Clan operations" }
];
const OUTLET = (id:string) => NEWS_OUTLETS.find(x=>x.id===id)!;
const choose = <T,>(items:T[], seed:number) => items[Math.abs(seed)%items.length];
const stamp = (s:NewsWorldState) => (s.day-1)*24+s.hour;
function article(s:NewsWorldState, data:Omit<NewsArticle,"id"|"day"|"hour">, offset=0):NewsArticle {
  const id = `news-${s.day}-${Math.floor(s.hour*2)}-${s.newsEventCount}-${data.eventKey}`;
  return { ...data, id, day:s.day, hour:Math.max(0,s.hour-offset) };
}
export function seedNewsArticles(day=1):NewsArticle[] {
  const seedState:NewsWorldState={day,hour:8,money:0,reputation:0,powers:false,name:"",newsArticles:[],heroes:[],lastNewsWorldHour:8,lastNewsDay:day,newsEventCount:6};
  const seeds: Array<Omit<NewsArticle,"id"|"day"|"hour">> = [
    {headline:"Sentinel breaks up late-night robbery; three suspects in custody",outletId:"herowatch",category:"Top Stories",summary:"Police say a quick intervention prevented injuries downtown.",body:"Witnesses described a flash of blue-white light before Sentinel brought the incident to an end. Police confirmed that three suspects were taken into custody and thanked residents who stayed clear of the scene.",relatedHeroId:"sentinel",location:"Downtown",eventKey:"seed-sentinel-robbery",verified:true},
    {headline:"Dwayne Enterprises keeps expansion plans close to its chest",outletId:"market-ledger",category:"Business",summary:"The technology giant is expected to make a major announcement later this quarter.",body:"Dwayne Enterprises has declined to discuss reports of a new research division. Chief executive Clark Dwayne said the company remains focused on 'building things that make tomorrow less complicated'. Analysts expect further investment in the Hyperton market.",relatedCompanyId:"dwayne-enterprises",relatedNpc:"Clark Dwayne",eventKey:"seed-dwayne-expansion",verified:true},
    {headline:"City council faces questions over delayed transit repairs",outletId:"hyperton-daily",category:"Politics",summary:"Residents want answers after another week of service disruptions.",body:"Council representatives say a review is underway. Opposition members have called for the publication of the maintenance contracts and a clear timetable for repairs.",location:"Civic Centre",eventKey:"seed-transit-politics",verified:true},
    {headline:"The Wraith spotted near Research District, police issue warning",outletId:"herowatch",category:"Superheroes",summary:"Authorities advise the public not to approach the masked figure.",body:"Several residents reported seeing The Wraith near the Research District after sunset. Police have not confirmed whether the sightings are connected to recent incidents. Sentinel's office has not commented.",relatedHeroId:"the-wraith",location:"Research District",eventKey:"seed-wraith-sighting",verified:false},
    {headline:"Hyperton Comets prepare for a difficult home fixture",outletId:"hyperton-sports",category:"Sports",summary:"The club says its squad is ready after a week of intense training.",body:"The Comets head into the weekend hoping to turn a run of narrow defeats around. Coach Mara Velez says the team has focused on discipline and finishing.",eventKey:"seed-comets",verified:true},
    {headline:"Hero Gossip: Sentinel's cape reportedly has its own stylist",outletId:"hero-gossip",category:"Entertainment",summary:"An anonymous source claims the city's most recognisable hero refuses to wear last season's fabric.",body:"A source described only as 'someone who knows a person who once saw a tailor' insists Sentinel has a strict cape-care routine. HeroWatch has not verified the claim. Sentinel has not responded, presumably because he is busy saving people.",relatedHeroId:"sentinel",eventKey:"seed-cape-rumour",verified:false},
    {headline:"Police investigate a late-night jewellery store break-in",outletId:"daily-wire",category:"Crime",summary:"Detectives are reviewing footage after an alarm brought officers downtown.",body:"Police say an unknown suspect entered a jewellery store shortly after midnight. No arrests have been announced, and investigators have not ruled out the possibility of an accomplice.",location:"Downtown",eventKey:"seed-crime-report",verified:true},
    {headline:"Man sues the weather after his umbrella turns inside out",outletId:"oddly-hyperton",category:"Other",summary:"The filing reportedly names wind, rain and general atmospheric disrespect as defendants.",body:"A resident has filed a complaint after a gust of wind destroyed his umbrella. The court has not confirmed whether the atmosphere can be served legal papers.",eventKey:"seed-umbrella-lawsuit",verified:false}
  ];
  return seeds.map((x,i)=>({...x,id:`news-seed-${i}`,day,hour:[1,2,3,4,5,6,7,7.5][i]}));
}
const WORLD_STORIES: Array<{category:NewsCategory;outlet:string;headline:string;summary:string;body:string;location?:string;verified?:boolean;relatedHeroId?:string;relatedCompanyId?:string}> = [
  {category:"Politics",outlet:"hyperton-daily",headline:"Council member denies allegations over redevelopment contract",summary:"The councillor says the paperwork will clear up the confusion.",body:"A local watchdog group has asked the city to release correspondence connected to the redevelopment deal. The councillor denies wrongdoing and says the process followed existing procurement rules.",location:"Civic Centre"},
  {category:"Business",outlet:"market-ledger",headline:"Brightpath Apps wins contract to modernise local payment systems",summary:"The small technology firm could double its workforce if the rollout succeeds.",body:"Brightpath Apps has secured a multi-year contract to update payment tools for several regional retailers. The company has not disclosed the value of the deal.",location:"Technology Hub"},
  {category:"Business",outlet:"market-ledger",headline:"Dwayne Enterprises CEO Clark Dwayne backs new science education fund",summary:"The billionaire says access to technical education should not depend on family income.",body:"Clark Dwayne announced a new philanthropic fund supporting science classrooms and community technology programmes. Dwayne Enterprises says the initiative is separate from its commercial operations.",location:"Dwayne Tower"},
  {category:"Crime",outlet:"daily-wire",headline:"Toy dinosaur bank robbery ends after suspect trips over getaway bag",summary:"Police say nobody was hurt, but the dinosaur has been retained as evidence.",body:"Officers arrested a suspect outside a downtown bank after an attempted robbery involving a plastic toy dinosaur. A police spokesperson confirmed the object was not capable of causing harm. The suspect is expected in court.",location:"Downtown"},
  {category:"Sports",outlet:"hyperton-sports",headline:"Underdogs claim dramatic final-minute victory in city league",summary:"A last-second score sends supporters into the streets.",body:"The match looked settled until a late counterattack changed everything. The winning coach called it 'the most chaotic and beautiful finish' of the season."},
  {category:"Entertainment",outlet:"the-spotlight",headline:"Award-winning actor announces surprise return to the stage",summary:"Fans gathered outside the theatre after the announcement.",body:"The performer says the live show will be smaller and more personal than previous productions. Tickets are expected to sell quickly."},
  {category:"Other",outlet:"oddly-hyperton",headline:"Local resident files complaint after superhero lands on freshly washed car",summary:"The resident says the repair bill is less concerning than the boot print.",body:"A Hyperton resident has filed a civil complaint after an unidentified hero landed on a freshly washed vehicle. The resident says the hero apologised, offered a cleaning voucher and then flew away before signing the paperwork.",location:"Maple Street"},
  {category:"Superheroes",outlet:"herowatch",headline:"Sentinel rescues commuters after elevated train power failure",summary:"All passengers were evacuated safely after the train stalled above the avenue.",body:"Emergency crews say Sentinel helped stabilise a damaged carriage while rescue teams moved passengers to safety. Transit officials are investigating the cause of the outage.",relatedHeroId:"sentinel",location:"Central Avenue",verified:true},
  {category:"Other",outlet:"hero-gossip",headline:"Hero Gossip: Two masked heroes seen sharing one umbrella",summary:"The internet has already decided this means something.",body:"A blurry photograph appears to show two costumed figures sharing an umbrella outside a noodle shop. Neither hero has been identified, and meteorologists confirm it was raining. We are asking the questions nobody else dares to ask.",verified:false},
  {category:"Crime",outlet:"daily-wire",headline:"Police reopen investigation into a string of unexplained warehouse break-ins",summary:"Investigators say new footage has provided a fresh lead.",body:"Detectives have asked nearby businesses to preserve security footage. Police have not linked the incidents to any known superpowered individual.",location:"Harbor District"},
  {category:"Business",outlet:"market-ledger",headline:"First Meridian Bank reports strongest quarter in five years",summary:"Executives credit new small-business lending products.",body:"First Meridian Bank says customer deposits and small-business lending both increased. The bank has not announced any immediate changes to its branch network."},
  {category:"Other",outlet:"oddly-hyperton",headline:"Man challenges Sentinel to a fight; internet recommends stretching first",summary:"The self-described 'hero hunter' has not yet explained his training plan.",body:"A man calling himself the Sentinel Stopper posted a video challenging the city's best-known hero. The clip has attracted millions of views and several unsolicited fitness tips.",relatedHeroId:"sentinel",verified:false}
];
const NEW_HERO_NAMES=["Skylark","Comet","Beacon","Silverline","Aegis","Rift","Echo","Bluejay","Monarch","Starling"];
const POWER_SETS=[["Electrokinesis","Enhanced reflexes"],["Super speed","Kinetic redirection"],["Light manipulation","Flight"],["Force fields","Enhanced durability"],["Energy blasts","Heightened senses"],["Metal control","Superhuman strength"],["Solar projection","Flight"],["Illusions","Stealth"],["Pyrokinesis","Heat resistance"],["Electricity absorption","Short-range teleportation"]];
export function publishNewsArticle(s:NewsWorldState,data:Omit<NewsArticle,"id"|"day"|"hour">) {
  if(s.newsArticles.some(x=>x.eventKey===data.eventKey || x.headline===data.headline))return;
  s.newsEventCount++;
  s.newsArticles=[article(s,data),...s.newsArticles].slice(0,160);
}
const addArticle = publishNewsArticle;
function worldHeroEvent(s:NewsWorldState):boolean {
  const protectedNames=new Set(["sentinel","the wraith","leadtool","jobber","the elbow"]);
  const living=s.heroes.filter(h=>(h.status==="Active"||h.status==="Villain"||h.status==="Wanted")&&!protectedNames.has(h.id.toLowerCase())&&!protectedNames.has(h.name.toLowerCase()));
  const seed=s.newsEventCount+s.day*13;
  const roll=Math.random();
  if(roll<0.16 && s.heroes.filter(h=>h.id.startsWith("world-hero-")).length<8) {
    const name=choose(NEW_HERO_NAMES,seed);
    const id=`world-hero-${s.newsEventCount+1}`;
    const powers=choose(POWER_SETS,seed+3);
    const hero:HeroRecord={id,name,powers,secretIdentity:randomName(),identityPublic:false,status:"Active",reputation:35+seed%35,affiliation:"Independent",avatarSeed:name,history:[{day:s.day,text:"A new costumed figure has begun appearing in public."}],alignment:"Hero",recognition:35+seed%35,historicalScore:35+seed%35,recentScore:8,threatLevel:10,successfulRescues:1,crimeRecord:0,activity:"Made a public debut after helping civilians"};
    s.heroes=[...s.heroes,hero];
    addArticle(s,{headline:`New masked figure ${name} draws attention after downtown rescue`,outletId:"herowatch",category:"Superheroes",summary:`Witnesses say the newcomer helped civilians before emergency crews arrived.`,body:`A previously unknown costumed individual calling themselves ${name} has appeared in Hyperton. Witnesses describe abilities including ${powers.join(" and ").toLowerCase()}. Their identity and affiliations remain unknown.`,relatedHeroId:id,location:"Downtown",eventKey:`hero-debut-${id}`,verified:false});
    return true;
  }
  if(roll>=0.16&&roll<0.24&&s.heroes.filter(h=>h.id.startsWith("world-villain-")).length<8){
    const names=["Blackout","Gravemind","Razorwing","Nullpoint","Red Static","The Undertow","Nightfall","Hex","Deadlock"];
    const powerSets=[["Shadow control","Fear projection"],["Gravity distortion","Superhuman strength"],["Blade generation","Enhanced agility"],["Power nullification","Energy absorption"],["Electricity manipulation","EMP bursts"],["Water manipulation","Pressure control"],["Darkness concealment","Enhanced senses"],["Hex energy","Illusions"],["Kinetic absorption","Shockwaves"]];
    const name=choose(names,seed+2),id=`world-villain-${s.newsEventCount+1}`,powers=choose(powerSets,seed+4);
    const villain:HeroRecord={id,name,powers,secretIdentity:randomName(),identityPublic:false,status:"Villain",reputation:42+seed%30,affiliation:"Unknown",avatarSeed:name,history:[{day:s.day,text:"Authorities have identified a new superpowered criminal threat."}],alignment:"Villain",recognition:30+seed%20,threatLevel:55+seed%35,historicalScore:42+seed%30,recentScore:12,successfulRescues:0,crimeRecord:1,activity:"Linked to a newly reported criminal incident"};
    s.heroes=[...s.heroes,villain];
    addArticle(s,{headline:`Police identify new superpowered threat known as ${name}`,outletId:"herowatch",category:"Superheroes",summary:`Investigators are seeking information about the newly identified figure.`,body:`Authorities say a costumed criminal using the name ${name} may be responsible for a recent incident. Reported abilities include ${powers.join(" and ").toLowerCase()}. Their identity remains unknown.`,relatedHeroId:id,location:"Downtown",eventKey:`villain-debut-${id}`,verified:false});
    return true;
  }
  if(!living.length)return false;
  const picked=choose(living,seed+5);
  // Copy on write: the hero record may be shared with the previous (immutable) game state.
  const hero={...picked};
  const outcomes:Array<HeroStatus>=hero.status==="Villain"?["Missing","Deceased","Exposed","Wanted","Arrested"]:["Retired","Missing","Deceased","Exposed","Villain","Wanted"];
  const weights=hero.status==="Villain"?[0.25,0.15,0.25,0.15,0.2]:[0.21,0.22,0.1,0.16,0.18,0.13];
  let r=Math.random(), outcome:HeroStatus="Missing";
  for(let i=0;i<weights.length;i++){r-=weights[i];if(r<=0){outcome=outcomes[i];break;}}
  if(protectedNames.has(hero.id.toLowerCase())||protectedNames.has(hero.name.toLowerCase())) return false;
  if(outcome==="Exposed" && !hero.secretIdentity) return false;
  s.heroes=s.heroes.map(h=>h===picked?hero:h);
  hero.status=outcome;
  if(outcome==="Exposed") hero.identityPublic=true;
  if(outcome==="Villain") hero.alignment="Villain";
  const text=outcome==="Deceased"?`${hero.name} has been confirmed deceased.`:outcome==="Retired"?`${hero.name} announced a retirement from active hero work.`:outcome==="Missing"?`${hero.name} has not been seen for several days, and their current whereabouts are unknown.`:outcome==="Exposed"?`${hero.name}'s identity has been publicly identified as ${hero.secretIdentity||"still unknown"}.`:outcome==="Wanted"?`${hero.name} is now wanted by authorities in connection with a serious investigation.`:outcome==="Arrested"?`${hero.name} has been arrested and is no longer considered an active threat.`:`${hero.name} is now believed to be operating as a villain.`;
  hero.history=[...hero.history,{day:s.day,text}];
  const headline=outcome==="Deceased"?`${hero.name} confirmed dead after incident in Hyperton`:outcome==="Retired"?`${hero.name} announces retirement from hero work`:outcome==="Missing"?`Concern grows after ${hero.name} disappears from public view`:outcome==="Exposed"?`${hero.name}'s secret identity exposed in major public leak`:outcome==="Wanted"?`${hero.name} named in major police investigation`:outcome==="Arrested"?`${hero.name} arrested following major investigation`:`${hero.name} turns against former allies, authorities say`;
  addArticle(s,{headline,outletId:outcome==="Exposed"?"daily-wire":"herowatch",category:"Superheroes",summary:text,body:`${text} The development has prompted renewed debate about public safety, accountability and the risks faced by costumed individuals. ${hero.name}'s earlier appearances remain part of the public record.`,relatedHeroId:hero.id,eventKey:`hero-status-${hero.id}-${outcome}-${s.day}`,verified:outcome!=="Missing"});
  return true;
}
export function generateDailyNews(s:NewsWorldState) {
  if(s.lastNewsDay>=s.day)return;
  s.lastNewsDay=s.day;
  const count=2+Math.floor(Math.random()*3);
  const used=new Set<string>();
  for(let i=0;i<count;i++){
    const available=WORLD_STORIES.filter(x=>!used.has(x.headline));
    const item=choose(available.length?available:WORLD_STORIES,s.newsEventCount+s.day+i*7);
    used.add(item.headline);
    const company=item.headline.includes("Dwayne Enterprises")?"dwayne-enterprises":item.headline.includes("Brightpath Apps")?"brightpath-apps":item.headline.includes("First Meridian Bank")?"first-meridian":undefined;
    addArticle(s,{headline:item.headline,outletId:item.outlet,category:item.category,summary:item.summary,body:item.body,location:item.location,relatedCompanyId:company,eventKey:`daily-${s.day}-${i}-${item.headline}`,verified:item.verified!==false});
  }
  if(Math.random()<0.025)worldHeroEvent(s);
}
export function tickNewsWorld(s:NewsWorldState) {
  const now=stamp(s);
  if(!s.newsArticles.length)s.newsArticles=seedNewsArticles(s.day);
  if(now-s.lastNewsWorldHour<8)return;
  s.lastNewsWorldHour=now;
  // One inexpensive world tick per eight elapsed game hours, never per button press.
  if(Math.random()<0.58) {
    if(Math.random()<0.012 && worldHeroEvent(s))return;
    const item=choose(WORLD_STORIES,s.newsEventCount+s.day);
    const company=item.headline.includes("Dwayne Enterprises")?"dwayne-enterprises":item.headline.includes("Brightpath Apps")?"brightpath-apps":item.headline.includes("First Meridian Bank")?"first-meridian":undefined;
    const key=`world-${s.day}-${Math.floor(s.hour/8)}-${s.newsEventCount}`;
    addArticle(s,{headline:item.headline,outletId:item.outlet,category:item.category,summary:item.summary,body:item.body,location:item.location,relatedCompanyId:company,eventKey:key,verified:item.verified!==false});
  }
}
export function publishPlayerMilestones(previous:NewsWorldState,s:NewsWorldState,actionId:string) {
  if(previous.powers===false && s.powers===true) addArticle(s,{headline:`${s.name} linked to unexplained energy incident at Research Lab`,outletId:"herowatch",category:"Superheroes",summary:"A local resident has reportedly developed unusual abilities after a laboratory incident.",body:`A witness account and a brief emergency report have drawn attention to ${s.name}. Authorities have not confirmed the full details, and it remains unclear whether the incident represents the emergence of a new superpowered individual.`,relatedNpc:s.name,location:"Research District",eventKey:`player-awakening-${s.name}`,verified:false});
  if(previous.money<1000000 && s.money>=1000000) addArticle(s,{headline:`${s.name} enters Hyperton's millionaire conversation`,outletId:"market-ledger",category:"Business",summary:"The player's growing fortune has attracted attention from local business reporters.",body:`Financial observers have begun asking how ${s.name} accumulated a fortune exceeding $1 million. No public statement has been made about future investments.`,relatedNpc:s.name,eventKey:`player-millionaire-${s.name}`,verified:true});
  if(previous.reputation<90 && s.reputation>=90) addArticle(s,{headline:`${s.name} becomes one of Hyperton's most talked-about public figures`,outletId:"the-spotlight",category:"Entertainment",summary:"Public recognition has reached a new level.",body:`After a series of highly visible moments, ${s.name} is attracting attention well beyond their immediate neighbourhood. Commentators are debating what comes next.`,relatedNpc:s.name,eventKey:`player-famous-${s.name}`,verified:true});
  if(actionId==="fight" || actionId==="attack:fight") addArticle(s,{headline:"Civilian helps Sentinel repel The Wraith during downtown attack",outletId:"herowatch",category:"Superheroes",summary:"Witnesses say a bystander played a role in keeping people safe.",body:`${s.name} was among those caught up in the incident. HeroWatch understands the civilian helped hold The Wraith off until Sentinel arrived.`,relatedHeroId:"sentinel",relatedNpc:s.name,location:"Downtown",eventKey:`player-fight-${s.day}-${Math.floor(s.hour)}`,verified:true});
}
export function heroDirectory(state:Pick<NewsWorldState,"heroes">):HeroRecord[]{return state.heroes;}
export function formatNewsDate(day:number,hour:number){const h=Math.floor(hour),m=Math.round((hour-h)*60);return `${formatDateHud(day)} · ${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`;}
