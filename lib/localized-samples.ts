import type { EventItem, Occasion } from './types';

export type LocalizedSample = {
  names: string[];
  parents?: string[];
  venue: { name: string; address: string; mapQuery: string };
  events: EventItem[];
  closingLine: string;
};

type SampleTable = Record<Occasion, LocalizedSample>;

const EN_SAMPLES: SampleTable = {
  wedding: {
    names: ['Aarav', 'Ananya'],
    parents: ['Mr. Ashok & Mrs. Kavita Sharma', 'Mr. Vikram & Mrs. Meera Mehta'],
    venue: { name: 'Raj Vilas Palace', address: 'Amer Road, Jaipur', mapQuery: 'Raj Vilas Palace Jaipur' },
    events: [{ name: 'The Wedding', when: 'Fri, 12 Feb, 7:30 PM', where: 'Raj Vilas Palace', dressCode: 'Festive Traditional' }],
    closingLine: 'With love & blessings',
  },
  engagement: {
    names: ['Rohan', 'Meera'],
    venue: { name: 'The Taj West End', address: 'Race Course Road, Bengaluru', mapQuery: 'Taj West End Bengaluru' },
    events: [{ name: 'Ring Ceremony', when: 'Fri, 12 Feb, 7:30 PM', where: 'The Taj West End', dressCode: 'Indo-Western' }],
    closingLine: 'With love & blessings',
  },
  anniversary: {
    names: ['Rajesh', 'Sunita'],
    venue: { name: 'The Orchid Banquet', address: 'Jayanagar, Bengaluru', mapQuery: 'Jayanagar Bengaluru' },
    events: [{ name: 'Anniversary Dinner', when: 'Fri, 12 Feb, 7:30 PM', where: 'The Orchid Banquet', dressCode: 'Festive Formal' }],
    closingLine: 'With love, family & friends',
  },
  birthday: {
    names: ['Kabir'],
    venue: { name: 'Little Stars Play Hall', address: 'Indiranagar, Bengaluru', mapQuery: 'Indiranagar Bengaluru' },
    events: [{ name: 'Birthday Party', when: 'Fri, 12 Feb, 5:00 PM', where: 'Little Stars Play Hall', dressCode: 'Bright & Playful' }],
    closingLine: 'With love, Mom & Dad',
  },
  housewarming: {
    names: ['The Sharma Family'],
    venue: { name: 'Shanti Niwas, Villa 14', address: 'Whitefield, Bengaluru', mapQuery: 'Whitefield Bengaluru' },
    events: [{ name: 'Griha Pravesh Pooja', when: 'Fri, 12 Feb, 10:30 AM', where: 'Shanti Niwas, Villa 14', dressCode: 'Traditional Festive' }],
    closingLine: 'With warmth & gratitude',
  },
  celebration: {
    names: ['Vikram & Family'],
    venue: { name: 'Lotus Courtyard Hall', address: 'Koramangala, Bengaluru', mapQuery: 'Koramangala Bengaluru' },
    events: [{ name: 'Celebration', when: 'Fri, 12 Feb, 6:30 PM', where: 'Lotus Courtyard Hall', dressCode: 'Festive Attire' }],
    closingLine: 'With love & blessings',
  },
};

