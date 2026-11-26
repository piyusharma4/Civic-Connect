import { useCallback } from 'react';
import { useStore } from './store';
import type { Lang } from './types';

const S = {
  tagline: ['Report it. Track it. See it fixed.', 'बताइए। नज़र रखिए। ठीक होते देखिए।'],

  ob_title: ['Your sector. Your voice.', 'आपका सेक्टर। आपकी आवाज़।'],
  ob_sub: [
    'Report a local problem in under a minute and follow it until it is actually fixed.',
    'एक मिनट में अपने इलाके की समस्या बताइए और ठीक होने तक उस पर नज़र रखिए।',
  ],
  ob_name: ['Your name', 'आपका नाम'],
  ob_name_ph: ['e.g. Piyush Sharma', 'जैसे पीयूष शर्मा'],
  ob_sector: ['Which sector do you live in?', 'आप किस सेक्टर में रहते हैं?'],
  ob_start: ['Get started', 'शुरू करें'],
  ob_note: ['Pilot: Noida · No password needed for this demo', 'पायलट: नोएडा · इस डेमो में पासवर्ड नहीं चाहिए'],

  nav_home: ['Home', 'होम'],
  nav_map: ['Map', 'नक्शा'],
  nav_report: ['Report', 'रिपोर्ट'],
  nav_scores: ['Scores', 'स्कोर'],
  nav_me: ['Me', 'मैं'],

  hello: ['Namaste, {name}', 'नमस्ते, {name}'],
  sector_score: ['Sector score', 'सेक्टर स्कोर'],
  open: ['Open', 'खुली'],
  fixed: ['Fixed', 'ठीक हुई'],
  overdue: ['Overdue', 'देरी'],
  all: ['All', 'सभी'],
  confirm_strip: ['Was this really fixed?', 'क्या यह सच में ठीक हुआ?'],
  confirm_strip_sub: ['Your answer closes the case — or reopens it', 'आपके जवाब से मामला बंद होगा — या फिर खुलेगा'],
  f_mine: ['My sector', 'मेरा सेक्टर'],
  f_all: ['All Noida', 'पूरा नोएडा'],
  queue: ['Work queue', 'काम की सूची'],
  queue_sub: ['Most overdue first', 'सबसे ज़्यादा देरी वाली पहले'],
  empty: ['Nothing here yet', 'अभी यहाँ कुछ नहीं'],
  sample: ['Sample', 'नमूना'],
  sample_data: ['Sample data', 'नमूना डेटा'],

  st_open: ['Reported', 'दर्ज'],
  st_verified: ['Verified', 'सत्यापित'],
  st_in_progress: ['In progress', 'काम जारी'],
  st_fix_submitted: ['Check the fix', 'जाँच बाकी'],
  st_resolved: ['Fixed', 'ठीक हुई'],

  seen_n: ['{n} confirmed', '{n} की पुष्टि'],
  just_now: ['just now', 'अभी'],
  ago_m: ['{n} min ago', '{n} मिनट पहले'],
  ago_h: ['{n} h ago', '{n} घंटे पहले'],
  ago_d: ['{n} d ago', '{n} दिन पहले'],

  due_in: ['Due in {n} days', '{n} दिन में ठीक होना चाहिए'],
  due_today: ['Due today', 'आज तक ठीक होना चाहिए'],
  overdue_by: ['Overdue by {n} days', '{n} दिन की देरी'],
  escalated: ['Escalated to {level}', '{level} तक पहुँचा'],
  fixed_in: ['Fixed in {n} days', '{n} दिन में ठीक हुई'],
  responsible: ['Responsible', 'ज़िम्मेदार'],
  target: ['Target: {n} days', 'लक्ष्य: {n} दिन'],
  reported_by: ['Reported by {name}', '{name} ने बताया'],
  me_too: ['I see this too', 'मुझे भी दिखा'],
  me_too_on: ['You confirmed this', 'आपने पुष्टि की'],
  take_up: ['Take this up', 'ज़िम्मेदारी लें'],
  i_fixed: ['I fixed this', 'मैंने ठीक किया'],
  post_proof: ['Post fix photo', 'ठीक होने की फ़ोटो डालें'],
  handled_by: ['Being handled by {name}', '{name} इस पर काम कर रहे हैं'],
  q_fixed: ['Is it really fixed?', 'क्या यह सच में ठीक हुआ?'],
  q_fixed_sub: [
    '{name} says this is fixed. Answer by what you see on the ground.',
    '{name} के अनुसार यह ठीक हो गया है। मौके पर जो दिखे वही बताइए।',
  ],
  yes_fixed: ['Yes, fixed', 'हाँ, ठीक है'],
  not_fixed: ['Not fixed', 'ठीक नहीं हुआ'],
  waiting_confirm: ['Waiting for confirmation ({n}/{m})', 'पुष्टि का इंतज़ार ({n}/{m})'],
  own_fix_note: [
    'You cannot confirm your own fix. The reporter or two neighbours must confirm it.',
    'आप अपने काम की पुष्टि खुद नहीं कर सकते। रिपोर्ट करने वाले या दो पड़ोसियों को पुष्टि करनी होगी।',
  ],
  simulate: ['Demo: simulate 2 neighbours confirming', 'डेमो: 2 पड़ोसियों की पुष्टि दिखाएँ'],
  you_voted: ['Thanks — your answer is recorded', 'धन्यवाद — आपका जवाब दर्ज हो गया'],
  verified_fix: ['Fix confirmed by the community', 'समुदाय ने पुष्टि की — ठीक हुआ'],
  fixed_by: ['Fixed by {name}', '{name} ने ठीक किया'],
  problem_back: ['Problem is back', 'समस्या फिर आ गई'],
  before: ['Before', 'पहले'],
  after: ['After', 'बाद में'],
  proof_near: ['Photo taken {n} m from the spot', 'फ़ोटो जगह से {n} मी. दूर ली गई'],
  proof_far: ['Photo taken {n} m away — check carefully', 'फ़ोटो {n} मी. दूर ली गई — ध्यान से जाँचें'],
  proof_nogps: ['Photo location not verified', 'फ़ोटो की जगह की पुष्टि नहीं हुई'],
  timeline: ['What happened', 'अब तक क्या हुआ'],
  ev_reported: ['Reported', 'रिपोर्ट दर्ज हुई'],
  ev_verified: ['Verified by neighbours', 'पड़ोसियों ने पुष्टि की'],
  ev_taken: ['Taken up', 'ज़िम्मेदारी ली'],
  ev_fix: ['Fix photo posted', 'ठीक होने की फ़ोटो डाली'],
  ev_resolved: ['Fix confirmed', 'ठीक होने की पुष्टि हुई'],
  ev_reopened: ['Reopened — not fixed', 'फिर खोला गया — ठीक नहीं हुआ'],
  ev_comment: ['Update', 'अपडेट'],
  add_comment: ['Add an update…', 'कुछ जोड़ें…'],
  share_wa: ['Share on WhatsApp', 'WhatsApp पर भेजें'],
  reopened_n: ['Reopened {n}×', '{n} बार फिर खुला'],
  no_photo: ['No photo', 'फ़ोटो नहीं'],

  fix_title: ['Show that it is fixed', 'दिखाइए कि ठीक हो गया'],
  fix_sub: [
    'Take a photo from the same spot. Neighbours will confirm it before the case closes.',
    'उसी जगह से फ़ोटो लें। मामला बंद होने से पहले पड़ोसी इसकी पुष्टि करेंगे।',
  ],
  take_photo: ['Take photo', 'फ़ोटो लें'],
  retake: ['Retake', 'दोबारा लें'],
  fix_note_ph: ['What was done? (optional)', 'क्या काम हुआ? (वैकल्पिक)'],
  submit_fix: ['Submit for confirmation', 'पुष्टि के लिए भेजें'],
  checking_loc: ['Checking your location…', 'आपकी जगह जाँच रहे हैं…'],
  reject_title: ['What is still wrong?', 'अब भी क्या गड़बड़ है?'],
  reject_ph: ['e.g. Only half the pothole was filled', 'जैसे: गड्ढा आधा ही भरा गया'],
  send: ['Send', 'भेजें'],
  cancel: ['Cancel', 'रद्द करें'],

  rp_title: ['Report a problem', 'समस्या बताइए'],
  rp_step: ['Step {n} of 3', 'चरण {n} / 3'],
  rp_photo_h: ['Take a photo', 'फ़ोटो लें'],
  rp_photo_s: ['A clear photo gets fixed faster.', 'साफ़ फ़ोटो से काम जल्दी होता है।'],
  rp_gallery: ['Choose from gallery', 'गैलरी से चुनें'],
  rp_skip: ['Continue without photo', 'बिना फ़ोटो आगे बढ़ें'],
  rp_what_h: ['What is the problem?', 'समस्या क्या है?'],
  rp_title_ph: ['Describe in a few words (optional)', 'कुछ शब्दों में बताइए (वैकल्पिक)'],
  rp_where_h: ['Where is it?', 'यह कहाँ है?'],
  rp_where_s: ['Move the map so the pin sits on the exact spot.', 'नक्शा खिसकाकर पिन को सही जगह पर रखें।'],
  rp_landmark_ph: ['Nearby landmark, e.g. near Sai Mandir', 'पास की पहचान, जैसे साईं मंदिर के पास'],
  rp_use_gps: ['My location', 'मेरी जगह'],
  rp_outside: ['This spot is outside Noida. The pilot covers Noida only.', 'यह जगह नोएडा के बाहर है। पायलट सिर्फ़ नोएडा में है।'],
  rp_nearest: ['Nearest: {sector}', 'सबसे पास: {sector}'],
  next: ['Next', 'आगे'],
  back: ['Back', 'पीछे'],
  submit: ['Submit report', 'रिपोर्ट भेजें'],
  rp_dupe_h: ['Already reported nearby', 'पास में पहले से दर्ज है'],
  rp_dupe_s: ['Adding your voice helps more than a duplicate.', 'दोबारा रिपोर्ट से बेहतर है इसमें अपनी आवाज़ जोड़ना।'],
  rp_dupe_open: ['Open that report', 'वह रिपोर्ट खोलें'],
  rp_done_h: ['Report submitted', 'रिपोर्ट दर्ज हो गई'],
  rp_done_s: ['Routed to {dept}. Target: fixed within {n} days.', '{dept} को भेजी गई। लक्ष्य: {n} दिन में समाधान।'],
  rp_done_pts: ['+{n} civic points', '+{n} सिविक अंक'],
  rp_done_share: ['Ask neighbours to confirm', 'पड़ोसियों से पुष्टि करवाएँ'],
  rp_view: ['View report', 'रिपोर्ट देखें'],
  done: ['Done', 'ठीक है'],

  sc_title: ['Scoreboard', 'स्कोरबोर्ड'],
  sc_sub: ['Which sectors actually get things fixed', 'किस सेक्टर में सच में काम होता है'],
  tab_sectors: ['Sectors', 'सेक्टर'],
  tab_people: ['People', 'लोग'],
  who_fixed: ['Who fixed it', 'किसने ठीक किया'],
  r_authority: ['Authority', 'प्राधिकरण'],
  r_ngo: ['NGOs', 'एनजीओ'],
  r_citizen: ['Citizens', 'नागरिक'],
  how_scored: ['How the score works', 'स्कोर कैसे बनता है'],
  sc_p1: ['Confirmed fixes', 'पुष्ट समाधान'],
  sc_p2: ['Fixed on time', 'समय पर समाधान'],
  sc_p3: ['No overdue backlog', 'देरी वाला बकाया नहीं'],
  sc_p4: ['Citizen participation', 'नागरिक भागीदारी'],
  sc_note: [
    'A fix counts only after the reporter or two neighbours confirm it. Every reopened fix costs 3 points.',
    'समाधान तभी गिना जाता है जब रिपोर्ट करने वाला या दो पड़ोसी पुष्टि करें। हर दोबारा खुली शिकायत पर 3 अंक कटते हैं।',
  ],
  median: ['Typical fix time', 'आम तौर पर समय'],
  days_n: ['{n} days', '{n} दिन'],
  reports_n: ['{n} reports', '{n} रिपोर्ट'],
  fixes_n: ['{n} fixes', '{n} समाधान'],
  points: ['points', 'अंक'],
  you: ['You', 'आप'],
  your_sector: ['Your sector', 'आपका सेक्टर'],

  my_reports: ['My reports', 'मेरी रिपोर्ट'],
  my_points: ['Civic points', 'सिविक अंक'],
  language: ['Language', 'भाषा'],
  demo_role: ['Demo role', 'डेमो भूमिका'],
  demo_role_sub: [
    'Switch sides to show the full loop on one phone.',
    'एक ही फ़ोन पर पूरी प्रक्रिया दिखाने के लिए भूमिका बदलें।',
  ],
  role_citizen: ['Citizen', 'नागरिक'],
  role_ngo: ['NGO partner', 'एनजीओ साथी'],
  role_authority: ['Authority officer', 'प्राधिकरण अधिकारी'],
  acting_as: ['Acting as {role}', '{role} के रूप में'],
  reset: ['Reset demo data', 'डेमो डेटा रीसेट करें'],
  reset_confirm: [
    'This removes your reports and points and restores the sample data.',
    'इससे आपकी रिपोर्ट और अंक हट जाएँगे और नमूना डेटा वापस आ जाएगा।',
  ],
  about_demo: [
    'This is a proof of concept. Reports marked “Sample” are invented for illustration — they are not real complaints and not the real performance of any authority or NGO. Your own reports stay on this device.',
    'यह एक प्रूफ़ ऑफ़ कॉन्सेप्ट है। “नमूना” लिखी रिपोर्ट सिर्फ़ उदाहरण के लिए बनाई गई हैं — ये असली शिकायतें नहीं हैं और किसी प्राधिकरण या एनजीओ का असली प्रदर्शन नहीं दिखातीं। आपकी अपनी रिपोर्ट इसी फ़ोन में रहती हैं।',
  ],
  earn_h: ['How to earn points', 'अंक कैसे मिलते हैं'],
  earn_report: ['Report a problem', 'समस्या बताना'],
  earn_seen: ['Confirm a neighbour’s report', 'पड़ोसी की रिपोर्ट की पुष्टि'],
  earn_vote: ['Check whether a fix is real', 'समाधान असली है या नहीं, यह जाँचना'],
  earn_fix: ['Fix it yourself (once confirmed)', 'खुद ठीक करना (पुष्टि के बाद)'],
  no_reports: ['You have not reported anything yet.', 'आपने अभी कोई रिपोर्ट नहीं की है।'],
} satisfies Record<string, [string, string]>;

export type Key = keyof typeof S;

export function translate(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  let out: string = S[key][lang === 'hi' ? 1 : 0];
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replace(`{${k}}`, String(v));
  // English singular: "1 days" → "1 day".
  if (lang === 'en' && vars?.n === 1) out = out.replace(/\b1 (day|report|fix)(e?)s\b/, '1 $1');
  return out;
}

export type T = (key: Key, vars?: Record<string, string | number>) => string;

export function useT(): { t: T; lang: Lang; ago: (at: number) => string } {
  const lang = useStore().state.lang;
  const t = useCallback<T>((key, vars) => translate(lang, key, vars), [lang]);
  const ago = useCallback(
    (at: number) => {
      const min = Math.floor((Date.now() - at) / 60000);
      if (min < 1) return translate(lang, 'just_now');
      if (min < 60) return translate(lang, 'ago_m', { n: min });
      if (min < 1440) return translate(lang, 'ago_h', { n: Math.floor(min / 60) });
      return translate(lang, 'ago_d', { n: Math.floor(min / 1440) });
    },
    [lang],
  );
  return { t, lang, ago };
}
