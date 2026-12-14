import { 
  AffectiveVector, 
  IntentLabel, 
  ProsodyFeatures, 
  LinguisticFeatures, 
  ParsedInput, 
  Language,
  EmotionalState,
  ModulationParams 
} from './types';

const EMOTION_LEXICONS: Record<Language, Record<string, { valence: number; arousal: number }>> = {
  en: {
    // Joy / Positive
    'happy': { valence: 0.8, arousal: 0.6 },
    'joy': { valence: 0.9, arousal: 0.7 },
    'excited': { valence: 0.7, arousal: 0.8 },
    'wonderful': { valence: 0.8, arousal: 0.5 },
    'amazing': { valence: 0.7, arousal: 0.7 },
    'great': { valence: 0.6, arousal: 0.4 },
    'fantastic': { valence: 0.7, arousal: 0.6 },
    'delighted': { valence: 0.8, arousal: 0.5 },
    'pleased': { valence: 0.5, arousal: 0.3 },
    'glad': { valence: 0.5, arousal: 0.3 },
    'love': { valence: 0.9, arousal: 0.5 },
    'like': { valence: 0.4, arousal: 0.2 },
    'enjoy': { valence: 0.5, arousal: 0.3 },
    'smile': { valence: 0.6, arousal: 0.3 },
    'laugh': { valence: 0.7, arousal: 0.5 },
    'celebrate': { valence: 0.7, arousal: 0.6 },
    'success': { valence: 0.6, arousal: 0.5 },
    'win': { valence: 0.7, arousal: 0.6 },
    'beautiful': { valence: 0.6, arousal: 0.3 },
    'perfect': { valence: 0.7, arousal: 0.4 },
    
    // Sadness / Negative
    'sad': { valence: -0.7, arousal: 0.2 },
    'unhappy': { valence: -0.6, arousal: 0.2 },
    'depressed': { valence: -0.8, arousal: 0.1 },
    'miserable': { valence: -0.8, arousal: 0.2 },
    'disappointed': { valence: -0.5, arousal: 0.3 },
    'upset': { valence: -0.6, arousal: 0.5 },
    'angry': { valence: -0.7, arousal: 0.8 },
    'furious': { valence: -0.8, arousal: 0.9 },
    'frustrated': { valence: -0.6, arousal: 0.6 },
    'annoyed': { valence: -0.4, arousal: 0.5 },
    'hate': { valence: -0.9, arousal: 0.7 },
    'dislike': { valence: -0.4, arousal: 0.3 },
    'terrible': { valence: -0.7, arousal: 0.5 },
    'awful': { valence: -0.7, arousal: 0.5 },
    'horrible': { valence: -0.8, arousal: 0.5 },
    'bad': { valence: -0.5, arousal: 0.3 },
    'worst': { valence: -0.8, arousal: 0.5 },
    'cry': { valence: -0.6, arousal: 0.4 },
    'tears': { valence: -0.6, arousal: 0.3 },
    
    // Fear / Alert
    'scared': { valence: -0.6, arousal: 0.8 },
    'afraid': { valence: -0.7, arousal: 0.8 },
    'frightened': { valence: -0.7, arousal: 0.9 },
    'terrified': { valence: -0.8, arousal: 0.9 },
    'worried': { valence: -0.5, arousal: 0.6 },
    'anxious': { valence: -0.5, arousal: 0.7 },
    'nervous': { valence: -0.4, arousal: 0.6 },
    'panic': { valence: -0.7, arousal: 0.9 },
    'danger': { valence: -0.6, arousal: 0.9 },
    'warning': { valence: -0.4, arousal: 0.7 },
    'alert': { valence: -0.2, arousal: 0.8 },
    'careful': { valence: -0.1, arousal: 0.5 },
    
    // Curiosity / Interest
    'curious': { valence: 0.3, arousal: 0.5 },
    'interested': { valence: 0.4, arousal: 0.4 },
    'wonder': { valence: 0.2, arousal: 0.4 },
    'question': { valence: 0.1, arousal: 0.4 },
    'why': { valence: 0.1, arousal: 0.4 },
    'how': { valence: 0.1, arousal: 0.4 },
    'what': { valence: 0.1, arousal: 0.4 },
    'explore': { valence: 0.3, arousal: 0.5 },
    'discover': { valence: 0.4, arousal: 0.5 },
    'learn': { valence: 0.3, arousal: 0.4 },
    'understand': { valence: 0.2, arousal: 0.3 },
    
    // Calm / Relaxed
    'calm': { valence: 0.2, arousal: 0.1 },
    'relaxed': { valence: 0.3, arousal: 0.1 },
    'peaceful': { valence: 0.4, arousal: 0.1 },
    'quiet': { valence: 0.1, arousal: 0.1 },
    'serene': { valence: 0.4, arousal: 0.1 },
    'tranquil': { valence: 0.3, arousal: 0.1 },
    'gentle': { valence: 0.3, arousal: 0.2 },
    'soft': { valence: 0.2, arousal: 0.1 },
    'slow': { valence: 0.0, arousal: 0.1 },
    'easy': { valence: 0.2, arousal: 0.2 },
    'comfortable': { valence: 0.4, arousal: 0.1 },
    'cozy': { valence: 0.4, arousal: 0.1 },
    
    // Thinking / Cognitive
    'think': { valence: 0.0, arousal: 0.2 },
    'consider': { valence: 0.0, arousal: 0.2 },
    'ponder': { valence: -0.1, arousal: 0.2 },
    'reflect': { valence: -0.1, arousal: 0.1 },
    'analyze': { valence: 0.0, arousal: 0.3 },
    'evaluate': { valence: 0.0, arousal: 0.3 },
    'decide': { valence: 0.0, arousal: 0.3 },
    'maybe': { valence: 0.0, arousal: 0.2 },
    'perhaps': { valence: 0.0, arousal: 0.2 },
    'hmm': { valence: -0.1, arousal: 0.1 },
    'uh': { valence: -0.1, arousal: 0.1 },
    'um': { valence: -0.1, arousal: 0.1 },
    
    // Emphasis / Intensity
    'really': { valence: 0.1, arousal: 0.4 },
    'very': { valence: 0.1, arousal: 0.3 },
    'extremely': { valence: 0.1, arousal: 0.5 },
    'absolutely': { valence: 0.1, arousal: 0.4 },
    'definitely': { valence: 0.1, arousal: 0.4 },
    'certainly': { valence: 0.1, arousal: 0.3 },
    'important': { valence: 0.1, arousal: 0.4 },
    'critical': { valence: 0.0, arousal: 0.5 },
    'urgent': { valence: -0.2, arousal: 0.8 },
    'must': { valence: 0.0, arousal: 0.5 },
    'need': { valence: 0.0, arousal: 0.4 },
    '!': { valence: 0.1, arousal: 0.4 },
    
    // Greetings
    'hello': { valence: 0.4, arousal: 0.3 },
    'hi': { valence: 0.3, arousal: 0.3 },
    'hey': { valence: 0.3, arousal: 0.3 },
    'welcome': { valence: 0.5, arousal: 0.3 },
    'greetings': { valence: 0.3, arousal: 0.2 },
    'good morning': { valence: 0.4, arousal: 0.2 },
    'good evening': { valence: 0.3, arousal: 0.2 },
    
    // Farewells
    'goodbye': { valence: 0.1, arousal: 0.2 },
    'bye': { valence: 0.0, arousal: 0.2 },
    'see you': { valence: 0.2, arousal: 0.2 },
    'farewell': { valence: 0.0, arousal: 0.2 },
    'take care': { valence: 0.3, arousal: 0.2 },
  },
  fr: {
    // Joie / Positif
    'heureux': { valence: 0.8, arousal: 0.6 },
    'joyeux': { valence: 0.8, arousal: 0.6 },
    'content': { valence: 0.6, arousal: 0.4 },
    'ravi': { valence: 0.8, arousal: 0.5 },
    'merveilleux': { valence: 0.8, arousal: 0.5 },
    'formidable': { valence: 0.7, arousal: 0.6 },
    'génial': { valence: 0.7, arousal: 0.7 },
    'super': { valence: 0.6, arousal: 0.5 },
    'excellent': { valence: 0.7, arousal: 0.5 },
    'parfait': { valence: 0.7, arousal: 0.4 },
    'magnifique': { valence: 0.6, arousal: 0.3 },
    'beau': { valence: 0.5, arousal: 0.3 },
    'joli': { valence: 0.4, arousal: 0.2 },
    'aime': { valence: 0.7, arousal: 0.4 },
    'adore': { valence: 0.9, arousal: 0.5 },
    'apprécie': { valence: 0.5, arousal: 0.3 },
    'sourire': { valence: 0.6, arousal: 0.3 },
    'rire': { valence: 0.7, arousal: 0.5 },
    'célébrer': { valence: 0.7, arousal: 0.6 },
    'réussite': { valence: 0.6, arousal: 0.5 },
    'gagner': { valence: 0.7, arousal: 0.6 },
    'victoire': { valence: 0.7, arousal: 0.6 },
    
    // Tristesse / Négatif
    'triste': { valence: -0.7, arousal: 0.2 },
    'malheureux': { valence: -0.7, arousal: 0.2 },
    'déprimé': { valence: -0.8, arousal: 0.1 },
    'misérable': { valence: -0.8, arousal: 0.2 },
    'déçu': { valence: -0.5, arousal: 0.3 },
    'contrarié': { valence: -0.5, arousal: 0.4 },
    'fâché': { valence: -0.6, arousal: 0.6 },
    'furieux': { valence: -0.8, arousal: 0.8 },
    'frustré': { valence: -0.6, arousal: 0.6 },
    'énervé': { valence: -0.5, arousal: 0.6 },
    'déteste': { valence: -0.9, arousal: 0.7 },
    'n\'aime pas': { valence: -0.5, arousal: 0.3 },
    'terrible': { valence: -0.7, arousal: 0.5 },
    'affreux': { valence: -0.8, arousal: 0.5 },
    'horrible': { valence: -0.8, arousal: 0.5 },
    'mauvais': { valence: -0.5, arousal: 0.3 },
    'pire': { valence: -0.8, arousal: 0.5 },
    'pleurer': { valence: -0.6, arousal: 0.4 },
    'larmes': { valence: -0.6, arousal: 0.3 },
    
    // Peur / Alerte
    'peur': { valence: -0.7, arousal: 0.8 },
    'effrayé': { valence: -0.7, arousal: 0.9 },
    'terrifié': { valence: -0.8, arousal: 0.9 },
    'inquiet': { valence: -0.5, arousal: 0.6 },
    'anxieux': { valence: -0.5, arousal: 0.7 },
    'nerveux': { valence: -0.4, arousal: 0.6 },
    'panique': { valence: -0.7, arousal: 0.9 },
    'danger': { valence: -0.6, arousal: 0.9 },
    'attention': { valence: -0.2, arousal: 0.7 },
    'alerte': { valence: -0.2, arousal: 0.8 },
    'prudence': { valence: -0.1, arousal: 0.5 },
    
    // Curiosité / Intérêt
    'curieux': { valence: 0.3, arousal: 0.5 },
    'intéressé': { valence: 0.4, arousal: 0.4 },
    'merveille': { valence: 0.2, arousal: 0.4 },
    'question': { valence: 0.1, arousal: 0.4 },
    'pourquoi': { valence: 0.1, arousal: 0.4 },
    'comment': { valence: 0.1, arousal: 0.4 },
    'quoi': { valence: 0.1, arousal: 0.4 },
    'explorer': { valence: 0.3, arousal: 0.5 },
    'découvrir': { valence: 0.4, arousal: 0.5 },
    'apprendre': { valence: 0.3, arousal: 0.4 },
    'comprendre': { valence: 0.2, arousal: 0.3 },
    
    // Calme / Détendu
    'calme': { valence: 0.2, arousal: 0.1 },
    'détendu': { valence: 0.3, arousal: 0.1 },
    'paisible': { valence: 0.4, arousal: 0.1 },
    'tranquille': { valence: 0.2, arousal: 0.1 },
    'serein': { valence: 0.4, arousal: 0.1 },
    'doux': { valence: 0.3, arousal: 0.2 },
    'lent': { valence: 0.0, arousal: 0.1 },
    'facile': { valence: 0.2, arousal: 0.2 },
    'confortable': { valence: 0.4, arousal: 0.1 },
    'agréable': { valence: 0.4, arousal: 0.2 },
    
    // Réflexion / Cognitive
    'penser': { valence: 0.0, arousal: 0.2 },
    'réfléchir': { valence: 0.0, arousal: 0.2 },
    'considérer': { valence: 0.0, arousal: 0.2 },
    'analyser': { valence: 0.0, arousal: 0.3 },
    'évaluer': { valence: 0.0, arousal: 0.3 },
    'décider': { valence: 0.0, arousal: 0.3 },
    'peut-être': { valence: 0.0, arousal: 0.2 },
    'hmm': { valence: -0.1, arousal: 0.1 },
    'euh': { valence: -0.1, arousal: 0.1 },
    
    // Emphase / Intensité
    'vraiment': { valence: 0.1, arousal: 0.4 },
    'très': { valence: 0.1, arousal: 0.3 },
    'extrêmement': { valence: 0.1, arousal: 0.5 },
    'absolument': { valence: 0.1, arousal: 0.4 },
    'certainement': { valence: 0.1, arousal: 0.3 },
    'important': { valence: 0.1, arousal: 0.4 },
    'critique': { valence: 0.0, arousal: 0.5 },
    'urgent': { valence: -0.2, arousal: 0.8 },
    'doit': { valence: 0.0, arousal: 0.5 },
    'besoin': { valence: 0.0, arousal: 0.4 },
    '!': { valence: 0.1, arousal: 0.4 },
    
    // Salutations
    'bonjour': { valence: 0.4, arousal: 0.3 },
    'salut': { valence: 0.3, arousal: 0.3 },
    'bienvenue': { valence: 0.5, arousal: 0.3 },
    'bonsoir': { valence: 0.3, arousal: 0.2 },
    
    // Au revoir
    'au revoir': { valence: 0.1, arousal: 0.2 },
    'bye': { valence: 0.0, arousal: 0.2 },
    'à plus': { valence: 0.2, arousal: 0.2 },
    'adieu': { valence: 0.0, arousal: 0.2 },
    'prends soin': { valence: 0.3, arousal: 0.2 },
  },
  ar: {
    // فرح / إيجابي
    'سعيد': { valence: 0.8, arousal: 0.6 },
    'فرحان': { valence: 0.8, arousal: 0.6 },
    'مبسوط': { valence: 0.7, arousal: 0.5 },
    'ممتاز': { valence: 0.7, arousal: 0.5 },
    'رائع': { valence: 0.7, arousal: 0.6 },
    'جميل': { valence: 0.6, arousal: 0.3 },
    'مدهش': { valence: 0.7, arousal: 0.6 },
    'مذهل': { valence: 0.7, arousal: 0.7 },
    'محبوب': { valence: 0.7, arousal: 0.4 },
    'أحب': { valence: 0.9, arousal: 0.5 },
    'أعجب': { valence: 0.6, arousal: 0.4 },
    'استمتع': { valence: 0.5, arousal: 0.3 },
    'أضحك': { valence: 0.7, arousal: 0.5 },
    'أبتسم': { valence: 0.6, arousal: 0.3 },
    'أحتفل': { valence: 0.7, arousal: 0.6 },
    'نجاح': { valence: 0.6, arousal: 0.5 },
    'فوز': { valence: 0.7, arousal: 0.6 },
    'انتصار': { valence: 0.7, arousal: 0.6 },
    'مثالي': { valence: 0.7, arousal: 0.4 },
    
    // حزن / سلبي
    'حزين': { valence: -0.7, arousal: 0.2 },
    'مكتئب': { valence: -0.8, arousal: 0.1 },
    'تعيس': { valence: -0.8, arousal: 0.2 },
    'مخيب': { valence: -0.5, arousal: 0.3 },
    'منزعج': { valence: -0.5, arousal: 0.4 },
    'غاضب': { valence: -0.7, arousal: 0.8 },
    'غضب': { valence: -0.7, arousal: 0.8 },
    'محبوط': { valence: -0.6, arousal: 0.6 },
    'متضايق': { valence: -0.4, arousal: 0.5 },
    'أكره': { valence: -0.9, arousal: 0.7 },
    'لا أحب': { valence: -0.5, arousal: 0.3 },
    'سيء': { valence: -0.5, arousal: 0.3 },
    'فظيع': { valence: -0.7, arousal: 0.5 },
    'مريع': { valence: -0.8, arousal: 0.5 },
    'بشع': { valence: -0.8, arousal: 0.5 },
    'أسوأ': { valence: -0.8, arousal: 0.5 },
    'أبكي': { valence: -0.6, arousal: 0.4 },
    'دموع': { valence: -0.6, arousal: 0.3 },
    
    // خوف / تنبيه
    'خائف': { valence: -0.7, arousal: 0.8 },
    'مرعوب': { valence: -0.8, arousal: 0.9 },
    'قلق': { valence: -0.5, arousal: 0.6 },
    'متوتر': { valence: -0.4, arousal: 0.6 },
    'ذعر': { valence: -0.7, arousal: 0.9 },
    'خطر': { valence: -0.6, arousal: 0.9 },
    'تحذير': { valence: -0.4, arousal: 0.7 },
    'تنبيه': { valence: -0.2, arousal: 0.8 },
    'حذر': { valence: -0.1, arousal: 0.5 },
    'انتباه': { valence: 0.0, arousal: 0.6 },
    
    // فضول / اهتمام
    'فضولي': { valence: 0.3, arousal: 0.5 },
    'مهتم': { valence: 0.4, arousal: 0.4 },
    'أتساءل': { valence: 0.2, arousal: 0.4 },
    'لماذا': { valence: 0.1, arousal: 0.4 },
    'كيف': { valence: 0.1, arousal: 0.4 },
    'ماذا': { valence: 0.1, arousal: 0.4 },
    'أستكشف': { valence: 0.3, arousal: 0.5 },
    'أكتشف': { valence: 0.4, arousal: 0.5 },
    'أتعلم': { valence: 0.3, arousal: 0.4 },
    'أفهم': { valence: 0.2, arousal: 0.3 },
    
    // هدوء / استرخاء
    'هادئ': { valence: 0.2, arousal: 0.1 },
    'مسترخي': { valence: 0.3, arousal: 0.1 },
    'مسالم': { valence: 0.4, arousal: 0.1 },
    'سكون': { valence: 0.1, arousal: 0.1 },
    'سكينة': { valence: 0.3, arousal: 0.1 },
    'لطيف': { valence: 0.3, arousal: 0.2 },
    'بطيء': { valence: 0.0, arousal: 0.1 },
    'سهل': { valence: 0.2, arousal: 0.2 },
    'مريح': { valence: 0.4, arousal: 0.1 },
    'دافئ': { valence: 0.4, arousal: 0.1 },
    
    // تفكير / معرفي
    'أفكر': { valence: 0.0, arousal: 0.2 },
    'أفكر في': { valence: 0.0, arousal: 0.2 },
    'أتأمل': { valence: -0.1, arousal: 0.1 },
    'أحلل': { valence: 0.0, arousal: 0.3 },
    'أقدر': { valence: 0.0, arousal: 0.3 },
    'أقرر': { valence: 0.0, arousal: 0.3 },
    'ربما': { valence: 0.0, arousal: 0.2 },
    'ممكن': { valence: 0.0, arousal: 0.2 },
    'همم': { valence: -0.1, arousal: 0.1 },
    
    // تأكيد / شدة
    'حقاً': { valence: 0.1, arousal: 0.4 },
    'جداً': { valence: 0.1, arousal: 0.3 },
    'بشدة': { valence: 0.1, arousal: 0.5 },
    'إطلاقاً': { valence: 0.1, arousal: 0.4 },
    'بالتأكيد': { valence: 0.1, arousal: 0.3 },
    'مهم': { valence: 0.1, arousal: 0.4 },
    'حرج': { valence: 0.0, arousal: 0.5 },
    'عاجل': { valence: -0.2, arousal: 0.8 },
    'يجب': { valence: 0.0, arousal: 0.5 },
    'أحتاج': { valence: 0.0, arousal: 0.4 },
    '!': { valence: 0.1, arousal: 0.4 },
    
    // تحيات
    'مرحبا': { valence: 0.4, arousal: 0.3 },
    'أهلاً': { valence: 0.4, arousal: 0.3 },
    'أهلاً وسهلاً': { valence: 0.5, arousal: 0.3 },
    'صباح الخير': { valence: 0.4, arousal: 0.2 },
    'مساء الخير': { valence: 0.3, arousal: 0.2 },
    
    // وداع
    'مع السلامة': { valence: 0.1, arousal: 0.2 },
    'وداعاً': { valence: 0.0, arousal: 0.2 },
    'إلى اللقاء': { valence: 0.2, arousal: 0.2 },
    'اعتنِ بنفسك': { valence: 0.3, arousal: 0.2 },
  },
};

