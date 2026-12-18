import type { ServiceFaqEntry } from './types'

export const DEFAULT_WELCOME_MESSAGE =
  '🙏 नमस्कार!\n\nहमारे Digital Service Center में आपका स्वागत है।\n\nआपको किस प्रकार की सहायता चाहिए या आप किस सर्विस के बारे में जानकारी प्राप्त करना चाहते हैं?\n\nकृपया नीचे दी गई सर्विस में से अपनी सर्विस चुनें:'

export const DEFAULT_HANDOVER_MESSAGE =
  '🙏 आपकी बात हमारे ऑपरेटर (Operator) तक पहुंचा दी गई है।\n\nहमारा टीम मेंबर आपकी चुनी हुई सर्विस और पूरी चैट देखकर जल्द ही आपसे संपर्क करेगा। तब तक कृपया थोड़ा इंतजार करें।\n\n(मेन मेनू पर वापस जाने के लिए कभी भी MENU लिखें।)'

export const DEFAULT_UNKNOWN_ESCALATION_MESSAGE =
  '🙏 इस विषय पर सटीक जानकारी हमारे अनुमोदित डेटा में अभी उपलब्ध नहीं है। मैं आपकी चैट हमारे ऑपरेटर से कन्फर्म करवाने के लिए आगे भेज रहा हूँ — हमारा टीम मेंबर आपको सही जानकारी देगा।\n\n(मेन मेनू के लिए MENU लिखें या सीधे ऑपरेटर से बात करने के लिए "Operator" लिखें।)'

export const DEFAULT_MENU_KEYWORDS = [
  'hi',
  'hii',
  'hello',
  'namaste',
  'menu',
  'main menu',
  'start',
  'help',
  'मेनू',
  'नमस्कार',
  'नमस्ते',
]

export const DEFAULT_HANDOVER_KEYWORDS = [
  'मुझे यह सर्विस करवानी है',
  'मुझे ऑपरेटर से बात करनी है',
  'आगे क्या करना होगा',
  'मुझे आपकी दुकान से काम करवाना है',
  'ऑपरेटर से बात करें',
  'operator se baat',
  'talk to operator',
  'operator',
  'human',
  'shop se kam',
  'karwana hai',
  'apply karwana',
]

export const DEFAULT_PAN_SUBMENU_HEADER =
  '🙏 आपने PAN Card Service चुनी है।\n\nहमारे यहां PAN Card से संबंधित निम्नलिखित सुविधाएं उपलब्ध हैं:'

export interface SeedServiceItem {
  slug: string
  name: string
  name_hi: string
  description: string
  process_steps: string
  required_documents: string
  eligibility: string
  government_fees: string
  service_charge: string
  estimated_time: string
  official_website: string
  faqs: ServiceFaqEntry[]
  aliases: string[]
  ai_notes?: string
}

export interface SeedServiceCategory {
  slug: string
  name: string
  name_hi: string
  description: string
  sub_menu_header: string
  aliases: string[]
  items: SeedServiceItem[]
}