const HI_SAMPLES: SampleTable = {
  wedding: {
    names: ['आरव', 'अनन्या'],
    parents: ['श्री अशोक एवं श्रीमती कविता शर्मा', 'श्री विक्रम एवं श्रीमती मीरा मेहता'],
    venue: { name: 'राज विलास पैलेस', address: 'आमेर रोड, जयपुर', mapQuery: 'Raj Vilas Palace Jaipur' },
    events: [{ name: 'शुभ विवाह', when: 'शुक्रवार, 12 फ़रवरी, शाम 7:30 बजे', where: 'राज विलास पैलेस', dressCode: 'पारंपरिक परिधान' }],
    closingLine: 'सस्नेह, शर्मा एवं मेहता परिवार',
  },
  engagement: {
    names: ['रोहन', 'मीरा'],
    venue: { name: 'द ताज वेस्ट एंड', address: 'रेस कोर्स रोड, बेंगलुरु', mapQuery: 'Taj West End Bengaluru' },
    events: [{ name: 'सगाई समारोह', when: 'शुक्रवार, 12 फ़रवरी, शाम 7:30 बजे', where: 'द ताज वेस्ट एंड', dressCode: 'इंडो-वेस्टर्न' }],
    closingLine: 'सस्नेह, सपरिवार',
  },
  anniversary: {
    names: ['राजेश', 'सुनीता'],
    venue: { name: 'द ऑर्किड बैंक्वेट', address: 'जयनगर, बेंगलुरु', mapQuery: 'Jayanagar Bengaluru' },
    events: [{ name: 'वर्षगांठ रात्रिभोज', when: 'शुक्रवार, 12 फ़रवरी, शाम 7:30 बजे', where: 'द ऑर्किड बैंक्वेट', dressCode: 'उत्सव परिधान' }],
    closingLine: 'सस्नेह, परिवार एवं मित्रगण',
  },
  birthday: {
    names: ['कबीर'],
    venue: { name: 'लिटिल स्टार्स प्ले हॉल', address: 'इंदिरानगर, बेंगलुरु', mapQuery: 'Indiranagar Bengaluru' },
    events: [{ name: 'जन्मदिन समारोह', when: 'शुक्रवार, 12 फ़रवरी, शाम 5:00 बजे', where: 'लिटिल स्टार्स प्ले हॉल', dressCode: 'रंग-बिरंगे परिधान' }],
    closingLine: 'सस्नेह, मम्मी और पापा',
  },
  housewarming: {
    names: ['शर्मा परिवार'],
    venue: { name: 'शांति निवास, विला 14', address: 'व्हाइटफील्ड, बेंगलुरु', mapQuery: 'Whitefield Bengaluru' },
    events: [{ name: 'गृह प्रवेश पूजन', when: 'शुक्रवार, 12 फ़रवरी, सुबह 10:30 बजे', where: 'शांति निवास, विला 14', dressCode: 'पारंपरिक परिधान' }],
    closingLine: 'सस्नेह एवं आभार सहित',
  },
  celebration: {
    names: ['विक्रम एवं परिवार'],
    venue: { name: 'लोटस कोर्टयार्ड हॉल', address: 'कोरमंगला, बेंगलुरु', mapQuery: 'Koramangala Bengaluru' },
    events: [{ name: 'उत्सव समारोह', when: 'शुक्रवार, 12 फ़रवरी, शाम 6:30 बजे', where: 'लोटस कोर्टयार्ड हॉल', dressCode: 'उत्सव परिधान' }],
    closingLine: 'सस्नेह एवं आशीर्वाद सहित',
  },
};

