// +BJJ Technique Library copy. ONE FILE for every UI string on these screens.
// KAI keys: byte-exact from /workspace/process/bjj-technique-run-20261214/KAI-COPY-v1.md
//   (sha256 f8a19892da2b1422f6de4ce6241332a218d0b47561c5ac7837eaac7e5582cbe8).
// QUINN keys (Q_*): byte-exact from QUINN-CONTENT-v2.md BEGIN/END USER-FACING blocks.
// PLACEHOLDER keys: no approved copy yet. They render with a visible [PLACEHOLDER] prefix. Swap here only.

export const COPY = {
  // Kai 3: library
  SEARCH_PLACEHOLDER: 'Search techniques...',
  CLEAR_FILTERS: 'Clear filters',
  VIEW_TECHNIQUE: 'View technique',
  // Kai 3: technique detail
  SHARE: 'Share',
  ADD_VIDEO: 'Add video',
  LOG_A_DRILL: 'Log a Drill',
  // Kai 3 + 7: diary
  DIARY_TITLE: 'Technique diary',
  DIARY_PRIVACY: 'Private to you. Your entries are saved to your account.',
  DIARY_ADD: 'Add entry',
  DIARY_SAVE: 'Save entry',
  DIARY_EDIT: 'Edit',
  DIARY_DELETE: 'Delete entry',
  DIARY_DELETE_CONFIRM: 'Delete this entry?',
  DIARY_DELETE_YES: 'Delete',
  DIARY_DELETE_NO: 'Keep it',
  DIARY_INPUT_PLACEHOLDER: 'How did this technique go today?',
  DIARY_SAVED: 'Entry saved',
  DIARY_EMPTY_HEADLINE: 'No entries yet',
  DIARY_EMPTY_BODY: 'Write how this technique went after class or a roll.',
  // Kai 3 + 5: add video
  SAVE_VIDEO: 'Save video',
  CANCEL: 'Cancel',
  PLAY_VIDEO: 'Play video',
  REMOVE_VIDEO: 'Remove video',
  YT_FIELD_LABEL: 'YouTube link',
  YT_PLACEHOLDER: 'https://www.youtube.com/watch?v=...',
  YT_HELPER: 'Paste a youtube.com or youtu.be link. It plays when you tap it.',
  YT_ERR_INVALID: "That doesn't look like a working link. Check it and paste it again.",
  YT_ERR_NOT_YOUTUBE: 'Only YouTube links work here. Paste a youtube.com or youtu.be link.',
  YT_ERR_DUPLICATE: 'That video is already on this technique.',
  // Kai 4: empty states
  NO_VIDEOS_HEADLINE: 'No videos yet',
  NO_VIDEOS_BODY: 'Paste a YouTube link to keep your favorite breakdown here.',
  NO_TRAINED_HEADLINE: 'No trained techniques yet',
  NO_TRAINED_BODY: 'Log a drill and your trained techniques will show up here.',
  NO_MATCH_HEADLINE: 'No techniques match',
  NO_MATCH_BODY: 'Try another search or clear your filters.',
  NO_LINKS_HEADLINE: 'No links yet',
  NO_LINKS_BODY: "This technique isn't in a system yet. Check back when systems are added.",
  // Kai 1 + 3: share sheet
  SHARE_SHEET_TITLE: 'Share this technique',
  SHARE_INCLUDE_NOTES: 'Include my notes',
  SHARE_NOTES_HELPER: 'Off by default. Your notes stay private unless you turn this on.',
  SHARE_COPY_LINK: 'Copy link',
  SHARE_LINK_COPIED: 'Link copied',
  SHARE_DONE: 'Done',
  // Kai 1.2: shared page (no account), used by Avery's public page
  SHARED_BRAND_LINE: 'Shared from ROMRx +BJJ',
  SHARED_FROM: 'From: {Position A}',
  SHARED_LEADS_TO: 'Leads to: {Position B}',
  SHARED_CTA_LINE: 'Want to see how your range of motion lines up with your game?',
  SHARED_CTA_BUTTON: 'Start your assessment',
  SHARED_UNAVAILABLE_HEADLINE: "This link isn't available",
  SHARED_UNAVAILABLE_BODY: 'The technique may have been removed, or the link was turned off.',
  // Kai 2: link preview
  OG_TITLE_TEMPLATE: '{Technique name} | ROMRx +BJJ',
  OG_TITLE_FALLBACK: 'BJJ technique | ROMRx +BJJ',
  OG_DESC_TEMPLATE: 'See {Technique name} on ROMRx +BJJ, the BJJ technique library built on your ROM.',
  OG_DESC_FALLBACK: 'A BJJ technique shared from ROMRx +BJJ, the BJJ technique library built on your ROM.',
  // Kai 3: Systems
  VIEW_AS_LIST: 'View as list',
  VIEW_AS_FLOWCHART: 'View as flowchart',
  OPEN_TECHNIQUE: 'Open technique',
  // Kai 6 chrome: the no-data button reuses LOG_A_DRILL. Card content is Quinn's (Q_TOP_*).

  // Grant final call via DATA-CONTRACT-v1.md section 6 (three share toggles)
  SHARE_INCLUDE_DIARY: 'Include my diary entries',
  SHARE_INCLUDE_VIDEOS: 'Include my video links',
  // Quinn v2 USER-FACING (QUINN-CONTENT-v2.md): tag group labels and Top areas card
  Q_GROUP_POSITION: 'Position',
  Q_GROUP_TYPE: 'Type',
  Q_GROUP_GI: 'Gi or no-gi',
  Q_GROUP_BELT: 'Starting belt',
  Q_TOP_TITLE: 'Top areas to work on',
  Q_TOP_LINE: 'Built only from what you logged and how you rated it.',
  Q_TOP_SMALL_PRINT: 'This card shows your own logs. It is not a medical read and not a grade. If anything hurts, stop.',
  Q_TOP_NEW_USER: 'Log a few drills and rate how each one feels. Your top areas will show up here.',
  Q_TOP_NOT_ENOUGH: 'Keep logging. A few more drills and this card will show where to spend your time.',
  // Quinn v2 table header (USER-FACING Systems tables)
  Q_FROM: 'From',
  Q_IF_THEY: 'If they',
  Q_LEADS_TO: 'Leads to',
  // Quinn marks the v2 escape rows NEW
  Q_NEW_MARKER: 'NEW',

  // PLACEHOLDER keys (no approved copy yet)
  PLACEHOLDER_LIBRARY_TITLE: 'Technique library',
  PLACEHOLDER_SYSTEMS_ENTRY: 'Systems',
  PLACEHOLDER_SYSTEMS_TITLE: 'Systems',
  PLACEHOLDER_MY_TAGS: 'My tags',
  PLACEHOLDER_VIDEOS_TITLE: 'Video links',
  PLACEHOLDER_DIARY_DATE_LABEL: 'Date',
  PLACEHOLDER_EDITED: 'Edited',
  PLACEHOLDER_BACK: 'Back',
  PLACEHOLDER_SHARE_FAILED: 'Couldn\'t copy automatically. Copy this link:',
  PLACEHOLDER_NOTE_TITLE: 'My notes',
  PLACEHOLDER_NOTE_INPUT: 'Key details, grips and setups to remember',
  PLACEHOLDER_NOTE_SAVE: 'Save note',
  PLACEHOLDER_NOTE_SAVED: 'Note saved',
  PLACEHOLDER_STARTER_BADGE: 'Starter',
  PLACEHOLDER_MINE_BADGE: 'Mine',
  PLACEHOLDER_NEW_SYSTEM: 'Build my own System',
  PLACEHOLDER_SYSTEM_NAME: 'Name your System',
  PLACEHOLDER_SYSTEM_DESC: 'Description (optional)',
  PLACEHOLDER_ADD_STEP: 'Add to chain',
  PLACEHOLDER_PICK_TECHNIQUE: 'Pick a technique',
  PLACEHOLDER_SAVE_SYSTEM: 'Save System',
  PLACEHOLDER_NEED_TWO: 'Add at least two techniques to the chain.',
  PLACEHOLDER_DELETE_SYSTEM: 'Delete System',
  PLACEHOLDER_DELETE_SYSTEM_CONFIRM: 'Delete this System? Its chain and links go with it. Your techniques, notes, diary entries and video links stay.',
  PLACEHOLDER_REMOVE_STEP: 'Remove',
  PLACEHOLDER_TOP_AREAS_ROW_JOIN: '{area}. {line}', // Quinn example row shape: "Half guard sweeps. You logged ..."
  // Avery integration keys, no Kai copy yet (render with the visible prefix)
  PLACEHOLDER_DRILL_LOGGED: 'Drill logged. One more rep in the bank.',
  PLACEHOLDER_EDIT_SYSTEM: 'Edit System',
  PLACEHOLDER_MY_TAGS_PRIVATE: 'Only you see your tags. They never go in a share.',
  PLACEHOLDER_ADD_TAG_INPUT: 'New tag, like Comp game',
  PLACEHOLDER_ADD_TAG: 'Add tag',
  PLACEHOLDER_DELETE_TAG: 'Delete tag',
  PLACEHOLDER_DELETE_TAG_CONFIRM: "Delete this tag? It comes off every technique it's on. Your techniques stay.",
  PLACEHOLDER_NOTE_CLEAR: 'Clear notes',
  PLACEHOLDER_NOTE_CLEAR_CONFIRM: "Clear your notes on this technique? Your diary entries stay. This can't be undone.",
  // NEW STRINGS (Avery, neutral wording, not yet reviewed by Kai): diary and note length limit and save failure
  DIARY_COUNTER: "{n} of {max} characters",
  DIARY_TOO_LONG: "That's over the {max} character limit. Cut it down to save. Your text is still here.",
  DIARY_SAVE_FAILED: "That didn't save. Your text is still here. Try again.",
  // KAI-COPY-v2 (sha256 c73659cc) new keys
  SHARE_TEXT_TAGS_LABEL: 'Tags:',
  SHARE_TEXT_NOTES_LABEL: 'My notes:',
  SHARE_TEXT_DIARY_LABEL: 'My diary:',
  SHARE_TEXT_VIDEOS_LABEL: 'My video links:',
  SHARE_DIARY_HELPER: 'Off by default. Your diary entries stay private unless you turn this on.',
  SHARE_VIDEOS_HELPER: 'Off by default. Your video links stay private unless you turn this on.',
  SHARE_NOTES_EMPTY_HINT: 'No notes on this technique yet.',
  SHARE_DIARY_EMPTY_HINT: 'No diary entries on this technique yet.',
  SHARE_VIDEOS_EMPTY_HINT: 'No video links on this technique yet.',
  SHARE_DIARY_PICK_HEADING: 'Diary entries',
  SHARE_DIARY_PICK_LINE: 'Pick the entries to share',
  SHARE_DIARY_PICK_NONE_HINT: 'No entries picked. Pick at least one, or turn off diary entries.',
  SHARE_DIARY_PICK_SELECT_ALL: 'Select all',
  SHARE_DIARY_PICK_CLEAR_ALL: 'Clear all',
} as const

// Counter numbers with a thousands comma (4,000), same for diary and notes.
export const fmtCount = (n: number): string => n.toLocaleString('en-US')

export const fill = (s: string, vars: Record<string, string | number>) =>
  Object.entries(vars).reduce((acc, [k, v]) => acc.split('{' + k + '}').join(String(v)), s)

export const PLACEHOLDER_KEYS = Object.keys(COPY).filter(k => k.startsWith('PLACEHOLDER_'))
