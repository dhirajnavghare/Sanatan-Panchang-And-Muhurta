export interface VratKathaRecord {
  id: string;
  title: string;
  titleDevanagari: string;
  deity: string;
  deityDevanagari: string;
  tithi: string;
  tithiDevanagari: string;
  frequency: string;
  frequencyHi?: string;
  significance: string;
  significanceHi?: string;
  pujaVidhiSteps: string[];
  pujaVidhiStepsEn?: string[];
  fastingRules: {
    allowed: string[];
    prohibited: string[];
  };
  fastingRulesEn?: {
    allowed: string[];
    prohibited: string[];
  };
  paranaTimingGuidance: string;
  paranaTimingGuidanceEn?: string;
  sacredKathaText: string;
  sacredKathaTextEn?: string;
  sacredAartiText: string;
}

export const VRAT_KATHAS_DATABASE: VratKathaRecord[] = [
  {
    id: 'ekadashi-vrat',
    title: 'Ekadashi Vrat',
    titleDevanagari: 'एकादशी व्रत एवं पारण विधि',
    deity: 'Lord Vishnu',
    deityDevanagari: 'भगवान श्रीहरि विष्णु',
    tithi: 'Shukla & Krishna Ekadashi',
    tithiDevanagari: 'शुक्ल व कृष्ण एकादशी तिथि',
    frequency: 'Twice every lunar month (24 in a year)',
    frequencyHi: 'प्रत्येक चान्द्र मास में दो बार (वर्ष में २४)',
    significance:
      'Padma Purana and Bhagavata Purana revere Ekadashi as the supreme spiritual fast that burns lifetimes of karmas, purifies subtle senses, and secures spiritual liberation (Moksha).',
    significanceHi:
      'पद्म पुराण एवं श्रीमद्भागवत महापुराण में एकादशी को सर्वपापहारी महाव्रत कहा गया है, जो मन-इन्द्रियों को शुद्ध कर मोक्ष प्रदान करता है।',
    pujaVidhiSteps: [
      'प्रातःकाल ब्रह्म मुहूर्त में उठकर गंगाजल युक्त जल से स्नान करें और पीले वस्त्र धारण करें।',
      'भगवान श्री हरि विष्णु एवं माँ लक्ष्मी की प्रतिमा के समक्ष दीप प्रज्वलित कर व्रत का संकल्प लें।',
      'पंचामृत (दूध, दही, घी, शहद, गंगाजल) से भगवान का अभिषेक करें।',
      'तुलसी पत्र, पीले पुष्प, पीला चन्दन, एवं ऋतुफल अर्पित करें। (स्मरण रहे, एकादशी के दिन तुलसी दल नहीं तोड़ना चाहिए, एक दिन पूर्व ही तोड़ लें)।',
      'विष्णु सहस्रनाम अथवा "ॐ नमो भगवते वासुदेवाय" महामंत्र का कम से कम १०८ बार जप करें।',
      'सायंकाल आरती करें, एकादशी माहात्म्य कथा सुनें, और रात्रि में यथासंभव जागरण व नाम-संकीर्तन करें।',
    ],
    pujaVidhiStepsEn: [
      'Wake up during Brahma Muhurta, bathe with holy water (mixed with Gangajal), and wear clean yellow attire.',
      'Light a ghee lamp before Lord Sri Hari Vishnu and Maa Lakshmi and take the solemn Sankalpa to observe the fast.',
      'Perform Abhishekam with Panchamrita (milk, curd, ghee, honey, holy water).',
      'Offer Tulsi leaves, yellow flowers, sandalwood paste, and seasonal fruits. (Pluck Tulsi leaves a day prior; avoid plucking on Ekadashi.)',
      'Recite Vishnu Sahasranama or chant "Om Namo Bhagavate Vasudevaya" at least 108 times.',
      'Perform evening Aarti, read or listen to the Ekadashi Mahatmya story, and engage in night kirtan.',
    ],
    fastingRules: {
      allowed: [
        'फलाहार (सेब, केला, अनार, पपीता)',
        'कुट्टू का आटा, सिंघाड़े का आटा, साबूदाना',
        'सेंधा नमक, काली मिर्च, अदरक, जीरा',
        'दूध, दही, पनीर, मक्खन, शुद्ध देशी घी',
        'सूखे मेवे (बादाम, काजू, किशमिश, मखाना)',
      ],
      prohibited: [
        'चावल का सेवन पूर्णतः वर्जित है।',
        'गेहूं, दालें, बाजरा, मक्का, बेसन, सूजी (अन्न वर्जित)',
        'लहसुन, प्याज, मसूर दाल, बैंगन, तामसिक भोजन',
        'क्रोध, असत्य भाषण, कटु वचन, एवं दिन में सोना',
      ],
    },
    fastingRulesEn: {
      allowed: [
        'Fresh fruits (apple, banana, pomegranate, papaya)',
        'Buckwheat (Kuttu) flour, water chestnut flour, Sabudana',
        'Rock salt (Sendha Namak), black pepper, ginger, cumin',
        'Milk, curd, paneer, butter, pure cow ghee',
        'Dry fruits and nuts (almonds, cashews, raisins, foxnuts)',
      ],
      prohibited: [
        'All rice varieties are strictly prohibited.',
        'Wheat, lentils, pulses, millet, corn, gram flour (all grains)',
        'Garlic, onion, masoor dal, eggplant, and tamasic foods',
        'Anger, harsh speech, falsehood, and sleeping during the day',
      ],
    },
    paranaTimingGuidance:
      'एकादशी व्रत का पारण द्वादशी तिथि समाप्त होने से पूर्व और सूर्योदय के बाद करना अनिवार्य है। हरिवासर (द्वादशी की प्रथम चौथाई) में कभी पारण न करें। पारण सदैव ब्राह्मण/कन्या को अन्न दान देकर तथा भगवान विष्णु को तुलसी दल व चरणामृत अर्पित करके ही करें।',
    paranaTimingGuidanceEn:
      'Break the Ekadashi fast (Parana) after sunrise on Dwadashi before Dwadashi ends. Never break the fast during Hari Vasara (the first quarter of Dwadashi). First offer Tulsi and Charanamrita to Lord Vishnu and donate food to the needy.',
    sacredKathaText: `सतयुग में मुर नामक एक बलशाली दैत्य ने देवताओं को पराजित कर स्वर्ग पर अधिकार कर लिया था। भगवान विष्णु ने उस दैत्य से सहस्रों वर्षों तक युद्ध किया। युद्ध के उपरांत भगवान बदरिकाश्रम की हेमवती गुफा में विश्राम करने लगे।

जब मुर दैत्य भगवान का वध करने के लिए गुफा में प्रविष्ट हुआ, तब भगवान के दिव्य तेज से एक परम सुन्दरी कन्या उत्पन्न हुई। उस कन्या ने अपने हुंकार मात्र से मुर दैत्य को भस्म कर दिया। 

भगवान विष्णु ने प्रसन्न होकर उस कन्या से वरदान मांगने को कहा। उस दिव्य शक्ति ने प्रार्थना की: "हे प्रभु! जो भी प्राणी मेरे प्राकट्य के दिन आपका और मेरा व्रत करेगा, उसके समस्त पाप नष्ट हों और उसे आपका परम पद प्राप्त हो।" भगवान ने उसका नाम 'एकादशी' रखा और घोषणा की कि यह तिथि मुझे समस्त तिथियों में सर्वाधिक प्रिय होगी।`,
    sacredKathaTextEn: `In Satya Yuga, a mighty demon named Mura defeated the Devas and seized heaven. Lord Vishnu fought him for a thousand celestial years and afterward rested inside the Hemavati cave at Badarikashrama.

When Mura crept into the cave intending to strike the sleeping Lord, a radiant divine maiden manifested from Lord Vishnu's transcendental effulgence and reduced the demon to ashes with a mere roar.

Pleased by Her valor, Lord Vishnu asked Her to choose a boon. She prayed: "O Lord, may anyone who fasts in devotion on this day of my appearance have all past karmic sins dissolved and attain Your supreme abode." Naming Her 'Ekadashi', Lord Vishnu proclaimed this eleventh lunar day dearest to Him of all Tithis.`,
    sacredAartiText: `ॐ जय जगदीश हरे, स्वामी जय जगदीश हरे।
भक्त जनों के संकट, दास जनों के संकट, क्षण में दूर करे॥
जो ध्यावे फल पावे, दुःख बिनसे मन का।
सुख सम्पति घर आवे, कष्ट मिटे तन का॥ ॐ जय जगदीश हरे॥`,
  },
  {
    id: 'pradosh-vrat',
    title: 'Pradosh Vrat',
    titleDevanagari: 'प्रदोष व्रत एवं शिव पूजा विधि',
    deity: 'Lord Shiva',
    deityDevanagari: 'भगवान देवाधिदेव महादेव',
    tithi: 'Trayodashi of Shukla & Krishna Paksha',
    tithiDevanagari: 'शुक्ल व कृष्ण पक्ष त्रयोदशी तिथि',
    frequency: 'Twice a month, during twilight (Pradosha-kala)',
    frequencyHi: 'मास में दो बार, सन्ध्या प्रदोष काल में',
    significance:
      'Skanda Purana states that during Pradosh-kala (sunset to 72 minutes after), Lord Shiva dances with Goddess Parvati on Mount Kailash. Worshipping Him in this twilight window resolves debt, illnesses, and graha doshas.',
    significanceHi:
      'स्कन्द पुराण के अनुसार सूर्यास्त के समय प्रदोष काल में भगवान शिव माँ पार्वती सहित कैलाश पर आनन्द ताण्डव करते हैं। इस समय शिव पूजन से ऋण, रोग व ग्रह बाधा का शमन होता है।',
    pujaVidhiSteps: [
      'सूर्यास्त से ४५ मिनट पूर्व स्नान कर श्वेत अथवा हल्के रंग के स्वच्छ वस्त्र धारण करें।',
      'उत्तर अथवा पूर्व दिशा की ओर मुख करके शिवलिंग के समक्ष बैठकर घी का दीपक प्रज्वलित करें।',
      'गंगाजल, पंचामृत, एवं शुद्ध जल से शिवलिंग का अभिषेक करें।',
      'महादेव को प्रिय त्रिदल बेलपत्र (उलटा करके), धतूरा, आक के पुष्प, भस्म, एवं श्वेत चन्दन अर्पित करें।',
      'माँ पार्वती को लाल चुनरी, सिन्दूर, एवं अक्षत समर्पित करें।',
      '"ॐ नमः शिवाय" मंत्र का शांत चित्त से १०८ बार जप करें तथा महामृत्युंजय मंत्र का पाठ करें।',
      'प्रदोष काल की विशेष शिव आरती करें और फलाहार ग्रहण करें।',
    ],
    pujaVidhiStepsEn: [
      'Bathe 45 minutes before sunset and wear clean white or light-colored traditional attire.',
      'Sit facing North or East before a Shiva Lingam and light a pure ghee lamp.',
      'Perform Abhishekam with Gangajal, Panchamrita, and fresh pure water.',
      'Offer fresh three-leaf Bilva (Belpatra), dhatura, arka flowers, sacred ash (Bhasma), and white sandalwood paste.',
      'Offer red chunari, vermilion, and unbroken rice (Akshat) to Goddess Parvati.',
      'Chant "Om Namah Shivaya" 108 times with serene focus alongside the Maha Mrityunjaya Mantra.',
      'Conclude with twilight Shiva Aarti and partake sattvic fruits or light food.',
    ],
    fastingRules: {
      allowed: [
        'दिनभर निराहार अथवा केवल जलाहार/फलाहार।',
        'सायंकाल शिव पूजा व आरती के उपरांत दूध, फल, एवं फलाहारी भोजन ग्रहण किया जा सकता है।',
      ],
      prohibited: [
        'अन्न, नमक, तामसिक भोजन (प्याज, लहसुन), और दिन में शयन।',
      ],
    },
    fastingRulesEn: {
      allowed: [
        'Remain without solid food or take water/fruits during daytime.',
        'After evening Shiva Puja and Aarti, take milk, fruits, and sattvic falahari meals.',
      ],
      prohibited: [
        'Grains, table salt, tamasic food (onion, garlic), and daytime sleeping.',
      ],
    },
    paranaTimingGuidance:
      'प्रदोष व्रत में संध्याकाल की मुख्य पूजा और आरती पूर्ण होने के उपरांत मीठा अथवा सेंधा नमक युक्त फलाहार लिया जा सकता है। पूर्ण पारण अगले दिन प्रातः चतुर्दशी तिथि के सूर्योदय पर किया जाता है।',
    paranaTimingGuidanceEn:
      'In Pradosh Vrat, light sweet or rock-salt fruit meals may be taken after completing evening twilight Shiva Puja and Aarti. Full grain Parana is observed the next morning after sunrise.',
    sacredKathaText: `प्राचीन काल में एक दरिद्र ब्राह्मणी अपने पुत्र के साथ भिक्षा मांगकर जीवन यापन करती थी। मार्ग में उसे विदर्भ देश का एक अनाथ राजकुमार मिला जिसके पिता का राज्य शत्रुओं ने छीन लिया था। ब्राह्मणी ने उस राजकुमार का भी अपने पुत्र के समान पालन किया।

एक दिन दोनों बालकों के साथ ब्राह्मणी शांडिल्य ऋषि के आश्रम पहुंची। ऋषि ने उन्हें प्रदोष व्रत की महिमा बतलाई और व्रत करने की आज्ञा दी। 

राजकुमार और ब्राह्मणी ने विधिपूर्वक सोम प्रदोष व्रत किया। कुछ काल पश्चात गंधर्वराज की कन्या अंशुमती राजकुमार के धर्मपरायण स्वभाव पर मुग्ध हो गई और दोनों का विवाह हुआ। गंधर्वों की सहायता से राजकुमार ने अपने पैतृक राज्य पर पुनः विजय प्राप्त की और ब्राह्मणी के पुत्र को अपना प्रधानमंत्री बनाया। यह सब प्रदोष व्रत के दिव्य प्रभाव से संभव हुआ।`,
    sacredKathaTextEn: `In ancient times, a destitute Brahmin widow sustained herself and her son through alms. On her way one day, she met Dharmagupta, a displaced young prince of Vidarbha whose father's kingdom had been usurped by enemies. Moving with compassion, she raised the prince alongside her own son.

One day, she visited the hermitage of Sage Shandilya with both boys. The sage revealed the sacred glory of Pradosh Vrat and initiated them into worshipping Lord Shiva during evening twilight.

Both boys observed Som-Pradosh Vrat with deep devotion. In time, the noble prince earned the hand of Princess Anshumati and, aided by heavenly allies, reclaimed his ancestral kingdom, appointing the Brahmin widow's son as his trusted minister — all by the grace of Lord Shiva on Pradosh Vrat.`,
    sacredAartiText: `जय शिव ओंकारा, ॐ जय शिव ओंकारा।
ब्रह्मा, विष्णु, सदाशिव, अर्द्धांगी धारा॥ ॐ जय शिव ओंकारा॥
एकानन चतुरानन पंचानन राजे।
हंसासन गरुड़ासन वृषवाहन साजे॥ ॐ जय शिव ओंकारा॥`,
  },
  {
    id: 'satyanarayan-vrat',
    title: 'Shri Satyanarayan Puja & Katha',
    titleDevanagari: 'श्री सत्यनारायण व्रत एवं पावन कथा',
    deity: 'Lord Satyanarayan',
    deityDevanagari: 'भगवान श्री सत्यनारायण',
    tithi: 'Purnima & Auspicious Occasions',
    tithiDevanagari: 'पूर्णिमा एवं मांगलिक अवसर',
    frequency: 'Monthly on Purnima or Sankranti / Griha Pravesh',
    frequencyHi: 'प्रत्येक पूर्णिमा, संक्रान्ति अथवा गृह-प्रवेश आदि शुभ अवसरों पर',
    significance:
      'Reva Khanda of Skanda Purana declares that worshipping the Truth (Satya) incarnated as Lord Narayana brings prosperity, domestic harmony, success in new ventures, and peace.',
    significanceHi:
      'स्कन्द पुराण के रेवा खण्ड में वर्णित है कि सत्यस्वरूप भगवान नारायण की कथा व पूजन से परिवार में सुख-शान्ति, समृद्धि एवं कार्य सिद्धि प्राप्त होती है।',
    pujaVidhiSteps: [
      'चौकी पर पीला अथवा लाल वस्त्र बिछाकर नवग्रह व कलश स्थापित करें।',
      'भगवान श्री सत्यनारायण की प्रतिमा अथवा चित्र स्थापित कर पंचामृत व गंगाजल से स्नान कराएं।',
      'तुलसी पत्र, पीले पुष्प, चन्दन, धूप, दीप व नैवेद्य अर्पित करें।',
      'सत्यनारायण का विशेष प्रसाद: भुने हुए गेहूं के आटे में चीनी/गुड़ मिलाकर पंजीरी (प्रसाद), केले, दूध, एवं तुलसी दल का मिश्रण तैयार करें।',
      'श्री सत्यनारायण की ५ अध्यायों वाली पावन कथा का सस्वर श्रवण करें।',
      'कथा उपरांत आरती करें, शंख ध्वनि करें, और सभी उपस्थित जनों में चरणामृत व पंजीरी प्रसाद वितरित करें।',
    ],
    pujaVidhiStepsEn: [
      'Spread a clean yellow or red cloth on a sacred altar and establish the Kalasha and Navagraha mandala.',
      'Place the image of Lord Satyanarayana and offer symbolic bathing with Panchamrita and Gangajal.',
      'Offer Tulsi leaves, yellow flowers, sandalwood paste, incense, lamp, and sacred naivedya.',
      'Prepare traditional Satyanarayan Prasad: panjiri (roasted whole wheat flour with jaggery/sugar), ripe bananas, milk, and Tulsi.',
      'Recite or listen attentively to all five chapters of the sacred Sri Satyanarayan Vrat Katha.',
      'Perform Aarti, sound the sacred conch (Shankh), and distribute Charanamrita and Prasad to everyone present.',
    ],
    fastingRules: {
      allowed: [
        'कथा व आरती पूर्ण होने के पश्चात पंजीरी महाप्रसाद एवं सात्विक भोजन।',
      ],
      prohibited: [
        'कथा से पूर्व अन्न ग्रहण करना वर्जित माना गया है।',
      ],
    },
    fastingRulesEn: {
      allowed: [
        'Partake sacred Panjiri Prasad and a pure sattvic meal once Katha and Aarti conclude.',
      ],
      prohibited: [
        'Eating cooked grains prior to completing the Puja and Katha.',
      ],
    },
    paranaTimingGuidance:
      'कथा, आरती एवं हवन (यदि किया गया हो) सम्पन्न होने के पश्चात श्री सत्यनारायण का पावन प्रसाद ग्रहण कर व्रत का समापन किया जाता है।',
    paranaTimingGuidanceEn:
      'The fast is gracefully concluded immediately after completing the five-chapter Katha, Aarti, and Havan (if performed), beginning with the consecrated Panjiri Prasad.',
    sacredKathaText: `नारद मुनि ने एक बार भूलोक में मानवों को अनेक प्रकार के कष्टों से पीड़ित देखा। वे दुखी होकर भगवान विष्णु के पास वैकुंठ पहुंचे और पूछा: "हे जगन्नाथ! भूलोक के प्राणी किस सरल उपाय से अपने कष्टों से मुक्ति पा सकते हैं?"

भगवान नारायण ने मुस्कुराकर कहा: "हे नारद! सत्यनारायण व्रत का अनुष्ठान करने से मनुष्य इस लोक में समस्त सुख भोगकर अंत में मोक्ष को प्राप्त होता है। यह व्रत कलिकाल में सर्वाधिक फलदायी है।"

भगवान ने बताया कि काशी में एक निर्धन शतानंद ब्राह्मण रहता था। उसने भगवान के आदेशानुसार श्रद्धापूर्वक यह व्रत किया और अपार धन, शांति व सम्मान प्राप्त किया। इसी प्रकार एक काष्ठ-विक्रेता (लकड़हारा), साधु वैश्य, और राजा तुंगध्वज ने भी इस व्रत के प्रभाव से अपने खोए हुए सुख और राज्य को पुनः प्राप्त किया।`,
    sacredKathaTextEn: `Seeing humanity afflicted by suffering, Sage Narada traveled to Vaikuntha and asked Lord Vishnu: "O Lord of the Universe, what simple devotion can free earthly beings from sorrow?"

Lord Narayana smiled and replied: "Dear Narada, observing the Sri Satyanarayan Vrat in devotion grants peace and fulfillment on Earth and liberation hereafter — especially swift in Kali Yuga."

He narrated how the humble Brahmin Shatananda of Kashi, a poor woodcutter, a merchant, and King Tungadhwaja each experienced abundance, restored harmony, and spiritual grace through sincere adherence to truth and sharing Satyanarayan Prasad.`,
    sacredAartiText: `जय लक्ष्मीरमणा, श्री जय लक्ष्मीरमणा।
सत्यनारायण स्वामी, जन-पातक-हरणा॥ ॐ जय लक्ष्मीरमणा॥
रत्नजड़ित सिंहासन, अद्भुत छवि राजे।
नारद करत निराजन, घंटा ध्वनि बाजे॥ ॐ जय लक्ष्मीरमणा॥`,
  },
];