const KN_SAMPLES: SampleTable = {
  wedding: {
    names: ['ಆರವ್', 'ಅನನ್ಯಾ'],
    parents: ['ಶ್ರೀ ಅಶೋಕ್ ಮತ್ತು ಶ್ರೀಮತಿ ಕವಿತಾ ಶರ್ಮಾ', 'ಶ್ರೀ ವಿಕ್ರಮ್ ಮತ್ತು ಶ್ರೀಮತಿ ಮೀರಾ ಮೆಹ್ತಾ'],
    venue: { name: 'ರಾಜ್ ವಿಲಾಸ್ ಪ್ಯಾಲೇಸ್', address: 'ಜಯನಗರ, ಬೆಂಗಳೂರು', mapQuery: 'Jayanagar Bengaluru' },
    events: [{ name: 'ಶುಭ ವಿವಾಹ', when: 'ಶುಕ್ರವಾರ, 12 ಫೆಬ್ರವರಿ, ಸಂಜೆ 7:30', where: 'ರಾಜ್ ವಿಲಾಸ್ ಪ್ಯಾಲೇಸ್', dressCode: 'ಸಾಂಪ್ರದಾಯಿಕ ಉಡುಗೆ' }],
    closingLine: 'ಪ್ರೀತಿ ಮತ್ತು ಆಶೀರ್ವಾದಗಳೊಂದಿಗೆ',
  },
  engagement: {
    names: ['ರೋಹನ್', 'ಮೀರಾ'],
    venue: { name: 'ತಾಜ್ ವೆಸ್ಟ್ ಎಂಡ್', address: 'ರೇಸ್ ಕೋರ್ಸ್ ರಸ್ತೆ, ಬೆಂಗಳೂರು', mapQuery: 'Taj West End Bengaluru' },
    events: [{ name: 'ನಿಶ್ಚಿತಾರ್ಥ ಸಮಾರಂಭ', when: 'ಶುಕ್ರವಾರ, 12 ಫೆಬ್ರವರಿ, ಸಂಜೆ 7:30', where: 'ತಾಜ್ ವೆಸ್ಟ್ ಎಂಡ್', dressCode: 'ಸಾಂಪ್ರದಾಯಿಕ ಉಡುಗೆ' }],
    closingLine: 'ಪ್ರೀತಿ ಮತ್ತು ಆಶೀರ್ವಾದಗಳೊಂದಿಗೆ',
  },
  anniversary: {
    names: ['ರಾಜೇಶ್', 'ಸುನೀತಾ'],
    venue: { name: 'ಆರ್ಕಿಡ್ ಬ್ಯಾಂಕ್ವೆಟ್', address: 'ಜಯನಗರ, ಬೆಂಗಳೂರು', mapQuery: 'Jayanagar Bengaluru' },
    events: [{ name: 'ವಾರ್ಷಿಕೋತ್ಸವ ಭೋಜನ', when: 'ಶುಕ್ರವಾರ, 12 ಫೆಬ್ರವರಿ, ಸಂಜೆ 7:30', where: 'ಆರ್ಕಿಡ್ ಬ್ಯಾಂಕ್ವೆಟ್', dressCode: 'ಉತ್ಸವ ಉಡುಗೆ' }],
    closingLine: 'ಪ್ರೀತಿಯಿಂದ, ಕುಟುಂಬಸ್ಥರು',
  },
  birthday: {
    names: ['ಕಬೀರ್'],
    venue: { name: 'ಲಿಟಲ್ ಸ್ಟಾರ್ಸ್ ಹಾಲ್', address: 'ಇಂದಿರಾನಗರ, ಬೆಂಗಳೂರು', mapQuery: 'Indiranagar Bengaluru' },
    events: [{ name: 'ಹುಟ್ಟುಹಬ್ಬದ ಸಂಭ್ರಮ', when: 'ಶುಕ್ರವಾರ, 12 ಫೆಬ್ರವರಿ, ಸಂಜೆ 5:00', where: 'ಲಿಟಲ್ ಸ್ಟಾರ್ಸ್ ಹಾಲ್', dressCode: 'ಬಣ್ಣಬಣ್ಣದ ಉಡುಗೆ' }],
    closingLine: 'ಪ್ರೀತಿಯಿಂದ, ಅಮ್ಮ ಮತ್ತು ಅಪ್ಪ',
  },
  housewarming: {
    names: ['ಶರ್ಮಾ ಕುಟುಂಬ'],
    venue: { name: 'ಶಾಂತಿ ನಿವಾಸ, ವಿಲ್ಲಾ 14', address: 'ವೈಟ್‌ಫೀಲ್ಡ್, ಬೆಂಗಳೂರು', mapQuery: 'Whitefield Bengaluru' },
    events: [{ name: 'ಗೃಹಪ್ರವೇಶ ಪೂಜೆ', when: 'ಶುಕ್ರವಾರ, 12 ಫೆಬ್ರವರಿ, ಬೆಳಿಗ್ಗೆ 10:30', where: 'ಶಾಂತಿ ನಿವಾಸ, ವಿಲ್ಲಾ 14', dressCode: 'ಸಾಂಪ್ರದಾಯಿಕ ಉಡುಗೆ' }],
    closingLine: 'ಆತ್ಮೀಯ ಸ್ವಾಗತದೊಂದಿಗೆ',
  },
  celebration: {
    names: ['ವಿಕ್ರಮ್ ಮತ್ತು ಕುಟುಂಬ'],
    venue: { name: 'ಲೋಟಸ್ ಹಾಲ್', address: 'ಕೋರಮಂಗಲ, ಬೆಂಗಳೂರು', mapQuery: 'Koramangala Bengaluru' },
    events: [{ name: 'ಸಂಭ್ರಮಾಚರಣೆ', when: 'ಶುಕ್ರವಾರ, 12 ಫೆಬ್ರವರಿ, ಸಂಜೆ 6:30', where: 'ಲೋಟಸ್ ಹಾಲ್', dressCode: 'ಉತ್ಸವ ಉಡುಗೆ' }],
    closingLine: 'ಪ್ರೀತಿ ಮತ್ತು ಆಶೀರ್ವಾದಗಳೊಂದಿಗೆ',
  },
};

