import React from 'react';
import { useT } from '../lib/i18n';
import { Sheet } from '../ui/bits';

const CONTACT = import.meta.env.VITE_CONTACT_EMAIL as string | undefined;

// Plain-language draft. Have it checked against India's data protection law before a public launch.
const TEXT = {
  en: [
    ['What this is', 'Civic Connect is a community tool run by residents. It is not a government service and does not file a complaint with any authority for you. In an emergency call 112.'],
    ['What everyone signed in can see', 'The name you choose, your points, and your reports, comments and fixes with their photos and map location. Who confirmed a report is not shown, only how many.'],
    ['What we keep', 'Your sign-in email, the name and sector you choose, and what you post. Your email is visible only to moderators. Your live location is read when you report or post a fix, to place the pin and to measure how far the fix photo was taken; only that pin and distance are stored.'],
    ['Where it is kept', 'With our hosting and database providers. Map pictures come from OpenStreetMap, which sees your internet address when the map loads. Fonts come from Google.'],
    ['Please do not', 'Post faces, number plates or private homes where you can avoid it. Do not post false, abusive or political content, or blame a named person. Moderators may hide such posts and block accounts.'],
    ['Leaving', 'You can delete your account in the Me tab at any time. Your name, email, points and votes are removed. Reports and photos stay without your name. If an account was blocked, a scrambled form of its email is kept so it cannot return.'],
    ['Age', 'You must be 18 or older to have an account.'],
  ],
  hi: [
    ['यह क्या है', 'Civic Connect निवासियों का चलाया सामुदायिक ऐप है। यह सरकारी सेवा नहीं है और आपकी ओर से किसी विभाग में शिकायत दर्ज नहीं करता। आपात स्थिति में 112 पर कॉल करें।'],
    ['साइन इन किए सभी लोग क्या देख सकते हैं', 'आपका चुना हुआ नाम, अंक, और आपकी रिपोर्ट, टिप्पणियाँ व समाधान — फ़ोटो और नक्शे की जगह सहित। किसने पुष्टि की यह नहीं दिखता, सिर्फ़ संख्या दिखती है।'],
    ['हम क्या रखते हैं', 'आपका साइन-इन ईमेल, आपका चुना नाम और सेक्टर, और आपकी पोस्ट। ईमेल सिर्फ़ मॉडरेटर देख सकते हैं। रिपोर्ट करते या समाधान डालते समय आपकी जगह पढ़ी जाती है; सिर्फ़ पिन और दूरी सहेजी जाती है।'],
    ['यह कहाँ रहता है', 'हमारे होस्टिंग और डेटाबेस प्रदाताओं के पास। नक्शा OpenStreetMap से आता है, जिसे नक्शा खुलने पर आपका इंटरनेट पता दिखता है। फ़ॉन्ट Google से आते हैं।'],
    ['कृपया ऐसा न करें', 'जहाँ तक हो सके चेहरे, गाड़ी के नंबर या निजी घर न दिखाएँ। झूठी, अपमानजनक या राजनीतिक सामग्री न डालें और किसी व्यक्ति का नाम लेकर दोष न दें। मॉडरेटर ऐसी पोस्ट छिपा सकते हैं और खाता ब्लॉक कर सकते हैं।'],
    ['खाता छोड़ना', '“मैं” टैब से कभी भी खाता हटा सकते हैं। नाम, ईमेल, अंक और वोट हट जाते हैं। रिपोर्ट और फ़ोटो बिना नाम के रहती हैं। ब्लॉक किए खाते का ईमेल बदले हुए रूप में रखा जाता है ताकि वह वापस न आ सके।'],
    ['उम्र', 'खाते के लिए आपकी उम्र 18 वर्ष या अधिक होनी चाहिए।'],
  ],
};

export const Legal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t, lang } = useT();
  return (
    <Sheet title={t('legal')} onClose={onClose} z={70}>
      <div className="space-y-5 p-5">
        {TEXT[lang].map(([h, s]) => (
          <section key={h}>
            <h3 className="text-[15px] font-bold">{h}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">{s}</p>
          </section>
        ))}
        {CONTACT && <a href={`mailto:${CONTACT}`} className="block text-sm font-semibold text-brand-700 underline">{CONTACT}</a>}
      </div>
    </Sheet>
  );
};
