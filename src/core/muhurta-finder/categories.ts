import { MuhurtaCategoryMeta, MuhurtaCategoryId } from './types';

export const MUHURTA_CATEGORIES: MuhurtaCategoryMeta[] = [
  {
    id: 'griha_pravesh',
    title: 'Griha Pravesh',
    titleDevanagari: 'गृह प्रवेश',
    icon: '🏠',
    description: 'Auspicious entry into a newly constructed, purchased, or renovated home.',
    descriptionHi: 'नवनिर्मित, क्रय किए गए अथवा नवीनीकृत घर में मंगल प्रवेश का शुभ मुहूर्त।',
    traditionalReference: 'Muhurta Chintamani, Griha Pravesh Prakarana',
    traditionalReferenceHi: 'मुहूर्तचिन्तामणि — गृहप्रवेश प्रकरण',
  },
  {
    id: 'vivaha',
    title: 'Vivaha / Marriage',
    titleDevanagari: 'विवाह संस्कार',
    icon: '💍',
    description: 'Vedic marriage ceremony and sacred bond establishment.',
    descriptionHi: 'पावन वैदिक पाणिग्रहण संस्कार एवं शुभ विवाह लग्न विचार।',
    traditionalReference: 'Muhurta Ganapati & Brihat Samhita, Vivaha Adhyaya',
    traditionalReferenceHi: 'मुहूर्तगणपति एवं बृहत्संहिता — विवाह अध्याय',
  },
  {
    id: 'vehicle_purchase',
    title: 'Vehicle Purchase',
    titleDevanagari: 'वाहन क्रय',
    icon: '🚗',
    description: 'Buying a two-wheeler, four-wheeler, or commercial vehicle for longevity and safety.',
    descriptionHi: 'नया दोपहिया, चारपहिया या व्यावसायिक वाहन लेने का सुरक्षित व शुभ मुहूर्त।',
    traditionalReference: 'Kalaprakasika, Yana-Vahana Adhyaya',
    traditionalReferenceHi: 'कालप्रकाशिका — यान-वाहन अध्याय',
  },
  {
    id: 'business_start',
    title: 'Business & Shop Opening',
    titleDevanagari: 'व्यापार एवं प्रतिष्ठान आरम्भ',
    icon: '🏢',
    description: 'Starting a new venture, opening an office, shop, or signing major partnerships.',
    descriptionHi: 'नया व्यापार, दुकान, कार्यालय शुभारम्भ अथवा साझेदारी आरम्भ हेतु मुहूर्त।',
    traditionalReference: 'Muhurta Chintamani, Vyapararambha',
    traditionalReferenceHi: 'मुहूर्तचिन्तामणि — व्यापारारम्भ प्रकरण',
  },
  {
    id: 'property_purchase',
    title: 'Property & Registry',
    titleDevanagari: 'भूमि एवं सम्पत्ति रजिस्ट्री',
    icon: '📜',
    description: 'Buying land, registering property, or signing deeds for long-term stability.',
    descriptionHi: 'भूमि, प्लॉट, मकान क्रय तथा स्थिर रजिस्ट्री हस्ताक्षर का शुभ काल।',
    traditionalReference: 'Muhurta Dipika, Bhumi-Sampatti Prakarana',
    traditionalReferenceHi: 'मुहूर्तदीपिका — भूमि-सम्पत्ति प्रकरण',
  },
  {
    id: 'gold_purchase',
    title: 'Gold & Assets Buying',
    titleDevanagari: 'स्वर्ण एवं आभूषण क्रय',
    icon: '🪙',
    description: 'Purchasing gold, precious metals, gems, and long-term appreciating wealth.',
    descriptionHi: 'स्वर्ण, आभूषण, रत्न तथा दीर्घकालिक स्थायी सम्पत्ति क्रय हेतु मुहूर्त।',
    traditionalReference: 'Brihat Samhita, Ratna-Dravya Samgraha',
    traditionalReferenceHi: 'बृहत्संहिता — रत्न-द्रव्य संग्रह',
  },
  {
    id: 'namakarana',
    title: 'Namakarana (Naming)',
    titleDevanagari: 'नामकरण संस्कार',
    icon: '👶',
    description: 'Auspicious sacred naming ceremony for a newborn infant.',
    descriptionHi: 'नवजात शिशु के शुभ नामकरण संस्कार हेतु सौम्य एवं दीर्घायु नक्षत्र।',
    traditionalReference: 'Paraskara Grihya Sutra, Namakarana Vidhi',
    traditionalReferenceHi: 'पारस्कर गृह्यसूत्र — नामकरण विधि',
  },
  {
    id: 'sarvartha_siddhi',
    title: 'All Auspicious Works',
    titleDevanagari: 'सर्वार्थ सिद्धि / अमृत सिद्धि',
    icon: '✨',
    description: 'Universal high-power yogas for beginning any significant or vital undertaking.',
    descriptionHi: 'किसी भी महत्वपूर्ण मांगलिक व नवीन कार्य को सिद्ध करने वाले सर्वोत्तम योग।',
    traditionalReference: 'Muhurta Chintamani, Sarvartha Siddhi Prakarana',
    traditionalReferenceHi: 'मुहूर्तचिन्तामणि — सर्वार्थसिद्धि प्रकरण',
  },
];

export const MUHURTA_CATEGORY_MAP: Record<MuhurtaCategoryId, MuhurtaCategoryMeta> =
  MUHURTA_CATEGORIES.reduce((acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  }, {} as Record<MuhurtaCategoryId, MuhurtaCategoryMeta>);

export function getMuhurtaCategoryMeta(id: MuhurtaCategoryId): MuhurtaCategoryMeta {
  return MUHURTA_CATEGORY_MAP[id] || MUHURTA_CATEGORIES[0];
}