const TA_SAMPLES: SampleTable = {
  wedding: {
    names: ['ஆரவ்', 'அனன்யா'],
    parents: ['திரு. அசோக் & திருமதி. கவிதா சர்மா', 'திரு. விக்ரம் & திருமதி. மீரா மேத்தா'],
    venue: { name: 'ராஜ் விலாஸ் மஹால்', address: 'அடையாறு, சென்னை', mapQuery: 'Adyar Chennai' },
    events: [{ name: 'திருமண முகூர்த்தம்', when: 'வெள்ளி, 12 பிப்ரவரி, மாலை 7:30', where: 'ராஜ் விலாஸ் மஹால்', dressCode: 'பாரம்பரிய உடை' }],
    closingLine: 'அன்புடன் குடும்பத்தினர்',
  },
  engagement: {
    names: ['ரோஹன்', 'மீரா'],
    venue: { name: 'தாஜ் கோரமண்டல்', address: 'நுங்கம்பாக்கம், சென்னை', mapQuery: 'Taj Coromandel Chennai' },
    events: [{ name: 'நிச்சயதார்த்தம்', when: 'வெள்ளி, 12 பிப்ரவரி, மாலை 7:30', where: 'தாஜ் கோரமண்டல்', dressCode: 'பாரம்பரிய உடை' }],
    closingLine: 'அன்புடன் குடும்பத்தினர்',
  },
  anniversary: {
    names: ['ராஜேஷ்', 'சுனிதா'],
    venue: { name: 'ஆர்க்கிட் மஹால்', address: 'அண்ணா நகர், சென்னை', mapQuery: 'Anna Nagar Chennai' },
    events: [{ name: 'திருமண நாள் விழா', when: 'வெள்ளி, 12 பிப்ரவரி, மாலை 7:30', where: 'ஆர்க்கிட் மஹால்', dressCode: 'விழா உடை' }],
    closingLine: 'அன்புடன் குடும்பத்தினர்',
  },
  birthday: {
    names: ['கபீர்'],
    venue: { name: 'லிட்டில் ஸ்டார்ஸ் ஹால்', address: 'வேளச்சேரி, சென்னை', mapQuery: 'Velachery Chennai' },
    events: [{ name: 'பிறந்தநாள் விழா', when: 'வெள்ளி, 12 பிப்ரவரி, மாலை 5:00', where: 'லிட்டில் ஸ்டார்ஸ் ஹால்', dressCode: 'வண்ணமயமான உடை' }],
    closingLine: 'அன்புடன் அம்மா & அப்பா',
  },
  housewarming: {
    names: ['சர்மா குடும்பத்தினர்'],
    venue: { name: 'சாந்தி நிவாஸ், வில்லா 14', address: 'ஓஎம்ஆர், சென்னை', mapQuery: 'OMR Chennai' },
    events: [{ name: 'கிரகப்பிரவேச பூஜை', when: 'வெள்ளி, 12 பிப்ரவரி, காலை 10:30', where: 'சாந்தி நிவாஸ், வில்லா 14', dressCode: 'பாரம்பரிய உடை' }],
    closingLine: 'நல்வரவுடன் குடும்பத்தினர்',
  },
  celebration: {
    names: ['விக்ரம் குடும்பத்தினர்'],
    venue: { name: 'லோட்டஸ் ஹால்', address: 'அடையாறு, சென்னை', mapQuery: 'Adyar Chennai' },
    events: [{ name: 'குடும்ப விழா', when: 'வெள்ளி, 12 பிப்ரவரி, மாலை 6:30', where: 'லோட்டஸ் ஹால்', dressCode: 'விழா உடை' }],
    closingLine: 'அன்புடன் குடும்பத்தினர்',
  },
};