const INTENT_PATTERNS: Record<Language, Record<IntentLabel, RegExp[]>> = {
  en: {
    statement: [/^\w+/, /.*\.$/],
    question: [/\?$/, /^(what|where|when|why|how|who|which|whose)\b/i, /\b(is|are|do|does|did|can|could|would|will|should)\b.*\?/i],
    exclamation: [/!$/, /^(wow|oh|ah|hey)\b/i],
    greeting: [/^(hello|hi|hey|greetings|good morning|good evening|good afternoon)\b/i],
    farewell: [/^(goodbye|bye|farewell|see you|take care|later)\b/i],
    hesitation: [/^(um|uh|er|hmm|well)\b/i, /\b(um|uh|er|hmm)\b/],
    backchannel: [/^(yeah|yep|uh-huh|right|okay|ok|sure)\b/i],
    command: [/^(please|kindly|can you|could you|would you)\b/i, /\b(stop|start|go|wait|look|listen)\b.*$/i],
  },
  fr: {
    statement: [/^\w+/, /.*\.$/],
    question: [/\?$/, /^(quoi|où|quand|pourquoi|comment|qui|lequel|laquelle)\b/i, /\b(est|êtes|faites|fait|peux|pourrais|voudrais|feras|devrais)\b.*\?/i],
    exclamation: [/!$/, /^(wah|oh|ah|hé)\b/i],
    greeting: [/^(bonjour|salut|bonsoir|bon après-midi|bienvenue)\b/i],
    farewell: [/^(au revoir|bye|adieu|à plus|à bientôt|salut)\b/i],
    hesitation: [/^(euh|heu|hum|hmm|bon)\b/i, /\b(euh|heu|hum|hmm)\b/],
    backchannel: [/^(oui|ouais|d'accord|ok|okay|exact)\b/i],
    command: [/^(s'il vous plaît|s'il te plaît|peux-tu|pourrais-tu|voudrais-tu)\b/i, /\b(arrête|commence|va|attends|regarde|écoute)\b.*$/i],
  },
  ar: {
    statement: [/^\w+/, /.*\.$/],
    question: [/\?$/, /^(ما|أين|متى|لماذا|كيف|من|أي)\b/i, /\b(هل|هل يمكن|هل تستطيع|هل تريد)\b.*\?/i],
    exclamation: [/!$/, /^(واو|أوه|آه|يا)\b/i],
    greeting: [/^(مرحبا|أهلاً|أهلاً وسهلاً|صباح الخير|مساء الخير)\b/i],
    farewell: [/^(مع السلامة|وداعاً|إلى اللقاء|مع السلامة)\b/i],
    hesitation: [/^(هم|أه|إيه|مم)\b/i, /\b(هم|أه|إيه|مم)\b/],
    backchannel: [/^(نعم|أجل|حسناً|طيب|موافق)\b/i],
    command: [/^(من فضلك|لو سمحت|هل يمكنك|تستطيع|تريد)\b/i, /\b(توقف|ابدأ|اذهب|انتظر|انظر|استمع)\b.*$/i],
  },
};

const RHETORICAL_MARKERS: Record<Language, string[]> = {
  en: ['actually', 'basically', 'literally', 'seriously', 'honestly', 'frankly', 'clearly', 'obviously', 'essentially', 'virtually', 'practically', 'simply', 'just', 'really', 'truly'],
  fr: ['en fait', 'en réalité', 'littéralement', 'sérieusement', 'honnêtement', 'franchement', 'clairement', 'évidemment', 'essentiellement', 'virtuellement', 'pratiquement', 'simplement', 'juste', 'vraiment', 'réellement'],
  ar: ['في الحقيقة', 'في الواقع', 'حرفياً', 'بجدية', 'بصراحة', 'بوضوح', 'بشكل واضح', 'أساسياً', 'فعلياً', 'عملياً', 'ببساطة', 'فقط', 'حقاً', 'بصدق'],
};

export class AffectiveAnalyzer {
  private language: Language;

  constructor(language: Language = 'en') {
    this.language = language;
  }

  setLanguage(lang: Language): void {
    this.language = lang;
  }

  analyze(text: string): ParsedInput {
    const cleanText = text.trim();
    const words = this.tokenize(cleanText);
    const lowerText = cleanText.toLowerCase();

    const affective = this.analyzeSentiment(words, lowerText, cleanText);
    const intent = this.classifyIntent(cleanText);
    const prosody = this.extractProsody(cleanText, words);
    const linguistic = this.extractLinguistic(cleanText, words, lowerText);

    return {
      text: cleanText,
      language: this.language,
      affective,
      intent,
      prosody,
      linguistic,
      timestamp: Date.now(),
    };
  }

  private tokenize(text: string): string[] {
    if (this.language === 'ar') {
      return text.split(/[\s،؛؟!]+/).filter(w => w.length > 0);
    }
    return text.split(/[\s.,!?;:]+/).filter(w => w.length > 0);
  }

  private analyzeSentiment(words: string[], lowerText: string, originalText: string): AffectiveVector {
    const lexicon = EMOTION_LEXICONS[this.language];
    let valenceSum = 0;
    let arousalSum = 0;
    let matchCount = 0;

    for (const word of words) {
      const cleanWord = word.toLowerCase().replace(/[.,!?;:،؛؟!]/g, '');
      if (lexicon[cleanWord]) {
        valenceSum += lexicon[cleanWord].valence;
        arousalSum += lexicon[cleanWord].arousal;
        matchCount++;
      }
    }

    // Check for multi-word phrases
    for (const [phrase, values] of Object.entries(lexicon)) {
      if (phrase.includes(' ') && lowerText.includes(phrase)) {
        valenceSum += values.valence;
        arousalSum += values.arousal;
        matchCount++;
      }
    }

    // Exclamation marks boost arousal
    const exclamationCount = (originalText.match(/!/g) || []).length;
    const questionCount = (originalText.match(/\?/g) || []).length;

    let valence = matchCount > 0 ? valenceSum / matchCount : 0;
    let arousal = matchCount > 0 ? arousalSum / matchCount : 0.2;

    arousal += exclamationCount * 0.1;
    arousal += questionCount * 0.05;

    // Clamp
    valence = Math.max(-1, Math.min(1, valence));
    arousal = Math.max(0, Math.min(1, arousal));

    return { valence, arousal, dominance: 0.5 };
  }

  private classifyIntent(text: string): IntentLabel {
    const patterns = INTENT_PATTERNS[this.language];
    const lowerText = text.toLowerCase().trim();

    for (const [intent, regexes] of Object.entries(patterns)) {
      for (const regex of regexes) {
        if (regex.test(lowerText)) {
          return intent as IntentLabel;
        }
      }
    }
    return 'statement';
  }

  private extractProsody(text: string, words: string[]): ProsodyFeatures {
    // Simulated prosody extraction from text patterns
    const wordCount = words.length;
    
    // Estimate speech rate (words per second)
    const estimatedDuration = wordCount * 0.3 + (text.match(/[.!?]/g) || []).length * 0.5;
    const speechRate = wordCount / Math.max(1, estimatedDuration);

    // Pitch variation from punctuation and emphasis
    const hasPitchAccent = /\b[A-Z]{2,}\b/.test(text) || /\*.+\*/.test(text) || /_.+_/.test(text);
    const isQuestionInflection = text.trim().endsWith('?');
    
    // Pause estimation
    const sentenceCount = (text.match(/[.!?]+/g) || []).length;
    const pauseCount = Math.max(0, sentenceCount - 1);
    const pauseDuration = pauseCount * 300;

    // Energy from caps and emphasis
    const capsWords = (text.match(/\b[A-Z]{2,}\b/g) || []).length;
    const emphasisMarkers = (text.match(/(\*.+?\*)|(_.+?_)/g) || []).length;
    const energyBoost = (capsWords + emphasisMarkers) * 2;

    return {
      speechRate,
      pitchMean: 120 + energyBoost * 5,
      pitchStd: hasPitchAccent ? 25 : 15,
      pitchRange: hasPitchAccent ? 60 : 30,
      energyMean: -20 + energyBoost,
      energyStd: 5 + energyBoost * 0.5,
      pauseCount,
      pauseDuration,
      hasPitchAccent,
      isQuestionInflection,
      emphasisPositions: this.findEmphasisPositions(words),
    };
  }

  private findEmphasisPositions(words: string[]): number[] {
    const positions: number[] = [];
    words.forEach((word, i) => {
      const clean = word.replace(/[.,!?;:،؛؟!]/g, '');
      if (/^[A-Z]{2,}$/.test(clean) || /^\*.+\*$/.test(clean) || /^_.+_$/.test(clean)) {
        positions.push(i);
      }
    });
    return positions;
  }

  private extractLinguistic(text: string, words: string[], lowerText: string): LinguisticFeatures {
    const emphasisTokens: string[] = [];
    const rhetoricalMarkers: string[] = [];

    words.forEach(word => {
      const clean = word.replace(/[.,!?;:،؛؟!]/g, '');
      if (/^[A-Z]{2,}$/.test(clean) || /^\*.+\*$/.test(clean) || /^_.+_$/.test(clean)) {
        emphasisTokens.push(clean.replace(/[*_]/g, ''));
      }
    });

    const markers = RHETORICAL_MARKERS[this.language];
    for (const marker of markers) {
      if (lowerText.includes(marker.toLowerCase())) {
        rhetoricalMarkers.push(marker);
      }
    }

    const syllableCount = this.estimateSyllables(words);
    const clauseCount = (text.match(/[,.؛،]/g) || []).length + 1;

    return {
      emphasisTokens,
      rhetoricalMarkers,
      syllableCount,
      wordCount: words.length,
      clauseCount,
      avgWordLength: words.reduce((sum, w) => sum + w.length, 0) / Math.max(1, words.length),
    };
  }

  private estimateSyllables(words: string[]): number {
    let count = 0;
    for (const word of words) {
      const clean = word.toLowerCase().replace(/[^a-zàâäéèêëïîôöùûüÿç]/g, '');
      if (this.language === 'ar') {
        count += Math.max(1, clean.length / 2.5);
      } else {
        count += Math.max(1, clean.replace(/[^aeiouyàâäéèêëïîôöùûüÿ]/g, '').length);
      }
    }
    return count;
  }

  mapToEmotionalState(affective: AffectiveVector): EmotionalState {
    const { valence, arousal } = affective;
    
    if (arousal > 0.6 && valence > 0.3) return 'joy';
    if (arousal > 0.5 && valence < -0.1) return 'alert';
    if (arousal > 0.4 && Math.abs(valence) < 0.3) return 'emphasis';
    if (arousal < 0.3 && valence > -0.1) return 'calm';
    if (arousal < 0.3 && valence < -0.1) return 'thinking';
    if (arousal > 0.3 && valence > 0.1) return 'curiosity';
    return 'neutral';
  }

  getModulationParams(state: EmotionalState): ModulationParams {
    const params: Record<EmotionalState, ModulationParams> = {
      joy: { velocityScale: 1.3, amplitudeScale: 1.4, attackTime: 0.15, decayTime: 0.4, oscillationFreq: 1.2 },
      curiosity: { velocityScale: 1.1, amplitudeScale: 1.1, attackTime: 0.25, decayTime: 0.5, oscillationFreq: 1.0 },
      emphasis: { velocityScale: 1.8, amplitudeScale: 1.6, attackTime: 0.05, decayTime: 0.2, oscillationFreq: 0.8 },
      calm: { velocityScale: 0.7, amplitudeScale: 0.6, attackTime: 0.5, decayTime: 1.0, oscillationFreq: 0.6 },
      thinking: { velocityScale: 0.5, amplitudeScale: 0.3, attackTime: 0.8, decayTime: 1.5, oscillationFreq: 0.3 },
      alert: { velocityScale: 1.5, amplitudeScale: 1.2, attackTime: 0.1, decayTime: 0.3, oscillationFreq: 1.5 },
      neutral: { velocityScale: 1.0, amplitudeScale: 1.0, attackTime: 0.3, decayTime: 0.5, oscillationFreq: 1.0 },
    };
    return params[state] || params.neutral;
  }
}

// Export singleton instance
export const affectiveAnalyzer = new AffectiveAnalyzer('en');