export const DEFAULT_SERVICE_CATALOG: SeedServiceCategory[] = [
  {
    slug: 'samagra_id',
    name: 'समग्र ID',
    name_hi: 'समग्र ID',
    description: 'नया समग्र ID, सदस्य जोड़ना/हटाना, नाम/जन्मतिथि सुधार, मोबाइल अपडेट और डाउनलोड।',
    sub_menu_header:
      '🙏 आपने समग्र ID (Samagra ID) सर्विस चुनी है।\n\nहमारे यहां समग्र ID से संबंधित निम्नलिखित सुविधाएं उपलब्ध हैं:',
    aliases: ['samagra', 'samagra id', 'समग्र', 'समग्र आईडी', 'sssm', 'family id'],
    items: [
      {
        slug: 'samagra_new',
        name: 'New Samagra ID',
        name_hi: 'नई समग्र ID बनवाएं',
        description: 'नए परिवार की समग्र परिवार आईडी (8 अंक) व सदस्य आईडी (9 अंक) बनाने की प्रक्रिया।',
        process_steps:
          '1. स्थानीय ग्राम पंचायत / नगर निगम / वार्ड कार्यालय या एमपी ऑनलाइन / समग्र पोर्टल पर आवेदन जमा करें।\n2. परिवार के सभी सदस्यों का आधार व निवास प्रमाण सत्यापन होता है।\n3. सत्यापन के बाद परिवार व सदस्य समग्र आईडी जनरेट होती है।',
        required_documents: 'सभी सदस्यों का Aadhaar Card, निवास प्रमाण पत्र, पासपोर्ट साइज फोटो व मोबाइल नंबर।',
        eligibility: 'मध्य प्रदेश के निवासी जिनका नाम पहले से किसी समग्र परिवार आईडी में दर्ज न हो।',
        government_fees: 'सरकारी स्तर पर पंजीकरण निःशुल्क है (सीएससी/ऑपरेटर सेवा शुल्क अलग हो सकता है)।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'सत्यापन के आधार पर 3 से 7 कार्य दिवस',
        official_website: 'https://samagra.gov.in',
        faqs: [
          {
            q: 'क्या नई समग्र आईडी ऑनलाइन खुद बन सकती है?',
            a: 'ऑनलाइन अनुरोध के बाद अंतिम अनुमोदन पंचायत / नगर निकाय द्वारा किया जाता है। हमारे सेंटर से पूरा आवेदन तैयार करवाया जा सकता है।',
          },
        ],
        aliases: ['new samagra', 'naya samagra', 'नई समग्र', 'नया परिवार'],
      },
      {
        slug: 'samagra_member_add',
        name: 'Member Addition',
        name_hi: 'समग्र में नया सदस्य जोड़ना',
        description: 'मौजूदा समग्र परिवार आईडी में नए सदस्य (बच्चे, पत्नी आदि) का नाम जोड़ना।',
        process_steps:
          '1. samagra.gov.in पर परिवार आईडी व सदस्य के आधार कार्ड से अनुरोध दर्ज करें।\n2. जन्म प्रमाण पत्र / विवाह प्रमाण पत्र / आधार संलग्न करें।\n3. पंचायत / वार्ड अधिकारी के अनुमोदन के बाद सदस्य जुड़ जाता है।',
        required_documents: 'परिवार समग्र आईडी, नए सदस्य का Aadhaar Card (या जन्म प्रमाण पत्र), मोबाइल नंबर।',
        eligibility: 'परिवार के नए सदस्य जिनका नाम अन्य समग्र आईडी में न हो।',
        government_fees: 'ऑफिशियल पोर्टल अनुरोध निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '3 से 7 कार्य दिवस (अधिकारी अनुमोदन पर निर्भर)',
        official_website: 'https://samagra.gov.in',
        faqs: [],
        aliases: ['member addition', 'member add', 'naya member', 'सदस्य जोड़ना', 'naam jodna'],
      },
      {
        slug: 'samagra_member_delete',
        name: 'Member Deletion',
        name_hi: 'समग्र से सदस्य हटाना',
        description: 'मृत्यु, विवाह या दोहरी प्रविष्टि होने पर समग्र आईडी से सदस्य हटाने की प्रक्रिया।',
        process_steps:
          '1. समग्र पोर्टल या ग्राम पंचायत / नगर निकाय में कारण सहित आवेदन दें।\n2. मृत्यु प्रमाण पत्र / विवाह या डुप्लीकेट आईडी प्रमाण संलग्न करें।\n3. स्थानीय निकाय सत्यापन के बाद नाम हटाया जाता है।',
        required_documents: 'समग्र आईडी, संबंधित दस्तावेज (मृत्यु/विवाह प्रमाण पत्र या आधार), आवेदक आईडी।',
        eligibility: 'परिवार का मुखिया या अधिकृत सदस्य वैध कारण के साथ।',
        government_fees: 'पोर्टल शुल्क लागू नहीं; सेंटर सहायता शुल्क ऑपरेटर बताएगा।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'सत्यापन के अनुसार 3 से 10 कार्य दिवस',
        official_website: 'https://samagra.gov.in',
        faqs: [],
        aliases: ['member deletion', 'member delete', 'naam hatana', 'सदस्य हटाना', 'delete member'],
      },
      {
        slug: 'samagra_name_correction',
        name: 'Name Correction',
        name_hi: 'समग्र नाम सुधार',
        description: 'आधार e-KYC के माध्यम से समग्र आईडी में नाम सही कराना।',
        process_steps:
          '1. samagra.gov.in पर e-KYC विकल्प चुनें।\n2. समग्र सदस्य आईडी और मोबाइल OTP से सत्यापन करें।\n3. आधार नंबर डालकर OTP या बायोमेट्रिक से आधार के अनुसार नाम अपडेट अनुरोध भेजें।',
        required_documents: 'समग्र सदस्य आईडी, Aadhaar Card, आधार से लिंक मोबाइल नंबर (या सेंटर पर बायोमेट्रिक)।',
        eligibility: 'समग्र आईडी धारक जिनके आधार में सही नाम दर्ज है।',
        government_fees: 'पोर्टल e-KYC अनुरोध निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '2 से 7 कार्य दिवस',
        official_website: 'https://samagra.gov.in',
        faqs: [],
        aliases: ['samagra name correction', 'नाम सुधार', 'naam sudhar'],
        ai_notes: 'कभी भी चैट में ग्राहक से आधार OTP न मांगें; केवल पोर्टल या सेंटर विजिट की सलाह दें।',
      },
      {
        slug: 'samagra_dob_correction',
        name: 'Date of Birth Correction',
        name_hi: 'समग्र जन्मतिथि सुधार',
        description: 'समग्र पोर्टल पर जन्मतिथि (DOB) अपडेट करने की जानकारी।',
        process_steps:
          '1. samagra.gov.in पर लॉगिन / अपडेट सेक्शन या e-KYC द्वारा अनुरोध करें।\n2. जन्म प्रमाण पत्र / 10वीं की अंकसूची / आधार कार्ड अपलोड करें।\n3. पंचायत/वार्ड सत्यापन के बाद DOB अपडेट होती है।',
        required_documents: 'समग्र आईडी, Aadhaar Card, जन्म प्रमाण पत्र या 10th Marksheet।',
        eligibility: 'सभी पंजीकृत समग्र सदस्य।',
        government_fees: 'पोर्टल अनुरोध निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '3 से 10 कार्य दिवस',
        official_website: 'https://samagra.gov.in',
        faqs: [],
        aliases: ['dob correction', 'janam tithi', 'जन्मतिथि', 'date of birth'],
      },
      {
        slug: 'samagra_mobile_update',
        name: 'Mobile Number Update',
        name_hi: 'समग्र मोबाइल नंबर अपडेट',
        description: 'समग्र आईडी में नया मोबाइल नंबर लिंक या अपडेट करना।',
        process_steps:
          '1. samagra.gov.in पर "मोबाइल नंबर अपडेट करें" या e-KYC विकल्प चुनें।\n2. समग्र आईडी व नया मोबाइल नंबर दर्ज कर OTP सत्यापन करें।\n3. आधार सत्यापन के बाद मोबाइल नंबर जुड़ जाता है।',
        required_documents: 'समग्र सदस्य आईडी, Aadhaar Card, नया सक्रिय मोबाइल नंबर।',
        eligibility: 'पंजीकृत समग्र सदस्य।',
        government_fees: 'पोर्टल पर निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत से 48 घंटे',
        official_website: 'https://samagra.gov.in',
        faqs: [],
        aliases: ['samagra mobile', 'mobile update samagra', 'मोबाइल अपडेट'],
      },
      {
        slug: 'samagra_family_details',
        name: 'Family Details',
        name_hi: 'परिवार समग्र विवरण देखें',
        description: 'परिवार की 8 अंकों की समग्र आईडी से सभी सदस्यों का विवरण देखना।',
        process_steps:
          '1. samagra.gov.in होमपेज पर "समग्र परिवार एवं सदस्य आईडी जानें" पर जाएं।\n2. परिवार आईडी या सदस्य आईडी / मोबाइल नंबर से खोजें।\n3. स्क्रीन पर पूरा परिवार विवरण दिख जाएगा।',
        required_documents: 'परिवार की 8 अंकों की समग्र आईडी या सदस्य आईडी / पंजीकृत मोबाइल नंबर।',
        eligibility: 'सभी समग्र पंजीकृत परिवार।',
        government_fees: 'निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत',
        official_website: 'https://samagra.gov.in',
        faqs: [],
        aliases: ['family details', 'parivar details', 'परिवार विवरण'],
      },
      {
        slug: 'samagra_download',
        name: 'Samagra ID Download',
        name_hi: 'समग्र ID कार्ड डाउनलोड / प्रिंट',
        description: 'परिवार व सदस्य समग्र आईडी कार्ड ऑनलाइन डाउनलोड और प्रिंट करना।',
        process_steps:
          '1. samagra.gov.in पर "समग्र कार्ड प्रिंट करें" विकल्प पर जाएं।\n2. 8 अंकों की परिवार आईडी और कैप्चा दर्ज करें।\n3. कार्ड PDF/प्रिंट के रूप में डाउनलोड हो जाता है।',
        required_documents: '8 अंकों की परिवार समग्र आईडी या 9 अंकों की सदस्य आईडी।',
        eligibility: 'सभी पंजीकृत समग्र धारक।',
        government_fees: 'ऑनलाइन डाउनलोड निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत (5-10 मिनट)',
        official_website: 'https://samagra.gov.in',
        faqs: [],
        aliases: ['samagra download', 'samagra print', 'समग्र डाउनलोड'],
      },
    ],
  },
  {
    slug: 'pan_card',
    name: 'PAN Card',
    name_hi: 'PAN Card',
    description: 'PAN खोजें, NSDL/Protean PDF डाउनलोड, PAN विवरण और नया Instant e-PAN।',
    sub_menu_header: DEFAULT_PAN_SUBMENU_HEADER,
    aliases: ['pan', 'pan card', 'पैन', 'पैन कार्ड', 'nsdl', 'protean', 'uti'],
    items: [
      {
        slug: 'pan_from_aadhaar',
        name: 'Aadhaar से PAN Number पता करें।',
        name_hi: 'Aadhaar से PAN Number पता करें।',
        description: 'यदि आपका PAN पहले से Aadhaar से लिंक है या Instant e-PAN बना है, तो PAN पता करने की आधिकारिक प्रक्रिया।',
        process_steps:
          '1. Income Tax e-Filing पोर्टल (incometax.gov.in) पर जाएं।\n2. "Instant e-PAN" या "Verify Your PAN / Link Aadhaar Status" सेक्शन खोलें।\n3. यदि आपका e-PAN आधार से बना था, तो "Check Status / Download PAN" में अपना 12 अंकों का आधार नंबर व आधार OTP दर्ज करें — इससे आपका PAN नंबर व स्थिति दिख जाती है।\n4. यदि PAN NSDL/UTI से बना था और नंबर खो गया है, तो Income Tax हेल्पलाइन (1800-180-1961) पर नाम, DOB व आधार विवरण सत्यापित कराकर जानकारी ली जा सकती है।',
        required_documents: 'Aadhaar Card (आधार से जुड़ा मोबाइल नंबर), पूरा नाम व जन्मतिथि।',
        eligibility: 'ऐसे आवेदक जिनका PAN पहले से बन चुका है और Aadhaar से लिंक है।',
        government_fees: 'आधिकारिक Income Tax पोर्टल पर स्थिति जांच निःशुल्क है।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'पोर्टल स्थिति तुरंत दिखती है; यदि पोर्टल पर न दिखे तो ऑपरेटर मदद करेगा',
        official_website: 'https://www.incometax.gov.in',
        faqs: [
          {
            q: 'क्या चैट पर मुझे आधार OTP भेजना होगा?',
            a: 'नहीं, सुरक्षा कारणों से कभी भी साधारण चैट में आधार OTP न भेजें। आप स्वयं पोर्टल पर चेक कर सकते हैं या हमारे सेंटर आकर सहायता ले सकते हैं।',
          },
        ],
        aliases: ['aadhaar se pan', 'aadhar se pan', 'आधार से पैन', 'pan number from aadhaar', 'pan pata kare aadhaar'],
        ai_notes: 'कभी भी चैट में आधार OTP न मांगें। स्पष्ट बताएं कि केवल PAN पहले से बना और आधार से लिंक होने पर ही मिल सकता है।',
      },
      {
        slug: 'pan_from_mobile',
        name: 'Mobile Number से PAN Number पता करने की सुविधा की जानकारी।',
        name_hi: 'Mobile Number से PAN Number पता करने की सुविधा की जानकारी।',
        description: 'मोबाइल नंबर से PAN नंबर खोजने की वास्तविक और वैध सीमाओं की पूरी जानकारी।',
        process_steps:
          '1. महत्वपूर्ण जानकारी: केवल मोबाइल नंबर डालने से सरकारी पोर्टल सीधे PAN नंबर नहीं दिखाता (यह गोपनीयता व सुरक्षा नियम है)।\n2. वैध विकल्प A — Income Tax e-Filing लॉगिन: यदि आपका खाता बना है, तो पंजीकृत मोबाइल/OTP या ईमेल से लॉगिन रिकवर करके प्रोफ़ाइल में PAN देखा जा सकता है।\n3. वैध विकल्प B — ईमेल / SMS / DigiLocker सर्च: पुराने NSDL/UTI ईमेल, बैंक स्टेटमेंट या DigiLocker में मोबाइल नंबर लॉगिन से पहले का जारी e-PAN मिल सकता है।\n4. वैध विकल्प C — Income Tax हेल्पलाइन (1800-180-1961) पर नाम, पिता का नाम, जन्मतिथि और पंजीकृत विवरण सत्यापित कराकर सहायता ली जा सकती है।',
        required_documents: 'पंजीकृत मोबाइल नंबर, पूरा नाम, जन्मतिथि, पिता का नाम व उपलब्ध हो तो आधार/बैंक रिकॉर्ड।',
        eligibility: 'केवल स्वयं के PAN धारक उचित पहचान सत्यापन के साथ।',
        government_fees: 'सरकारी पोर्टल / DigiLocker जांच निःशुल्क है।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'DigiLocker/लॉगिन से तुरंत; अन्यथा विवरण सत्यापन अनुसार',
        official_website: 'https://www.incometax.gov.in',
        faqs: [
          {
            q: 'क्या केवल मोबाइल नंबर से किसी का PAN निकल सकता है?',
            a: 'नहीं। केवल मोबाइल नंबर से PAN नंबर नहीं निकलता। सुरक्षा नियमों के तहत पहचान सत्यापन (लॉगिन/DigiLocker/नाम-DOB) जरूरी होता है।',
          },
        ],
        aliases: ['mobile se pan', 'mobile number se pan', 'मोबाइल से पैन', 'phone se pan'],
        ai_notes: 'हमेशा साफ कहें कि केवल मोबाइल नंबर से PAN नंबर नहीं निकल सकता; केवल वैध तरीके (e-Filing लॉगिन, DigiLocker, पुराना ईमेल/बैंक, हेल्पलाइन) बताएं।',
      },
      {
        slug: 'pan_info_by_pan',
        name: 'PAN Number से PAN की जानकारी प्राप्त करने में सहायता।',
        name_hi: 'PAN Number से PAN की जानकारी प्राप्त करने में सहायता।',
        description: 'अधिकृत Verify Your PAN प्रक्रिया से PAN सक्रियता (Active/Inoperative) व नाम सत्यापन।',
        process_steps:
          '1. Income Tax पोर्टल (incometax.gov.in) पर "Verify Your PAN" सेवा खोलें।\n2. अपना 10 अंकों का PAN नंबर, पूरा नाम (PAN के अनुसार), जन्मतिथि और सक्रिय मोबाइल नंबर दर्ज करें।\n3. मोबाइल OTP सत्यापित करते ही पोर्टल दिखाता है कि PAN सक्रिय (Active) है और विवरण मेल खाता है या नहीं।\n4. ध्यान दें: गोपनीयता नियमों के कारण कोई भी पोर्टल बिना अनुमति किसी अन्य व्यक्ति का निजी पता/आधार नहीं दिखाता।',
        required_documents: '10 अंकों का PAN नंबर, नाम, जन्मतिथि व मोबाइल नंबर।',
        eligibility: 'अधिकृत PAN सत्यापन के लिए।',
        government_fees: 'पोर्टल पर PAN वेरिफिकेशन निःशुल्क है।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत',
        official_website: 'https://www.incometax.gov.in',
        faqs: [],
        aliases: ['pan number se jankari', 'verify pan', 'pan details', 'पैन की जानकारी'],
      },
      {
        slug: 'pan_nsdl_download',
        name: 'NSDL/Protean PAN Card PDF Download में सहायता।',
        name_hi: 'NSDL/Protean PAN Card PDF Download में सहायता।',
        description: 'NSDL (Protean) / UTIITSL से e-PAN कार्ड PDF डाउनलोड करने की आधिकारिक प्रक्रिया।',
        process_steps:
          '1. आधिकारिक पोर्टल onlineservices.nsdl.com/paam/requestAndDownloadEPAN.html (Protean) पर जाएं।\n2. यदि PAN पिछले 30 दिनों के भीतर जारी/अपडेट हुआ है, तो यह निःशुल्क डाउनलोड होता है; 30 दिन से पुराने PAN के लिए छोटा सरकारी शुल्क लागू होता है।\n3. अपना PAN नंबर, Aadhaar नंबर, जन्म माह-वर्ष और OTP दर्ज करके PDF डाउनलोड करें (PDF पासवर्ड आपकी जन्मतिथि DDMMYYYY होती है)।\n4. यदि PAN UTIITSL से बना है तो myutiitsl.com के Download e-PAN विकल्प का उपयोग करें।',
        required_documents: 'PAN नंबर (या Acknowledgement Number), Aadhaar नंबर और लिंक मोबाइल पर OTP।',
        eligibility: 'सभी वैध NSDL/Protean या UTIITSL PAN धारक।',
        government_fees: 'नए जारी (30 दिन के अंदर) e-PAN निःशुल्क; 30 दिन बाद आधिकारिक Protean पोर्टल पर ₹8.26 (लगभग) शुल्क लागू होता है।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '5 से 15 मिनट',
        official_website: 'https://www.onlineservices.nsdl.com',
        faqs: [
          {
            q: 'e-PAN PDF का पासवर्ड क्या होता है?',
            a: 'आमतौर पर पासवर्ड आपकी जन्मतिथि DDMMYYYY फॉर्मेट में होती है (जैसे 15081995)।',
          },
        ],
        aliases: ['nsdl', 'protean', 'pan download', 'pan pdf', 'पैन डाउनलोड', 'epancard'],
      },
      {
        slug: 'pan_new_aadhaar',
        name: 'केवल Aadhaar की मदद से नया PAN Card बनवाएं (पात्रता के अनुसार)।',
        name_hi: 'केवल Aadhaar की मदद से नया PAN Card बनवाएं (पात्रता के अनुसार)।',
        description: 'Income Tax पोर्टल से पात्र नागरिकों के लिए Instant e-PAN आवेदन प्रक्रिया।',
        process_steps:
          '1. पात्रता जांचें: आपके पास पहले से कोई PAN न हो, उम्र 18+ हो, और आपका सक्रिय मोबाइल नंबर Aadhaar से लिंक हो।\n2. incometax.gov.in पर "Instant e-PAN" → "Get New e-PAN" चुनें।\n3. आधार नंबर डालकर सहमति दें और आधार OTP सत्यापित करें।\n4. विवरण कन्फर्म करते ही आवेदन सबमिट हो जाता है और कुछ समय में e-PAN PDF डाउनलोड के लिए तैयार हो जाता है।\n5. ध्यान दें: Instant e-PAN केवल डिजिटल PDF रूप में मिलता है (इसमें पिता का नाम अलग से प्रिंट नहीं होता); यदि फिजिकल प्लास्टिक कार्ड चाहिए तो NSDL/UTI से आवेदन करना होता है।',
        required_documents: 'Aadhaar Card और आधार से लिंक सक्रिय मोबाइल नंबर (जिस पर OTP आ सके)।',
        eligibility: 'भारतीय निवासी (18 वर्ष या अधिक) जिनके पास पहले से PAN न हो और जिनका मोबाइल Aadhaar से जुड़ा हो।',
        government_fees: 'Income Tax Instant e-PAN सरकारी स्तर पर निःशुल्क है (फिजिकल PAN कार्ड NSDL/UTI शुल्क अलग होता है)।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'सामान्यतः 10 मिनट से 24 घंटे',
        official_website: 'https://www.incometax.gov.in',
        faqs: [
          {
            q: 'क्या Instant e-PAN सभी जगह मान्य है?',
            a: 'हाँ, यह आधिकारिक डिजिटल PAN कार्ड है और सभी बैंक व सरकारी कार्यों में मान्य है।',
          },
        ],
        aliases: ['new pan', 'naya pan', 'instant pan', 'नया पैन', 'aadhaar pan'],
        ai_notes: 'स्पष्ट बताएं कि Instant e-PAN के लिए पहले से PAN न होना और आधार से मोबाइल लिंक होना जरूरी है। चैट में कभी आधार OTP न मांगें।',
      },
    ],
  },
  {
    slug: 'voter_card',
    name: 'Voter Card',
    name_hi: 'Voter Card (मतदाता पहचान पत्र)',
    description: 'नया वोटर रजिस्ट्रेशन, वोटर आईडी डाउनलोड, सुधार, पता व मोबाइल अपडेट और स्टेटस।',
    sub_menu_header:
      '🙏 आपने Voter Card (मतदाता सेवा) चुनी है।\n\nकृपया अपनी जरूरत की सुविधा चुनें या सीधे प्रश्न पूछें:',
    aliases: ['voter', 'voter card', 'voter id', 'epic', 'वोटर', 'मतदाता'],
    items: [
      {
        slug: 'voter_new',
        name: 'New Voter Registration',
        name_hi: 'नया वोटर कार्ड (Form 6)',
        description: '18+ नागरिकों के लिए नया मतदाता पहचान पत्र आवेदन (Form 6)।',
        process_steps:
          '1. voters.eci.gov.in पर लॉगिन करें और "New registration for general electors (Form 6)" चुनें।\n2. राज्य, विधानसभा, नाम, जन्मतिथि, पता व फोटो अपलोड करें।\n3. उम्र व निवास प्रमाण पत्र संलग्न करके सबमिट करें; BLO सत्यापन के बाद EPIC नंबर जारी होता है।',
        required_documents: 'पासपोर्ट फोटो, उम्र प्रमाण (आधार/मार्कशीट/जन्म प्रमाण पत्र), निवास प्रमाण पत्र (आधार/बिजली बिल/राशन कार्ड)।',
        eligibility: '18 वर्ष या उससे अधिक आयु के भारतीय नागरिक।',
        government_fees: 'सरकारी आवेदन निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'BLO सत्यापन के अनुसार 15 से 45 दिन',
        official_website: 'https://voters.eci.gov.in',
        faqs: [],
        aliases: ['new voter', 'form 6', 'naya voter', 'नया वोटर'],
      },
      {
        slug: 'voter_download',
        name: 'Voter ID Download',
        name_hi: 'e-EPIC वोटर कार्ड डाउनलोड',
        description: 'मोबाइल लिंक होने पर आधिकारिक पोर्टल से e-EPIC PDF डाउनलोड।',
        process_steps:
          '1. voters.eci.gov.in पर लॉगिन करें और "E-EPIC Download" पर क्लिक करें।\n2. EPIC नंबर या Form Reference Number व राज्य चुनें।\n3. पंजीकृत मोबाइल OTP सत्यापित कर PDF डाउनलोड करें।',
        required_documents: 'EPIC नंबर (या Reference No.) और वोटर कार्ड से जुड़ा मोबाइल नंबर।',
        eligibility: 'वे मतदाता जिनका यूनिक मोबाइल नंबर वोटर लिस्ट से लिंक है।',
        government_fees: 'पोर्टल डाउनलोड निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत',
        official_website: 'https://voters.eci.gov.in',
        faqs: [],
        aliases: ['voter download', 'e-epic', 'epic download', 'वोटर डाउनलोड'],
      },
      {
        slug: 'voter_name_correction',
        name: 'Name Correction',
        name_hi: 'वोटर कार्ड नाम सुधार (Form 8)',
        description: 'मतदाता पहचान पत्र में नाम, जन्मतिथि या फोटो सुधार (Form 8)।',
        process_steps:
          '1. voters.eci.gov.in पर Form 8 चुनें ("Correction of entries in existing electoral roll")।\n2. EPIC नंबर डालकर सुधार वाला विवरण चुनें और सहायक प्रमाण अपलोड करें।\n3. सत्यापन के बाद संशोधित EPIC जारी होता है।',
        required_documents: 'EPIC नंबर, सही दस्तावेज (आधार कार्ड / पैन / 10वीं अंकसूची)।',
        eligibility: 'मौजूदा पंजीकृत मतदाता।',
        government_fees: 'सरकारी आवेदन निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '15 से 30 दिन',
        official_website: 'https://voters.eci.gov.in',
        faqs: [],
        aliases: ['voter correction', 'voter name', 'वोटर सुधार', 'form 8'],
      },
      {
        slug: 'voter_address_change',
        name: 'Address Change',
        name_hi: 'वोटर कार्ड पता बदलना (Form 8)',
        description: 'नए पते या विधानसभा क्षेत्र में वोटर कार्ड शिफ्ट करना (Form 8)।',
        process_steps:
          '1. voters.eci.gov.in पर Form 8 खोलें और "Shifting of residence" चुनें।\n2. नया पता भरें व नया निवास प्रमाण पत्र अपलोड करें।',
        required_documents: 'EPIC नंबर, नए पते का प्रमाण (आधार/बिजली बिल/रेंट एग्रीमेंट)।',
        eligibility: 'निवास स्थान बदलने वाले मतदाता।',
        government_fees: 'निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '15 से 30 दिन',
        official_website: 'https://voters.eci.gov.in',
        faqs: [],
        aliases: ['voter address', 'voter shift', 'पता बदलना'],
      },
      {
        slug: 'voter_mobile_update',
        name: 'Mobile Number Update',
        name_hi: 'वोटर कार्ड मोबाइल नंबर लिंक',
        description: 'e-EPIC डाउनलोड के लिए वोटर कार्ड में मोबाइल नंबर जोड़ना (Form 8)।',
        process_steps:
          '1. voters.eci.gov.in पर Form 8 चुनें → Correction of entries → Mobile Number चुनें।\n2. नया मोबाइल नंबर OTP से सत्यापित करके सबमिट करें।',
        required_documents: 'EPIC नंबर, आधार कार्ड व नया सक्रिय मोबाइल नंबर।',
        eligibility: 'मौजूदा मतदाता।',
        government_fees: 'निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'अधिकारी सत्यापन अनुसार (कुछ घंटों से कुछ दिन)',
        official_website: 'https://voters.eci.gov.in',
        faqs: [],
        aliases: ['voter mobile', 'mobile link voter', 'वोटर मोबाइल'],
      },
      {
        slug: 'voter_status',
        name: 'Application Status',
        name_hi: 'वोटर आवेदन स्थिति जांचें',
        description: 'Form 6 या Form 8 आवेदन का लाइव स्टेटस देखना।',
        process_steps:
          '1. voters.eci.gov.in पर "Track Application Status" खोलें।\n2. Reference Number व राज्य डालकर वर्तमान स्थिति देखें।',
        required_documents: 'आवेदन Reference Number व राज्य।',
        eligibility: 'जिन्होंने ऑनलाइन/ऑफलाइन वोटर आवेदन किया हो।',
        government_fees: 'निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत',
        official_website: 'https://voters.eci.gov.in',
        faqs: [],
        aliases: ['voter status', 'application status', 'वोटर स्टेटस'],
      },
    ],
  },
  {
    slug: 'aadhaar_card',
    name: 'Aadhaar Card',
    name_hi: 'Aadhaar Card (आधार कार्ड)',
    description: 'आधार डाउनलोड, PVC कार्ड ऑर्डर, अपडेट व पता सुधार की आधिकारिक जानकारी।',
    sub_menu_header:
      '🙏 आपने Aadhaar Card सर्विस चुनी है।\n\nकृपया अपनी जरूरत की सुविधा चुनें या प्रश्न पूछें:',
    aliases: ['aadhaar', 'aadhar', 'uidai', 'आधार', 'आधार कार्ड'],
    items: [
      {
        slug: 'aadhaar_download',
        name: 'Aadhaar Download',
        name_hi: 'e-Aadhaar डाउनलोड की जानकारी',
        description: 'myAadhaar पोर्टल से आधार PDF डाउनलोड प्रक्रिया।',
        process_steps:
          '1. myaadhaar.uidai.gov.in पर "Download Aadhaar" चुनें।\n2. 12 अंकों का आधार / VID / EID और कैप्चा डालें।\n3. पंजीकृत मोबाइल पर आए OTP से वेरिफाई करके PDF डाउनलोड करें (पासवर्ड नाम के पहले 4 बड़े अक्षर + जन्म वर्ष YYYY होता है)।',
        required_documents: 'Aadhaar/EID नंबर और आधार से जुड़ा मोबाइल नंबर।',
        eligibility: 'जिनका मोबाइल नंबर आधार से लिंक है।',
        government_fees: 'ऑनलाइन डाउनलोड निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत',
        official_website: 'https://myaadhaar.uidai.gov.in',
        faqs: [],
        aliases: ['aadhaar download', 'aadhar download', 'आधार डाउनलोड'],
        ai_notes: 'कभी भी चैट पर ग्राहक का आधार OTP न मांगें।',
      },
      {
        slug: 'aadhaar_pvc',
        name: 'Aadhaar PVC Card',
        name_hi: 'Aadhaar PVC कार्ड ऑर्डर',
        description: 'UIDAI से आधिकारिक होलोग्राम वाला प्लास्टिक PVC आधार कार्ड ऑर्डर करना।',
        process_steps:
          '1. myaadhaar.uidai.gov.in पर "Order Aadhaar PVC Card" चुनें।\n2. आधार नंबर व OTP (या बिना लिंक मोबाइल के लिए गैर-पंजीकृत मोबाइल OTP विकल्प) से ₹50 का भुगतान करें।\n3. स्पीड पोस्ट से आपके आधार पते पर PVC कार्ड आता है।',
        required_documents: 'Aadhaar नंबर और ₹50 ऑनलाइन भुगतान।',
        eligibility: 'सभी आधार धारक।',
        government_fees: '₹50 (UIDAI आधिकारिक शुल्क, स्पीड पोस्ट सहित)।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'लगभग 7 से 15 कार्य दिवस (डाक द्वारा)',
        official_website: 'https://myaadhaar.uidai.gov.in',
        faqs: [],
        aliases: ['pvc card', 'aadhaar pvc', 'प्लास्टिक आधार'],
      },
      {
        slug: 'aadhaar_update_info',
        name: 'Aadhaar Update Information',
        name_hi: 'आधार अपडेट की जानकारी',
        description: 'नाम, जन्मतिथि, जेंडर व बायोमेट्रिक अपडेट के नियम और प्रक्रिया।',
        process_steps:
          '1. नाम, DOB, जेंडर या बायोमेट्रिक सुधार के लिए नजदीकी Aadhaar Seva Kendra (ASK) जाना अनिवार्य होता है।\n2. पते में सुधार (Address Update) ऑनलाइन myaadhaar.uidai.gov.in से भी हो सकता है।\n3. अपॉइंटमेंट बुक करने में हमारा सेंटर मदद कर सकता है।',
        required_documents: 'मूल आधार, मान्य पहचान/जन्म/निवास प्रमाण पत्र (UIDAI सूची के अनुसार)।',
        eligibility: 'सभी आधार धारक।',
        government_fees: 'डेमोग्राफिक अपडेट: ₹50, बायोमेट्रिक अपडेट: ₹100 (UIDAI निर्धारित शुल्क)।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'लगभग 7 से 30 दिन',
        official_website: 'https://uidai.gov.in',
        faqs: [],
        aliases: ['aadhaar update', 'aadhar sudhar', 'आधार अपडेट'],
      },
      {
        slug: 'aadhaar_mobile_info',
        name: 'Mobile Number Update Information',
        name_hi: 'आधार में मोबाइल नंबर जोड़ने की जानकारी',
        description: 'आधार में नया मोबाइल नंबर लिंक या बदलने के लिए क्या करें।',
        process_steps:
          '1. आधार में मोबाइल नंबर घर बैठे ऑनलाइन नहीं जुड़ता — इसके लिए बायोमेट्रिक सत्यापन जरूरी है।\n2. नजदीकी आधार सेवा केंद्र (ASK) या डाकघर/बैंक आधार केंद्र पर जाएं।\n3. हम आपके लिए नजदीकी केंद्र पर ऑनलाइन अपॉइंटमेंट बुक कर सकते हैं।',
        required_documents: 'आधार नंबर और नया सक्रिय मोबाइल नंबर (मूल दस्तावेज की आवश्यकता नहीं, केवल बायोमेट्रिक)।',
        eligibility: 'सभी आधार धारक।',
        government_fees: '₹50 (UIDAI आधिकारिक शुल्क)।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'लगभग 7 से 15 दिन',
        official_website: 'https://appointments.uidai.gov.in',
        faqs: [],
        aliases: ['aadhaar mobile', 'mobile number aadhar', 'आधार मोबाइल'],
      },
      {
        slug: 'aadhaar_address',
        name: 'Address Update',
        name_hi: 'आधार पता सुधार (Address Update)',
        description: 'ऑनलाइन पता बदलने की प्रक्रिया (पंजीकृत मोबाइल आवश्यक)।',
        process_steps:
          '1. myaadhaar.uidai.gov.in पर OTP से लॉगिन करें (यदि मोबाइल जुड़ा हो)।\n2. "Address Update" में नया पता भरें और वैध Address Proof (बिजली बिल/बैंक पासबुक/राशन कार्ड आदि) स्कैन कर अपलोड करें।\n3. ₹50 शुल्क भुगतान के बाद SRN नंबर मिलता है।',
        required_documents: 'आधार से लिंक मोबाइल और UIDAI द्वारा मान्य Address Proof।',
        eligibility: 'वे आधार धारक जिनका मोबाइल लिंक है।',
        government_fees: '₹50 (UIDAI आधिकारिक शुल्क)।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '7 से 30 दिन',
        official_website: 'https://myaadhaar.uidai.gov.in',
        faqs: [],
        aliases: ['aadhaar address', 'pata badalna aadhar', 'पता सुधार'],
      },
      {
        slug: 'aadhaar_status',
        name: 'Aadhaar Status',
        name_hi: 'आधार अपडेट स्टेटस जांच',
        description: 'URN / EID / SRN नंबर से आधार स्टेटस देखना।',
        process_steps:
          '1. myaadhaar.uidai.gov.in पर "Check Enrolment & Update Status" खोलें।\n2. 14 अंकों का EID/SRN/URN और तारीख-समय डालकर स्थिति देखें।',
        required_documents: 'अपडेट रसीद का EID / URN / SRN नंबर।',
        eligibility: 'आधार अपडेट/एनरोलमेंट कराने वाले आवेदक।',
        government_fees: 'निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत',
        official_website: 'https://myaadhaar.uidai.gov.in',
        faqs: [],
        aliases: ['aadhaar status', 'aadhar status', 'आधार स्टेटस'],
      },
    ],
  },
  {
    slug: 'rto_services',
    name: 'RTO Services',
    name_hi: 'RTO Services (परिवहन सेवाएं)',
    description: 'लर्निंग/ड्राइविंग लाइसेंस, रिन्यूअल, डुप्लीकेट DL, RC डाउनलोड व वाहन ट्रांसफर।',
    sub_menu_header:
      '🙏 आपने RTO Services चुनी हैं।\n\nकृपया अपनी जरूरत की परिवहन सेवा चुनें:',
    aliases: ['rto', 'licence', 'license', 'driving', 'rc', 'parivahan', 'लाइसेंस'],
    items: [
      {
        slug: 'rto_learning_licence',
        name: 'Learning Licence',
        name_hi: 'लर्निंग लाइसेंस (LL)',
        description: 'Sarathi Parivahan पर नया Learning Licence आवेदन व ऑनलाइन टेस्ट जानकारी।',
        process_steps:
          '1. sarathi.parivahan.gov.in पर राज्य चुनें और "Apply for Learner Licence" भरें।\n2. आधार e-KYC होने पर घर से ऑनलाइन LL टेस्ट का विकल्प मिल सकता है (राज्य नियमों के अनुसार)।\n3. दस्तावेज अपलोड व फीस भुगतान के बाद स्लॉट/टेस्ट प्रक्रिया पूरी होती है।',
        required_documents: 'Aadhaar Card, पासपोर्ट फोटो, हस्ताक्षर, उम्र व पते का प्रमाण (40+ उम्र में Form 1A मेडिकल)।',
        eligibility: '18+ वर्ष (बिना गियर छोटे वाहन के लिए 16+ अभिभावक सहमति से)।',
        government_fees: 'राज्य RTO नियम के अनुसार लागू सरकारी शुल्क (आवेदन के समय ऑपरेटर कन्फर्म करेगा)।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'आवेदन व टेस्ट प्रक्रिया के अनुसार',
        official_website: 'https://sarathi.parivahan.gov.in',
        faqs: [],
        aliases: ['learning licence', 'll', 'learner license', 'लर्निंग लाइसेंस'],
      },
      {
        slug: 'rto_driving_licence',
        name: 'Driving Licence',
        name_hi: 'ड्राइविंग लाइसेंस (DL)',
        description: 'Learning Licence के 30 दिन बाद स्थायी Driving Licence आवेदन।',
        process_steps:
          '1. मान्य Learning Licence होने के कम से कम 30 दिन बाद (और 6 महीने के अंदर) आवेदन करें।\n2. sarathi.parivahan.gov.in पर LL नंबर से Form भरें, फीस भरें और RTO ड्राइविंग टेस्ट स्लॉट बुक करें।\n3. RTO ट्रैक टेस्ट पास करने के बाद स्थायी DL जारी होता है।',
        required_documents: 'वैध Learning Licence, Aadhaar Card, पता प्रमाण व फॉर्म 1A (यदि लागू हो)।',
        eligibility: 'न्यूनतम 30 दिन पुराना वैध Learning Licence।',
        government_fees: 'राज्य RTO नियम के अनुसार सरकारी फीस लागू।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'ड्राइविंग टेस्ट के बाद 15 से 30 दिन',
        official_website: 'https://sarathi.parivahan.gov.in',
        faqs: [],
        aliases: ['driving licence', 'dl', 'permanent licence', 'ड्राइविंग लाइसेंस'],
      },
      {
        slug: 'rto_licence_renewal',
        name: 'Licence Renewal',
        name_hi: 'लाइसेंस रिन्यूअल (DL Renewal)',
        description: 'समाप्त हो चुके या समाप्त होने वाले Driving Licence का नवीनीकरण।',
        process_steps:
          '1. sarathi.parivahan.gov.in पर "Apply for DL Renewal" चुनें।\n2. DL नंबर व DOB से विवरण लोड करें; 40+ आयु के लिए डॉक्टर से Form 1A आवश्यक है।\n3. फीस भुगतान व RTO सत्यापन के बाद नया DL जारी होता है।',
        required_documents: 'पुराना DL, Aadhaar Card, फोटो, Form 1 / Form 1A मेडिकल सर्टिफिकेट।',
        eligibility: 'मौजूदा या समाप्त DL धारक।',
        government_fees: 'राज्य RTO व विलंब अवधि के अनुसार लागू शुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '7 से 21 दिन',
        official_website: 'https://sarathi.parivahan.gov.in',
        faqs: [],
        aliases: ['licence renewal', 'dl renewal', 'रिन्यूअल'],
      },
      {
        slug: 'rto_duplicate_dl',
        name: 'Duplicate Driving Licence',
        name_hi: 'डुप्लीकेट ड्राइविंग लाइसेंस',
        description: 'गुम, चोरी या फटे हुए DL के बदले नया डुप्लीकेट कार्ड बनवाना।',
        process_steps:
          '1. खोने पर नजदीकी थाने में ऑनलाइन/ऑफलाइन गुमशुदगी रिपोर्ट (Lost Report/FIR) दर्ज करें।\n2. sarathi.parivahan.gov.in पर "Issue of Duplicate DL" चुनकर दस्तावेज अपलोड करें और फीस जमा करें।',
        required_documents: 'DL नंबर/कॉपी, पुलिस गुमशुदगी रसीद, Aadhaar Card।',
        eligibility: 'वैध DL धारक।',
        government_fees: 'राज्य RTO के अनुसार सरकारी शुल्क लागू।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '10 से 25 दिन',
        official_website: 'https://sarathi.parivahan.gov.in',
        faqs: [],
        aliases: ['duplicate dl', 'lost dl', 'डुप्लीकेट लाइसेंस'],
      },
      {
        slug: 'rto_rc_download',
        name: 'RC Download',
        name_hi: 'वाहन RC डाउनलोड / प्रिंट',
        description: 'Parivahan / DigiLocker से वाहन पंजीकरण प्रमाण पत्र (RC) डाउनलोड जानकारी।',
        process_steps:
          '1. vahan.parivahan.gov.in पर "Download Document / RC Print" या DigiLocker ऐप खोलें।\n2. वाहन रजिस्ट्रेशन नंबर व चेसिस/इंजन नंबर के अंतिम 5 अंक डालकर OTP से RC डाउनलोड करें।',
        required_documents: 'गाड़ी नंबर, चेसिस व इंजन नंबर के आखिरी 5 अंक, पंजीकृत मोबाइल नंबर।',
        eligibility: 'वाहन मालिक (रजिस्टर्ड मोबाइल के साथ)।',
        government_fees: 'DigiLocker निःशुल्क; mParivahan/पोर्टल नियमों के अनुसार।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत',
        official_website: 'https://vahan.parivahan.gov.in',
        faqs: [],
        aliases: ['rc download', 'rc print', 'vahan rc', 'आरसी डाउनलोड'],
      },
      {
        slug: 'rto_ownership_transfer',
        name: 'Vehicle Ownership Transfer',
        name_hi: 'वाहन ओनरशिप ट्रांसफर (नाम ट्रांसफर)',
        description: 'खरीदे/बेचे गए वाहन की RC क्रेता के नाम ट्रांसफर करना (Form 29/30)।',
        process_steps:
          '1. vahan.parivahan.gov.in पर "Transfer of Ownership" चुनें।\n2. Form 29 व Form 30, बीमा, PUC, क्रेता-विक्रेता KYC व चेसिस पेंसिल प्रिंट संलग्न करें।\n3. फीस भुगतान व RTO दस्तावेज सत्यापन के बाद नई RC क्रेता के नाम बनती है।',
        required_documents: 'मूल RC, वैध बीमा व PUC, क्रेता-विक्रेता के Aadhaar/PAN, Form 29 व 30।',
        eligibility: 'वाहन क्रेता एवं विक्रेता।',
        government_fees: 'वाहन श्रेणी व राज्य के अनुसार लागू RTO शुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: '15 से 30 दिन',
        official_website: 'https://vahan.parivahan.gov.in',
        faqs: [],
        aliases: ['ownership transfer', 'name transfer gadi', 'वाहन ट्रांसफर'],
      },
      {
        slug: 'rto_vehicle_info',
        name: 'Vehicle Registration Information',
        name_hi: 'वाहन रजिस्ट्रेशन जानकारी',
        description: 'वाहन फिटनेस, बीमा, टैक्स, PUC व रजिस्ट्रेशन वैधता जांच।',
        process_steps:
          '1. vahan.parivahan.gov.in पर "Know Your Vehicle Details" खोलें।\n2. वाहन नंबर डालकर रजिस्ट्रेशन तिथि, बीमा व फिटनेस वैधता देखें।',
        required_documents: 'वाहन रजिस्ट्रेशन नंबर।',
        eligibility: 'सार्वजनिक वाहन स्थिति जांच के लिए।',
        government_fees: 'निःशुल्क।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'तुरंत',
        official_website: 'https://vahan.parivahan.gov.in',
        faqs: [],
        aliases: ['vehicle registration', 'vahan details', 'वाहन जानकारी'],
      },
      {
        slug: 'rto_other',
        name: 'Other RTO Services',
        name_hi: 'अन्य RTO सेवाएं (HP कटवाना, NOC, Fitness)',
        description: 'वाहन लोन HP समाप्ति, NOC, परमिट, चालान या मोबाइल अपडेट के लिए सहायता।',
        process_steps:
          '1. अपनी जरूरत बताएं (जैसे Hypothecation Termination Form 35, NOC Form 28, या मोबाइल नंबर अपडेट)।\n2. हमारे ऑपरेटर आपको आवश्यक दस्तावेज व सटीक प्रक्रिया कन्फर्म करेंगे।',
        required_documents: 'मूल RC, बैंक NOC + Form 35 (HP के लिए), बीमा, PUC व Aadhaar Card।',
        eligibility: 'पंजीकृत वाहन मालिक।',
        government_fees: 'सेवा व राज्य के अनुसार RTO शुल्क (ऑपरेटर कन्फर्म करेगा)।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'सेवा के अनुसार',
        official_website: 'https://parivahan.gov.in',
        faqs: [],
        aliases: ['other rto', 'noc', 'hp cancel', 'challan', 'अन्य rto'],
      },
    ],
  },
  {
    slug: 'other_services',
    name: 'अन्य सरकारी ऑनलाइन सेवाएं',
    name_hi: 'अन्य सरकारी ऑनलाइन सेवाएं',
    description: 'आयुष्मान कार्ड, आय/जाति/निवास प्रमाण पत्र, राशन कार्ड, ई-श्रम व अन्य सेवाएं।',
    sub_menu_header:
      '🙏 आपने अन्य सरकारी ऑनलाइन सेवाएं चुनी हैं।\n\nकृपया नीचे से विकल्प चुनें या सीधे अपनी जरूरत लिखें:',
    aliases: ['other', 'anya', 'अन्य', 'sarkari', 'सरकारी', 'ayushman', 'certificate'],
    items: [
      {
        slug: 'other_govt_certificates',
        name: 'आय / जाति / निवास / राशन / आयुष्मान सेवाएं',
        name_hi: 'आय / जाति / निवास / राशन / आयुष्मान सेवाएं',
        description: 'लोकसेवा, आय-जाति-निवास प्रमाण पत्र, आयुष्मान व अन्य ऑनलाइन सेवाओं की सहायता।',
        process_steps:
          '1. आप जिस प्रमाण पत्र या योजना की जानकारी चाहते हैं, उसका नाम चैट में लिखें।\n2. यदि आप दुकान/सेंटर से आवेदन करवाना चाहते हैं, तो "मुझे ऑपरेटर से बात करनी है" लिखें ताकि हमारे ऑपरेटर आपको पूरी फीस व समय की पुष्टि दे सकें।',
        required_documents: 'आधार कार्ड, समग्र आईडी, पासपोर्ट फोटो व संबंधित प्रमाण।',
        eligibility: 'संबंधित योजना के अनुसार।',
        government_fees: 'योजना व राज्य के अनुसार (ऑपरेटर कन्फर्म करेगा)।',
        service_charge: 'ऑपरेटर द्वारा कन्फर्म किया जाएगा',
        estimated_time: 'सेवा के अनुसार',
        official_website: 'https://mpedistrict.gov.in',
        faqs: [],
        aliases: ['aay', 'jati', 'niwas', 'ayushman', 'ration', 'आय', 'जाति', 'निवास'],
      },
    ],
  },
]