const TE_SAMPLES: SampleTable = {
  wedding: {
    names: ['ఆరవ్', 'అనన్య'],
    parents: ['శ్రీ అశోక్ & శ్రీమతి కవిత శర్మ', 'శ్రీ విక్రమ్ & శ్రీమతి మీరా మెహతా'],
    venue: { name: 'రాజ్ విలాస్ ప్యాలెస్', address: 'జూబ్లీ హిల్స్, హైదరాబాద్', mapQuery: 'Jubilee Hills Hyderabad' },
    events: [{ name: 'శుభ వివాహం', when: 'శుక్రవారం, 12 ఫిబ్రవరి, రాత్రి 7:30', where: 'రాజ్ విలాస్ ప్యాలెస్', dressCode: 'సంప్రదాయ వస్త్రాలు' }],
    closingLine: 'ప్రేమ & ఆశీస్సులతో కుటుంబ సభ్యులు',
  },
  engagement: {
    names: ['రోహన్', 'మీరా'],
    venue: { name: 'తాజ్ కృష్ణ', address: 'బంజారా హిల్స్, హైదరాబాద్', mapQuery: 'Taj Krishna Hyderabad' },
    events: [{ name: 'నిశ్చితార్థ వేడుక', when: 'శుక్రవారం, 12 ఫిబ్రవరి, రాత్రి 7:30', where: 'తాజ్ కృష్ణ', dressCode: 'సంప్రదాయ వస్త్రాలు' }],
    closingLine: 'ప్రేమ & ఆశీస్సులతో',
  },
  anniversary: {
    names: ['రాజేష్', 'సునీత'],
    venue: { name: 'ఆర్కిడ్ బాంకెట్', address: 'మాదాపూర్, హైదరాబాద్', mapQuery: 'Madhapur Hyderabad' },
    events: [{ name: 'వార్షికోత్సవ విందు', when: 'శుక్రవారం, 12 ఫిబ్రవరి, రాత్రి 7:30', where: 'ఆర్కిడ్ బాంకెట్', dressCode: 'పండుగ వస్త్రాలు' }],
    closingLine: 'ప్రేమతో కుటుంబ సభ్యులు',
  },
  birthday: {
    names: ['కబీర్'],
    venue: { name: 'లిటిల్ స్టార్స్ హాల్', address: 'గచ్చిబౌలి, హైదరాబాద్', mapQuery: 'Gachibowli Hyderabad' },
    events: [{ name: 'పుట్టినరోజు వేడుక', when: 'శుక్రవారం, 12 ఫిబ్రవరి, సాయంత్రం 5:00', where: 'లిటిల్ స్టార్స్ హాల్', dressCode: 'రంగురంగుల దుస్తులు' }],
    closingLine: 'ప్రేమతో అమ్మానాన్న',
  },
  housewarming: {
    names: ['శర్మ కుటుంబం'],
    venue: { name: 'శాంతి నివాస్, విల్లా 14', address: 'కొండాపూర్, హైదరాబాద్', mapQuery: 'Kondapur Hyderabad' },
    events: [{ name: 'గృహప్రవేశ పూజ', when: 'శుక్రవారం, 12 ఫిబ్రవరి, ఉదయం 10:30', where: 'శాంతి నివాస్, విల్లా 14', dressCode: 'సంప్రదాయ వస్త్రాలు' }],
    closingLine: 'ఆత్మీయ ఆహ్వానంతో',
  },
  celebration: {
    names: ['విక్రమ్ & కుటుంబం'],
    venue: { name: 'లోటస్ హాల్', address: 'జూబ్లీ హిల్స్, హైదరాబాద్', mapQuery: 'Jubilee Hills Hyderabad' },
    events: [{ name: 'వేడుక', when: 'శుక్రవారం, 12 ఫిబ్రవరి, సాయంత్రం 6:30', where: 'లోటస్ హాల్', dressCode: 'పండుగ వస్త్రాలు' }],
    closingLine: 'ప్రేమ & ఆశీస్సులతో',
  },
};

const MR_SAMPLES: SampleTable = {
  ...HI_SAMPLES,
  wedding: {
    names: ['आरव', 'अनन्या'],
    parents: ['श्री अशोक व सौ. कविता शर्मा', 'श्री विक्रम व सौ. मीरा मेहता'],
    venue: { name: 'राज विलास पॅलेस', address: 'कोरेगाव पार्क, पुणे', mapQuery: 'Koregaon Park Pune' },
    events: [{ name: 'शुभमंगल विवाह', when: 'शुक्रवार, 12 फेब्रुवारी, संध्या. 7:30 वा.', where: 'राज विलास पॅलेस', dressCode: 'पारंपरिक पोशाख' }],
    closingLine: 'स्नेहांकित, शर्मा व मेहता परिवार',
  },
};

const SAMPLE_BY_LANG: Record<string, SampleTable> = {
  en: EN_SAMPLES,
  hi: HI_SAMPLES,
  kn: KN_SAMPLES,
  ta: TA_SAMPLES,
  te: TE_SAMPLES,
  mr: MR_SAMPLES,
};

export function getLocalizedSample(occasion: Occasion, language: string): LocalizedSample {
  const base = (language || 'en').toLowerCase().split('-')[0];
  const table = SAMPLE_BY_LANG[base] ?? EN_SAMPLES;
  return table[occasion] ?? EN_SAMPLES[occasion];
}

/** Returns true if a string matches any built-in sample default across all languages (so switching language can safely replace it). */
export function isDefaultSampleValue(value: string | undefined, extractor: (s: LocalizedSample) => string[]): boolean {
  const v = (value ?? '').trim();
  if (!v) return true;
  for (const table of Object.values(SAMPLE_BY_LANG)) {
    for (const sample of Object.values(table)) {
      if (extractor(sample).some((candidate) => candidate.trim() === v)) return true;
    }
  }
  return false;
}
