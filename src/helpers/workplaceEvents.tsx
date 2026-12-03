export type WorkplaceEventKind = "boss" | "coworker" | "customer";
export type WorkplaceEventSeverity = "everyday" | "awkward" | "serious" | "critical";
export interface WorkplaceChoice {
  label: string;
  result: string;
  workScore?: number;
  warnings?: number;
  relationship?: number;
  money?: number;
  reputation?: number;
  fireChance?: number;
}
export interface WorkplaceEvent {
  id: string;
  jobs: string[];
  kind: WorkplaceEventKind;
  severity: WorkplaceEventSeverity;
  title: string;
  description: string;
  choices: WorkplaceChoice[];
}
const e = (id:string,jobs:string[],kind:WorkplaceEventKind,severity:WorkplaceEventSeverity,title:string,description:string,choices:WorkplaceChoice[]):WorkplaceEvent=>({id,jobs,kind,severity,title,description,choices});
const all = ["*"];
export const WORKPLACE_EVENTS: WorkplaceEvent[] = [
 e("pen-loan",all,"coworker","everyday","A forgotten pen","Your coworker Mike forgot his pen and asks to borrow yours.",[
  {label:"Lend him your pen",result:"Mike thanks you and returns it before the shift ends.",relationship:3},
  {label:"Tell him to ask the manager",result:"Mike thinks you're being difficult.",relationship:-2},
  {label:"Give him a spare",result:"Mike appreciates the thoughtful gesture.",relationship:5,reputation:1}
 ]),
 e("coffee-run",all,"coworker","everyday","The coffee run","A coworker is getting coffee and asks if you want anything. They forgot their wallet.",[
  {label:"Buy them a coffee",result:"A small kind gesture makes the shift nicer.",money:-4,relationship:4},
  {label:"Politely pass",result:"No hard feelings. You get back to work.",workScore:1},
  {label:"Tell them to stop asking",result:"That came out harsher than you intended.",relationship:-4}
 ]),
 e("cover-break",all,"coworker","awkward","Cover my break?","A colleague asks you to cover their station for ten minutes while they take a break.",[
  {label:"Cover for them",result:"You help them out and keep things running.",workScore:2,relationship:4},
  {label:"Ask the supervisor first",result:"The supervisor appreciates you following procedure.",workScore:3,relationship:1},
  {label:"Walk away",result:"The station is left unattended and your colleague is annoyed.",workScore:-3,relationship:-5}
 ]),
 e("rumour",all,"coworker","awkward","Office gossip","Two coworkers are gossiping about another employee and invite you to join in.",[
  {label:"Change the subject",result:"You avoid getting dragged into workplace drama.",workScore:2,relationship:1},
  {label:"Join the gossip",result:"The conversation spreads. Someone eventually hears about it.",relationship:-4,reputation:-1},
  {label:"Tell them to stop",result:"You shut the conversation down, though they find you preachy.",workScore:1,relationship:-1}
 ]),
 e("missing-file",all,"boss","serious","The missing document","Your boss is furious. An important document has gone missing and asks what you know.",[
  {label:"Help search and explain what you know",result:"You stay calm and help trace the document.",workScore:5,relationship:3},
  {label:"Blame a coworker without proof",result:"Your accusation causes tension and damages trust.",workScore:-8,warnings:1,relationship:-6,fireChance:0.03},
  {label:"Admit you moved it by mistake",result:"Your honesty helps recover the document. Your boss is unhappy but respects the truth.",workScore:1,warnings:1,relationship:2}
 ]),
 e("late-arrival",all,"boss","awkward","A late start","Your supervisor notices you arrived late after a rough morning and asks for an explanation.",[
  {label:"Apologise and offer to make up the time",result:"Your supervisor accepts the explanation.",workScore:2,relationship:2},
  {label:"Make up an obvious excuse",result:"Your story does not sound convincing.",workScore:-4,warnings:1,relationship:-3},
  {label:"Argue that it doesn't matter",result:"Your supervisor records the attitude problem.",workScore:-6,warnings:1,fireChance:0.02}
 ]),
 e("customer-patience",["retail","barista","kitchen","bartender","teller"],"customer","everyday","An impatient customer","A customer is getting impatient because the queue is moving slowly.",[
  {label:"Apologise and help them",result:"The customer calms down and thanks you.",workScore:3,reputation:1},
  {label:"Explain the delay politely",result:"They still look annoyed, but understand.",workScore:2},
  {label:"Tell them to wait",result:"The customer complains to your manager.",workScore:-4,relationship:-2}
 ]),
 e("wrong-change",["retail","barista","teller"],"customer","serious","The wrong change","A customer says you gave them the wrong change. The till is busy and people are watching.",[
  {label:"Recount the till and receipt",result:"You find a small counting mistake and correct it.",workScore:4,money:-2},
  {label:"Call a supervisor",result:"The supervisor checks the transaction and sorts it out.",workScore:3,relationship:2},
  {label:"Dismiss the complaint",result:"The customer files a complaint.",workScore:-7,warnings:1,fireChance:0.04}
 ]),
 e("allergy",["barista","kitchen","bartender"],"customer","critical","A food allergy warning","A customer tells you their meal may contain an ingredient they're severely allergic to.",[
  {label:"Stop service and alert the kitchen manager",result:"The team checks the ingredients and prepares a safe alternative.",workScore:6,reputation:2},
  {label:"Guess the ingredients",result:"You give an unsafe answer. Management treats this as a serious breach.",workScore:-15,warnings:2,fireChance:0.18},
  {label:"Tell them to speak to someone else",result:"You escalate the concern, but too slowly.",workScore:-2,warnings:1}
 ]),
 e("spill",["retail","barista","kitchen","bartender"],"customer","awkward","A spill on the floor","A customer spills a drink near a busy walkway. People are stepping around it.",[
  {label:"Clean it and put out a warning sign",result:"You prevent an accident and keep the area safe.",workScore:4,reputation:1},
  {label:"Ask a coworker to handle it",result:"The spill is cleaned, though your teammate is a little annoyed.",relationship:-1,workScore:1},
  {label:"Ignore it",result:"Someone slips. Your manager gives you a formal warning.",workScore:-10,warnings:1,fireChance:0.06}
 ]),
 e("double-book",["aide","lab","developer","journalist","teller"],"boss","serious","A scheduling mistake","Your manager discovers two important appointments were booked for the same time.",[
  {label:"Own the mistake and find a solution",result:"You rearrange the schedule and keep everyone informed.",workScore:5,relationship:3},
  {label:"Quietly change the records",result:"The edit is noticed and trust takes a hit.",workScore:-9,warnings:1,fireChance:0.08},
  {label:"Ask a senior colleague for help",result:"The issue is fixed with guidance.",workScore:3,relationship:2}
 ]),
 e("confidential",["teller","journalist","developer","lab","aide"],"boss","critical","Confidential information","Someone outside the team asks you to share information that is clearly marked confidential.",[
  {label:"Refuse and report the request",result:"You protect sensitive information. Your manager is impressed.",workScore:7,reputation:2},
  {label:"Share a harmless-looking detail",result:"Even a small disclosure breaches policy.",workScore:-12,warnings:2,fireChance:0.2},
  {label:"Check with your supervisor",result:"You follow the correct process before responding.",workScore:5,relationship:2}
 ]),
 e("printer",["journalist","developer","teller","aide"],"coworker","everyday","The office printer","Your coworker Mike has sent a 90-page document to the printer by mistake. The queue is stuck.",[
  {label:"Help clear the print queue",result:"You get the printer working again.",relationship:3,workScore:2},
  {label:"Show Mike how to cancel it",result:"Mike learns something useful.",relationship:4},
  {label:"Leave it for IT",result:"The printer stays jammed for a while.",workScore:-1}
 ]),
 e("bug-report",["developer"],"boss","serious","A production bug","Your team lead says a bug has reached production. They ask whether you tested the change.",[
  {label:"Explain exactly what you tested",result:"Your clear account helps the team isolate the issue.",workScore:5,relationship:2},
  {label:"Hide that you skipped a test",result:"The missing test is discovered in the logs.",workScore:-12,warnings:2,fireChance:0.12},
  {label:"Help roll back the change",result:"You focus on fixing the impact before assigning blame.",workScore:4}
 ]),
 e("scope-creep",["developer","construction","journalist"],"customer","awkward","One more little change","A client asks for extra work that was not part of the agreed project.",[
  {label:"Clarify the scope and ask your manager",result:"The request is handled professionally.",workScore:4,reputation:1},
  {label:"Promise everything immediately",result:"You overpromise and create a problem for the team.",workScore:-4},
  {label:"Refuse rudely",result:"The client complains about your attitude.",workScore:-5,reputation:-1}
 ]),
 e("equipment-check",["construction","mechanic","lab"],"boss","critical","Safety check","A supervisor notices a required safety check has not been completed before work begins.",[
  {label:"Stop and complete the safety check",result:"Work pauses briefly, but everyone stays safe.",workScore:6,reputation:2},
  {label:"Carry on to save time",result:"You ignored a serious safety rule. Management issues a final warning.",workScore:-18,warnings:2,fireChance:0.25},
  {label:"Ask a trained colleague to verify it",result:"The check is completed correctly with help.",workScore:4,relationship:2}
 ]),
 e("damaged-tool",["construction","mechanic"],"coworker","serious","Damaged equipment","A coworker says a tool was already damaged, but you were the last person recorded using it.",[
  {label:"Report the damage honestly",result:"The tool is taken out of service and checked.",workScore:4,relationship:2},
  {label:"Hide it and put it back",result:"Someone finds the damage later. Your credibility suffers.",workScore:-10,warnings:1,fireChance:0.08},
  {label:"Ask for an inspection",result:"A supervisor confirms what happened.",workScore:3}
 ]),
 e("patient-wait",["aide"],"customer","serious","A worried patient","A patient is upset about a long wait and asks you when they will be seen.",[
  {label:"Listen and check with clinical staff",result:"The patient feels heard and receives an accurate update.",workScore:5,reputation:1},
  {label:"Guess a waiting time",result:"The estimate is wrong and causes a complaint.",workScore:-5,warnings:1},
  {label:"Dismiss their concern",result:"The patient complains about how they were treated.",workScore:-8,warnings:1}
 ]),
 e("misfiled-sample",["lab"],"boss","critical","A mislabeled sample","A lab supervisor spots a sample with a label that may not match its paperwork.",[
  {label:"Quarantine it and report the mismatch",result:"The sample is isolated before any result is recorded.",workScore:7,reputation:2},
  {label:"Change the label based on a guess",result:"You compromise the sample record. The supervisor escalates the incident.",workScore:-18,warnings:2,fireChance:0.22},
  {label:"Ask a senior technician to verify it",result:"The mismatch is investigated properly.",workScore:5,relationship:2}
 ]),
 e("delivery-address",["delivery","taxi"],"customer","awkward","The wrong address","A customer says the delivery or pickup address in the system is incorrect.",[
  {label:"Confirm the address before moving",result:"You avoid a wasted trip and update the details.",workScore:4,reputation:1},
  {label:"Go to the listed address anyway",result:"The trip is wasted and the customer complains.",workScore:-3},
  {label:"Call dispatch for clarification",result:"Dispatch corrects the route.",workScore:3,relationship:1}
 ]),
 e("traffic-pressure",["delivery","taxi"],"boss","serious","A tight deadline","Dispatch says you're behind schedule and hints that you should speed to catch up.",[
  {label:"Drive safely and update dispatch",result:"You arrive later, but safely and professionally.",workScore:4,reputation:1},
  {label:"Take dangerous shortcuts",result:"A complaint about reckless driving reaches your supervisor.",workScore:-12,warnings:2,fireChance:0.12},
  {label:"Ask dispatch to adjust the ETA",result:"The customer is informed of the delay.",workScore:3}
 ]),
 e("vehicle-noise",["delivery","taxi"],"coworker","serious","A strange engine noise","A colleague hears a worrying noise from the vehicle you're about to use.",[
  {label:"Report it for inspection",result:"The vehicle is checked before it goes back on the road.",workScore:5},
  {label:"Ignore it and leave",result:"The vehicle breaks down and management records the decision.",workScore:-10,warnings:1,fireChance:0.08},
  {label:"Ask the mechanic to listen",result:"A mechanic confirms whether it is safe.",workScore:4,relationship:1}
 ]),
 e("cash-short",["retail","barista","bartender","teller"],"boss","serious","The cash drawer is short","At closing, the cash drawer is short. Your supervisor asks you to help reconcile it.",[
  {label:"Recount with another staff member",result:"You find a transaction entered incorrectly.",workScore:5,relationship:2},
  {label:"Offer to pay the difference yourself",result:"Your manager appreciates the gesture but still needs an audit.",workScore:1,money:-8},
  {label:"Leave without saying anything",result:"The unexplained shortage is recorded against the shift.",workScore:-8,warnings:1}
 ]),
 e("customer-insult",["retail","barista","kitchen","bartender","teller"],"customer","serious","A rude customer","A customer insults you loudly in front of the queue.",[
  {label:"Stay calm and call a supervisor if needed",result:"You keep the situation professional.",workScore:4,reputation:1},
  {label:"Insult them back",result:"The customer complains and your manager intervenes.",workScore:-7,warnings:1},
  {label:"Walk away without telling anyone",result:"The counter is left unattended.",workScore:-5}
 ]),
 e("credit-for-work",all,"coworker","awkward","Someone takes the credit","A coworker presents a task you completed as if they did all the work.",[
  {label:"Speak to them privately",result:"They admit they should have mentioned your contribution.",relationship:2,workScore:2},
  {label:"Raise it calmly with your boss",result:"Your manager clarifies who did what.",workScore:3,relationship:-1},
  {label:"Call them out in front of everyone",result:"The argument becomes the story of the day.",relationship:-5,workScore:-2}
 ]),
 e("boss-praise",all,"boss","everyday","A rare compliment","Your boss says you've been doing a good job lately and asks how you're finding the role.",[
  {label:"Thank them and mention what you've learned",result:"Your boss appreciates the positive attitude.",workScore:3,relationship:4},
  {label:"Ask for feedback to improve",result:"You get useful advice and make a good impression.",workScore:4,relationship:3},
  {label:"Say the job is beneath you",result:"Your boss is surprised by your attitude.",workScore:-4,relationship:-5}
 ]),
 e("new-starter",all,"coworker","everyday","A new starter","A new employee looks lost and asks where to find the staff room and basic supplies.",[
  {label:"Show them around",result:"They feel welcome and remember your kindness.",relationship:5,reputation:1},
  {label:"Point them to the handbook",result:"They find the information themselves.",relationship:1},
  {label:"Tell them to figure it out",result:"They feel unwelcome.",relationship:-4}
 ]),
 e("urgent-task",all,"boss","serious","An urgent request","Your boss gives you an urgent task while you're already handling another responsibility.",[
  {label:"Clarify priorities before switching",result:"Your boss appreciates that you avoid dropping something important.",workScore:4,relationship:2},
  {label:"Say yes to everything",result:"You miss one of the deadlines.",workScore:-4},
  {label:"Refuse without explanation",result:"Your boss sees you as uncooperative.",workScore:-5,relationship:-4}
 ]),
 e("customer-thanks",["retail","barista","kitchen","bartender","teller","aide","taxi","delivery"],"customer","everyday","A grateful customer","A customer takes a moment to thank you for helping them earlier.",[
  {label:"Thank them warmly",result:"The interaction brightens your shift.",reputation:2},
  {label:"Keep it brief and professional",result:"A pleasant moment, then back to work.",workScore:1,reputation:1}
 ]),
 e("private-phone",all,"boss","awkward","Personal phone use","Your manager notices you checking your phone during a busy moment.",[
  {label:"Put it away and apologise",result:"Your manager accepts the apology.",workScore:1,relationship:1},
  {label:"Explain it was urgent",result:"Your manager asks you to step aside if it happens again.",workScore:-1},
  {label:"Keep scrolling",result:"Your manager records a warning for ignoring duties.",workScore:-6,warnings:1}
 ]),
 e("team-shortstaffed",all,"coworker","serious","Short-staffed shift","A coworker calls in sick and the team is struggling to cover the workload.",[
  {label:"Help with the busiest tasks",result:"The team gets through the rush together.",workScore:4,relationship:4},
  {label:"Ask the manager to reprioritise",result:"The manager adjusts expectations.",workScore:3,relationship:1},
  {label:"Refuse to help anyone",result:"Your teammates feel abandoned.",workScore:-4,relationship:-5}
 ]),
 e("data-entry",["teller","journalist","developer","aide","lab"],"coworker","serious","A suspicious record","A colleague asks you to change a record so a mistake won't show up in the audit.",[
  {label:"Refuse and follow the proper process",result:"You protect the record and your professional standing.",workScore:6,reputation:2},
  {label:"Make the change",result:"The audit trail exposes the alteration.",workScore:-14,warnings:2,fireChance:0.18},
  {label:"Ask your manager for guidance",result:"Your manager takes over the issue.",workScore:4,relationship:1}
 ]),
 e("lost-property",["retail","barista","kitchen","taxi","delivery"],"customer","awkward","Lost property","You find a wallet or phone left behind by a customer.",[
  {label:"Hand it to the lost-property desk",result:"The item is logged and kept safe.",workScore:4,reputation:2},
  {label:"Contact the customer through official channels",result:"The item is returned and the process is documented.",workScore:4,reputation:2},
  {label:"Keep it",result:"A camera catches the decision. Your job is now at serious risk.",workScore:-20,warnings:2,fireChance:0.55}
 ]),
 e("quality-check",["construction","mechanic","lab","developer"],"boss","serious","A quality-control concern","Your supervisor spots a possible defect in work that is nearly ready to be signed off.",[
  {label:"Pause and investigate",result:"You catch the issue before it reaches the client.",workScore:6,reputation:2},
  {label:"Sign it off anyway",result:"The defect is discovered later and a formal warning follows.",workScore:-12,warnings:2,fireChance:0.15},
  {label:"Ask for a second review",result:"A second pair of eyes confirms the correct next step.",workScore:4}
 ]),
 e("team-credit",all,"coworker","everyday","A teammate needs a hand","A coworker is struggling with a task you already know how to do.",[
  {label:"Show them how",result:"They learn the process and the team gets stronger.",relationship:4,workScore:2},
  {label:"Do it for them",result:"The task gets done, but they don't learn much.",relationship:2},
  {label:"Say you're too busy",result:"They understand, though they look disappointed.",relationship:-1}
 ])
];
export function workplaceEventsForJob(jobId:string): WorkplaceEvent[] {
  return WORKPLACE_EVENTS.filter(event=>event.jobs.includes("*")||event.jobs.includes(jobId));
}
export function createWorkplaceEvent(jobId:string, seed:number): WorkplaceEvent | null {
  const pool=workplaceEventsForJob(jobId);
  if(!pool.length)return null;
  const index=Math.abs(seed)%pool.length;
  return pool[index];
}
