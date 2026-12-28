import { normalizeJudoName } from '../judoNames'
// GENERATED from QUINN-CONTENT-v2.md (sha256 211ac8ae...). Replaces v1.
// Tags for all 132 live +BJJ techniques plus 7 NEW escapes (Quinn NEW-E1..NEW-E7 mapped to WE1..WE7).
// WD1-WD8 (live, not in Quinn's table) are tagged type escape only; WS9 (live) from its name.
// Leg-lock rows SHOW with LEG_LOCK_NOTE (Grant, 4:27 PM ET). Seed techniques.notes is NEVER read or shown.

export const POSITIONS = ["standing","closed guard","open guard","half guard","side control","north-south","knee on belly","mount","back","turtle","leg entanglement"] as const
export const TYPES = ["takedown","pass","sweep","submission","transition","escape","guard","control"] as const
export const BELTS = ['white', 'blue', 'purple', 'brown', 'black', 'all'] as const

export interface TechniqueTagSet { position: string | null; role: string | null; type: string; gi: string; belts: string[]; rulesVary: boolean }

export const TAGS_BY_CODE: Record<string, TechniqueTagSet> = {
  "BT10": {"position":"standing","role":"neutral","type":"takedown","gi":"gi","belts":["blue"],"rulesVary":false},
  "BT11": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["blue"],"rulesVary":false},
  "BT12": {"position":"standing","role":"neutral","type":"transition","gi":"both","belts":["blue"],"rulesVary":false},
  "BT4": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["blue"],"rulesVary":false},
  "BT5": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["blue"],"rulesVary":false},
  "BT6": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["blue"],"rulesVary":false},
  "BT7": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["blue"],"rulesVary":false},
  "BT8": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["blue"],"rulesVary":false},
  "BT9": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["blue"],"rulesVary":false},
  "WT1": {"position":"standing","role":"neutral","type":"takedown","gi":"gi","belts":["white"],"rulesVary":false},
  "WT2": {"position":"standing","role":"neutral","type":"takedown","gi":"gi","belts":["white"],"rulesVary":false},
  "WT3": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["white"],"rulesVary":false},
  "WT4": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["white"],"rulesVary":false},
  "WT5": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["white"],"rulesVary":false},
  "BP1": {"position":"closed guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP10": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP11": {"position":"open guard","role":"top","type":"pass","gi":"gi","belts":["blue"],"rulesVary":false},
  "BP12": {"position":"open guard","role":"top","type":"pass","gi":"gi","belts":["blue"],"rulesVary":false},
  "BP13": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP14": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP15": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP16": {"position":"leg entanglement","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":true},
  "BP17": {"position":"half guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP18": {"position":"half guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP19": {"position":"half guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP2": {"position":"closed guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP20": {"position":"half guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP3": {"position":"closed guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP4": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP5": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP6": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP7": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "BP9": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "WP1": {"position":"closed guard","role":"top","type":"pass","gi":"both","belts":["white"],"rulesVary":false},
  "WP3": {"position":"half guard","role":"top","type":"pass","gi":"both","belts":["white"],"rulesVary":false},
  "BG1": {"position":"open guard","role":"bottom","type":"guard","gi":"both","belts":["blue"],"rulesVary":false},
  "BG3": {"position":"open guard","role":"bottom","type":"guard","gi":"both","belts":["blue"],"rulesVary":false},
  "BG4": {"position":"leg entanglement","role":"bottom","type":"guard","gi":"both","belts":["blue"],"rulesVary":true},
  "BG5": {"position":"open guard","role":"bottom","type":"guard","gi":"gi","belts":["blue"],"rulesVary":false},
  "WG5": {"position":"open guard","role":"bottom","type":"guard","gi":"both","belts":["white"],"rulesVary":false},
  "BS10": {"position":"open guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS12": {"position":"open guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS13": {"position":"half guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS14": {"position":"half guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS16": {"position":"half guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS2": {"position":"open guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS8": {"position":"open guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS9": {"position":"open guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "WS4": {"position":"open guard","role":"bottom","type":"sweep","gi":"both","belts":["white"],"rulesVary":false},
  "BC1": {"position":"leg entanglement","role":"bottom","type":"guard","gi":"both","belts":["blue"],"rulesVary":true},
  "BX18": {"position":"turtle","role":"top","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX19": {"position":"leg entanglement","role":"bottom","type":"submission","gi":"both","belts":["all"],"rulesVary":true},
  "BX20": {"position":"leg entanglement","role":"bottom","type":"submission","gi":"both","belts":["brown","black"],"rulesVary":true},
  "BX21": {"position":"leg entanglement","role":"bottom","type":"submission","gi":"both","belts":["brown","black"],"rulesVary":true},
  "WP4": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["white"],"rulesVary":false},
  "WP6": {"position":"half guard","role":"top","type":"pass","gi":"both","belts":["white"],"rulesVary":false},
  "WP7": {"position":"half guard","role":"top","type":"pass","gi":"both","belts":["white"],"rulesVary":false},
  "WG6": {"position":"open guard","role":"bottom","type":"guard","gi":"both","belts":["white"],"rulesVary":false},
  "BS1": {"position":"closed guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS3": {"position":"closed guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "WS7": {"position":"open guard","role":"bottom","type":"sweep","gi":"both","belts":["white"],"rulesVary":false},
  "WS8": {"position":"half guard","role":"bottom","type":"sweep","gi":"both","belts":["white"],"rulesVary":false},
  "BX5": {"position":"closed guard","role":"bottom","type":"submission","gi":"both","belts":["blue"],"rulesVary":false},
  "WX10": {"position":"half guard","role":"bottom","type":"submission","gi":"both","belts":["white"],"rulesVary":false},
  "WG1": {"position":"standing","role":"neutral","type":"transition","gi":"both","belts":["white"],"rulesVary":false},
  "BS11": {"position":"open guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS18": {"position":"half guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BS19": {"position":"open guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "WS2": {"position":"closed guard","role":"bottom","type":"sweep","gi":"both","belts":["white"],"rulesVary":false},
  "WS5": {"position":"open guard","role":"bottom","type":"sweep","gi":"gi","belts":["white"],"rulesVary":false},
  "WS6": {"position":"open guard","role":"bottom","type":"sweep","gi":"gi","belts":["white"],"rulesVary":false},
  "WC2": {"position":"north-south","role":"top","type":"control","gi":"both","belts":["white"],"rulesVary":false},
  "WC6": {"position":"back","role":"top","type":"control","gi":"both","belts":["white"],"rulesVary":false},
  "WX3": {"position":"closed guard","role":"bottom","type":"submission","gi":"both","belts":["white"],"rulesVary":false},
  "WX4": {"position":"closed guard","role":"bottom","type":"submission","gi":"both","belts":["white"],"rulesVary":false},
  "WX7": {"position":"back","role":"top","type":"submission","gi":"both","belts":["white"],"rulesVary":false},
  "BT3": {"position":"standing","role":"neutral","type":"takedown","gi":"gi","belts":["blue"],"rulesVary":false},
  "BG2": {"position":"half guard","role":"bottom","type":"guard","gi":"both","belts":["blue"],"rulesVary":false},
  "BS17": {"position":"half guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "WC5": {"position":"side control","role":"top","type":"control","gi":"both","belts":["white"],"rulesVary":false},
  "BT1": {"position":"standing","role":"neutral","type":"takedown","gi":"both","belts":["blue"],"rulesVary":false},
  "BT2": {"position":"standing","role":"neutral","type":"takedown","gi":"gi","belts":["blue"],"rulesVary":false},
  "BP8": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["blue"],"rulesVary":false},
  "WG7": {"position":"half guard","role":"bottom","type":"guard","gi":"both","belts":["white"],"rulesVary":false},
  "BS15": {"position":"half guard","role":"bottom","type":"sweep","gi":"both","belts":["blue"],"rulesVary":false},
  "BX1": {"position":"side control","role":"top","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX11": {"position":"knee on belly","role":"top","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX16": {"position":"back","role":"top","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX17": {"position":"side control","role":"top","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX3": {"position":"north-south","role":"top","type":"submission","gi":"both","belts":["blue"],"rulesVary":false},
  "BX6": {"position":"closed guard","role":"bottom","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "WX1": {"position":"side control","role":"top","type":"submission","gi":"both","belts":["white"],"rulesVary":false},
  "WX5": {"position":"mount","role":"top","type":"submission","gi":"both","belts":["white"],"rulesVary":false},
  "WX8": {"position":"back","role":"top","type":"submission","gi":"gi","belts":["white"],"rulesVary":false},
  "WX9": {"position":"half guard","role":"bottom","type":"submission","gi":"both","belts":["white"],"rulesVary":false},
  "WP2": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["white"],"rulesVary":false},
  "WG2": {"position":"open guard","role":"bottom","type":"guard","gi":"gi","belts":["white"],"rulesVary":false},
  "BS20": {"position":"open guard","role":"bottom","type":"sweep","gi":"gi","belts":["blue"],"rulesVary":false},
  "BS21": {"position":"open guard","role":"bottom","type":"sweep","gi":"gi","belts":["blue"],"rulesVary":false},
  "BS4": {"position":"open guard","role":"bottom","type":"sweep","gi":"gi","belts":["blue"],"rulesVary":false},
  "BS5": {"position":"open guard","role":"bottom","type":"sweep","gi":"gi","belts":["blue"],"rulesVary":false},
  "BS7": {"position":"open guard","role":"bottom","type":"sweep","gi":"gi","belts":["blue"],"rulesVary":false},
  "WS1": {"position":"closed guard","role":"bottom","type":"sweep","gi":"both","belts":["white"],"rulesVary":false},
  "WC3": {"position":"mount","role":"top","type":"control","gi":"both","belts":["white"],"rulesVary":false},
  "BX10": {"position":"knee on belly","role":"top","type":"submission","gi":"both","belts":["blue"],"rulesVary":false},
  "BX13": {"position":"knee on belly","role":"top","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX14": {"position":"mount","role":"top","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX4": {"position":"closed guard","role":"bottom","type":"submission","gi":"both","belts":["blue"],"rulesVary":false},
  "BX8": {"position":"mount","role":"top","type":"submission","gi":"both","belts":["blue"],"rulesVary":false},
  "WP5": {"position":"open guard","role":"top","type":"pass","gi":"both","belts":["white"],"rulesVary":false},
  "WG4": {"position":"open guard","role":"bottom","type":"guard","gi":"gi","belts":["white"],"rulesVary":false},
  "BS6": {"position":"open guard","role":"bottom","type":"sweep","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX15": {"position":"back","role":"top","type":"submission","gi":"both","belts":["blue"],"rulesVary":false},
  "BX7": {"position":"mount","role":"top","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX9": {"position":"mount","role":"top","type":"submission","gi":"both","belts":["blue"],"rulesVary":false},
  "WG3": {"position":"open guard","role":"bottom","type":"guard","gi":"gi","belts":["white"],"rulesVary":false},
  "WS3": {"position":"open guard","role":"bottom","type":"sweep","gi":"gi","belts":["white"],"rulesVary":false},
  "WC1": {"position":"side control","role":"top","type":"control","gi":"both","belts":["white"],"rulesVary":false},
  "WC4": {"position":"knee on belly","role":"top","type":"control","gi":"both","belts":["white"],"rulesVary":false},
  "BX12": {"position":"knee on belly","role":"top","type":"submission","gi":"gi","belts":["blue"],"rulesVary":false},
  "BX2": {"position":"side control","role":"top","type":"submission","gi":"both","belts":["blue"],"rulesVary":false},
  "WX6": {"position":"mount","role":"top","type":"submission","gi":"gi","belts":["white"],"rulesVary":false},
  "WX2": {"position":"side control","role":"top","type":"submission","gi":"both","belts":["white"],"rulesVary":false},
  "WE1": {"position":"mount","role":"bottom","type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WE2": {"position":"mount","role":"bottom","type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WE3": {"position":"side control","role":"bottom","type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WE4": {"position":"side control","role":"bottom","type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WE5": {"position":"back","role":"bottom","type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WE6": {"position":"open guard","role":"bottom","type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WE7": {"position":"open guard","role":"bottom","type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WD1": {"position":null,"role":null,"type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WD2": {"position":null,"role":null,"type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WD3": {"position":null,"role":null,"type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WD4": {"position":null,"role":null,"type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WD5": {"position":null,"role":null,"type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WD6": {"position":null,"role":null,"type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WD7": {"position":null,"role":null,"type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WD8": {"position":null,"role":null,"type":"escape","gi":"both","belts":["white"],"rulesVary":false},
  "WS9": {"position":"half guard","role":"bottom","type":"sweep","gi":"both","belts":["white"],"rulesVary":false},
}

/** Quinn NEW-E ids to real codes, seed scheme W (white) + E (escape) + n. */
export const NEW_ESCAPE_CODE_MAP: Record<string, string> = {"NEW-E1":"WE1","NEW-E2":"WE2","NEW-E3":"WE3","NEW-E4":"WE4","NEW-E5":"WE5","NEW-E6":"WE6","NEW-E7":"WE7"}

/** NEW seed rows (in the draft migration, NOT applied). Mock adds them to the catalog. */
export const NEW_ESCAPES: { code: string; quinnId: string; name: string; description: string; category: string; belt: string; ruleset: 'both' }[] = [
 {
  "code": "WE1",
  "quinnId": "NEW-E1",
  "name": "Upa Escape (Bridge and Roll) from Mount",
  "description": "Trap one of their arms and the same-side foot, bridge your hips up and roll them over so you end on top.",
  "category": "Escapes",
  "belt": "white",
  "ruleset": "both"
 },
 {
  "code": "WE2",
  "quinnId": "NEW-E2",
  "name": "Elbow-Knee Escape (Shrimp) from Mount",
  "description": "Turn onto your side, push your hips away from them, and slide a knee back between you and them to get your guard back.",
  "category": "Escapes",
  "belt": "white",
  "ruleset": "both"
 },
 {
  "code": "WE3",
  "quinnId": "NEW-E3",
  "name": "Side Control Shrimp to Guard Recovery",
  "description": "Frame with your arms, turn to your side, and shrimp your hips away until your knees are back between you and them.",
  "category": "Escapes",
  "belt": "white",
  "ruleset": "both"
 },
 {
  "code": "WE4",
  "quinnId": "NEW-E4",
  "name": "Side Control Escape to Knees (Turtle)",
  "description": "Turn away, use your elbow to block their hip, and get to your hands and knees.",
  "category": "Escapes",
  "belt": "white",
  "ruleset": "both"
 },
 {
  "code": "WE5",
  "quinnId": "NEW-E5",
  "name": "Back Escape to the Mat Side (Shoulder Walk and Hip Escape)",
  "description": "Slide your shoulders down to the mat on one side, then work your hips out until you are facing them.",
  "category": "Escapes",
  "belt": "white",
  "ruleset": "both"
 },
 {
  "code": "WE6",
  "quinnId": "NEW-E6",
  "name": "Guard Recovery by Hip Escape (Shrimp) and Reguard",
  "description": "When your guard is being passed, turn to your side, shrimp away, and bring your knees or legs back between you and them.",
  "category": "Escapes",
  "belt": "white",
  "ruleset": "both"
 },
 {
  "code": "WE7",
  "quinnId": "NEW-E7",
  "name": "Technical Stand-Up",
  "description": "From sitting, post one hand behind you, lift your hips, step back with one foot, and stand up while facing them.",
  "category": "Escapes",
  "belt": "white",
  "ruleset": "both"
 }
]

/** Seed names with arrows get a display name: the arrow is shown as "to" (Quinn v2, display names rule). */
export const DISPLAY_NAMES: Record<string, string> = {
  BX13: 'Armbar to Collar Choke Combo from KOB',
  BX14: 'Armbar to Cross Collar Combo from Mount',
}

/** derived from the Note tag column (rulesVary), kept for reference only */
export const LEG_LOCK_CODES: readonly string[] = ["BP16","BG4","BC1","BX19","BX20","BX21"]
export const LEG_LOCK_NOTE = 'Rules vary by ruleset and gym.'

export interface StarterStep { from: string; ifThey: string; code: string; toCode: string } // Quinn v4: a "start:<label>" code is a position start node with no technique
export interface StarterSystem { id: string; name: string; startPosition: string; goal: string; steps: StarterStep[] }

export const STARTER_SYSTEMS: StarterSystem[] = [
 {
  "id": "starter-1",
  "name": "Closed Guard Attack Cycle",
  "startPosition": "closed guard",
  "goal": "Chain the three classic closed guard attacks so a defense to one opens the next.",
  "steps": [
   {
    "from": "standing",
    "ifThey": "If they step in and keep their hands on your hips",
    "code": "WG1",
    "toCode": "WX4"
   },
   {
    "from": "closed guard",
    "ifThey": "If they pull their arm back and sit up tall",
    "code": "WX4",
    "toCode": "WX3"
   },
   {
    "from": "closed guard",
    "ifThey": "If they pull the trapped arm across and turn away from the choke",
    "code": "WX3",
    "toCode": "BX4"
   },
   {
    "from": "closed guard",
    "ifThey": "If they pull their arm free and stay heavy on top",
    "code": "BX4",
    "toCode": "WX4"
   },
   {
    "from": "closed guard",
    "ifThey": "If they post a hand on the mat to stop the sweep and lean forward",
    "code": "BS1",
    "toCode": "BX5"
   },
   {
    "from": "closed guard",
    "ifThey": "If they sit back and drive their weight into you",
    "code": "BS1",
    "toCode": "BS3"
   },
   {
    "from": "closed guard",
    "ifThey": "If they stand up, open your guard and pass it",
    "code": "WX4",
    "toCode": "WE6"
   },
   {
    "from": "open guard",
    "ifThey": "If you get your knees and legs back between you and them",
    "code": "WE6",
    "toCode": "WG2"
   }
  ]
 },
 {
  "id": "starter-2",
  "name": "Open Guard Chain: De La Riva to X Guard to Back",
  "startPosition": "open guard",
  "goal": "Use the De La Riva hook to threaten a sweep, then follow the opponent to X guard or to their back.",
  "steps": [
   {
    "from": "open guard",
    "ifThey": "If they stay square and heavy on the hooked leg",
    "code": "WG5",
    "toCode": "WS4"
   },
   {
    "from": "open guard",
    "ifThey": "If they stay low and lean forward over you",
    "code": "WG5",
    "toCode": "BS10"
   },
   {
    "from": "open guard",
    "ifThey": "If they turn their hips away to clear the hook",
    "code": "WG5",
    "toCode": "BS11"
   },
   {
    "from": "open guard",
    "ifThey": "If they post the free leg back and stay standing",
    "code": "WS4",
    "toCode": "WG6"
   },
   {
    "from": "open guard",
    "ifThey": "If they stay standing with bent knees",
    "code": "WG6",
    "toCode": "WS7"
   },
   {
    "from": "open guard",
    "ifThey": "If their back is exposed after the turn",
    "code": "BS11",
    "toCode": "WC6"
   },
   {
    "from": "open guard",
    "ifThey": "If they pass your guard",
    "code": "WG5",
    "toCode": "WE6"
   },
   {
    "from": "open guard",
    "ifThey": "If you get your legs back between you and them and hook their leg",
    "code": "WE6",
    "toCode": "WG5"
   },
   {
    "from": "open guard",
    "ifThey": "If they step back out of reach and you sit up",
    "code": "WG6",
    "toCode": "WE7"
   },
   {
    "from": "open guard",
    "ifThey": "If you are up and they sit back into open guard",
    "code": "WE7",
    "toCode": "WP2"
   }
  ]
 },
 {
  "id": "starter-3",
  "name": "Half Guard Sweep and Back Take",
  "startPosition": "half guard",
  "goal": "Start from knee shield half guard, get the underhook, and go to a sweep, deep half or the back.",
  "steps": [
   {
    "from": "half guard",
    "ifThey": "If they lose the cross-face and you win the underhook",
    "code": "WG7",
    "toCode": "WS8"
   },
   {
    "from": "half guard",
    "ifThey": "If they press the knee shield down and flatten you out",
    "code": "WG7",
    "toCode": "BG2"
   },
   {
    "from": "half guard",
    "ifThey": "If they sprawl back and keep their hips low",
    "code": "WS8",
    "toCode": "BS13"
   },
   {
    "from": "half guard",
    "ifThey": "If their weight is heavy and their hips stay square over you",
    "code": "BG2",
    "toCode": "BS17"
   },
   {
    "from": "half guard",
    "ifThey": "If they turn their hips away and open their back",
    "code": "BG2",
    "toCode": "BS18"
   },
   {
    "from": "half guard",
    "ifThey": "If you come up behind them after the roll",
    "code": "BS18",
    "toCode": "WC6"
   },
   {
    "from": "half guard",
    "ifThey": "If they flatten you out and pass to side control",
    "code": "WG7",
    "toCode": "WE3"
   },
   {
    "from": "side control",
    "ifThey": "If you get your knees back between you and them",
    "code": "WE3",
    "toCode": "WG2"
   }
  ]
 },
 {
  "id": "starter-4",
  "name": "Mount Submission Flow",
  "startPosition": "mount",
  "goal": "Hold mount and move between arm and collar attacks as the opponent defends.",
  "steps": [
   {
    "from": "mount",
    "ifThey": "If they push at your chest or hips with straight arms",
    "code": "WC3",
    "toCode": "WX5"
   },
   {
    "from": "mount",
    "ifThey": "If one of their arms is pinned flat to the mat",
    "code": "WC3",
    "toCode": "BX9"
   },
   {
    "from": "mount",
    "ifThey": "If they cover their face and neck with crossed arms",
    "code": "WC3",
    "toCode": "BX7"
   },
   {
    "from": "mount",
    "ifThey": "If they pull the arm back to defend",
    "code": "WX5",
    "toCode": "BX14"
   },
   {
    "from": "mount",
    "ifThey": "If they hug the arm in to their chest to defend",
    "code": "WX5",
    "toCode": "BX8"
   },
   {
    "from": "mount",
    "ifThey": "If they keep their hands low and their collar is open",
    "code": "WC3",
    "toCode": "WX6"
   }
  ]
 },
 {
  "id": "starter-5",
  "name": "Side Control to Knee on Belly and Turtle Flow",
  "startPosition": "side control",
  "goal": "Use side control to reach knee on belly, north-south or the turtle top as the opponent moves.",
  "steps": [
   {
    "from": "side control",
    "ifThey": "If they bring the near arm across to push you away",
    "code": "WC1",
    "toCode": "WX2"
   },
   {
    "from": "side control",
    "ifThey": "If they push their elbow into your hip to make space",
    "code": "WC1",
    "toCode": "WC4"
   },
   {
    "from": "side control",
    "ifThey": "If they turn their body toward you",
    "code": "WC1",
    "toCode": "WC2"
   },
   {
    "from": "side control",
    "ifThey": "If they turn to their hands and knees",
    "code": "WC1",
    "toCode": "BX18"
   },
   {
    "from": "knee on belly",
    "ifThey": "If they push at your knee or hip with both hands",
    "code": "WC4",
    "toCode": "BX10"
   },
   {
    "from": "knee on belly",
    "ifThey": "If they pull the arm in to defend",
    "code": "BX10",
    "toCode": "BX12"
   },
   {
    "from": "north-south",
    "ifThey": "If they stay flat and cover their neck",
    "code": "WC2",
    "toCode": "BX3"
   }
  ]
 },
 {
  "id": "starter-6",
  "name": "Escapes from Underneath",
  "startPosition": "Stuck under Mount, Stuck under Side Control, Back taken",
  "goal": "Get out from under mount, side control or a back take. From mount you can come up on top or get back to your guard, from side control you can get back to your guard or up to your knees, and from the back you work until you are facing them.",
  "steps": [
   {
    "from": "stuck under mount",
    "ifThey": "If they sit heavy on your chest",
    "code": "start:Stuck under Mount",
    "toCode": "WE1"
   },
   {
    "from": "stuck under mount",
    "ifThey": "If they post a hand or sit up and you cannot bridge and roll",
    "code": "start:Stuck under Mount",
    "toCode": "WE2"
   },
   {
    "from": "mount",
    "ifThey": "If you roll them over and they wrap their legs around you",
    "code": "WE1",
    "toCode": "BP1"
   },
   {
    "from": "mount",
    "ifThey": "If they post a hand or foot wide and the roll does not work",
    "code": "WE1",
    "toCode": "WE2"
   },
   {
    "from": "mount",
    "ifThey": "If you get your knees back between you and them",
    "code": "WE2",
    "toCode": "WG2"
   },
   {
    "from": "stuck under side control",
    "ifThey": "If they press on your chest",
    "code": "start:Stuck under Side Control",
    "toCode": "WE3"
   },
   {
    "from": "stuck under side control",
    "ifThey": "If you turn away and block their hip with your elbow",
    "code": "start:Stuck under Side Control",
    "toCode": "WE4"
   },
   {
    "from": "side control",
    "ifThey": "If you get your knees back between you and them",
    "code": "WE3",
    "toCode": "WG2"
   },
   {
    "from": "back taken",
    "ifThey": "If they hold you from behind",
    "code": "start:Back taken",
    "toCode": "WE5"
   }
  ]
 }
]

export const STARTER_LINK_COUNT = 48

/** NEW seed rows (Quinn v2 escapes). Use this, never a code pattern. */
export const NEW_TECHNIQUE_CODES: ReadonlySet<string> = new Set(NEW_ESCAPES.map(e => e.code))
export function isNewTechnique(code: string): boolean {
  return NEW_TECHNIQUE_CODES.has(code)
}

/** Quinn v2 "Note tag" column: rules-vary shows LEG_LOCK_NOTE. Null when the technique has no note tag. */
export function noteTagFor(code: string): string | null {
  return TAGS_BY_CODE[code]?.rulesVary ? LEG_LOCK_NOTE : null
}

export function displayName(code: string, seedName: string): string {
  return DISPLAY_NAMES[code] ?? normalizeJudoName(seedName)
}

export function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s
}
