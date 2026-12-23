import type { Locale } from '../../../../../packages/contracts/src/airport'
import { getCatalogProducts, type StockStatus } from './catalog-adapter.ts'

export type HomepageProduct = {
  id: string
  slug?: string
  brand: string
  name: string
  price: number
  previousPrice?: number
  badge?: string
  tag?: string
  stockStatus?: StockStatus
  stockQuantity?: number
  ageRestricted?: boolean
  category: 'fragrance' | 'alcohol' | 'duty-free'
  image: string
  href: string
}

export type HomepageCategoryCard = {
  id: string
  title: string
  action: string
  tone: 'teal' | 'sand' | 'indigo' | 'emerald'
  image: string
  href: string
}

export type HomepageCampaignSlide = {
  id: string
  title: string
  subtitle: string
  ctaLabel: string
  href: string
  theme: 'rose' | 'cream' | 'blush'
  image: string
}

export type HomepageShuttleService = {
  id: string
  route: string
  duration: string
  frequency: string
  priceAed: number
  badge: string
  description: string
  href: string
}

export type HomepageFeaturePromo = {
  eyebrow: string
  title: string
  highlight: string
  ctaLabel: string
  href: string
  image: string
}

export type HomepageContent = {
  locale: Locale
  /** Clearly flags local mock data until backend WPGraphQL / WooGraphQL contracts are approved. */
  isMockData: boolean
  mockNotice: string
  seo: {
    title: string
    description: string
    keywords: string[]
  }
  hero: {
    eyebrow: string
    title: string
    subtitle: string
    primaryCta: { label: string; href: string }
    secondaryCta: { label: string; href: string }
    searchLabel: string
    searchPlaceholder: string
  }
  sections: {
    campaignsTitle: string
    servicesTitle: string
    servicesSubtitle: string
    shuttleTitle: string
    shuttleSubtitle: string
    categoriesTitle: string
    categoriesSubtitle: string
    featuredProductsTitle: string
    featuredProductsSubtitle: string
    brandsTitle: string
    exploreTitle: string
    exploreSubtitle: string
    loadingLabel: string
    errorTitle: string
    errorBody: string
    retryLabel: string
    viewDetailsLabel: string
    fromLabel: string
  }
  campaigns: HomepageCampaignSlide[]
  categories: HomepageCategoryCard[]
  featuredProducts: HomepageProduct[]
  shuttleServices: HomepageShuttleService[]
  featurePromo: HomepageFeaturePromo
  brands: { id: string; name: string; logo: string }[]
}

const MOCK_HOMEPAGE_EN: HomepageContent = {
  locale: 'en',
  isMockData: true,
  mockNotice: 'Mock catalog & shuttle preview — live WordPress/WooCommerce contracts pending Phase 3–4.',
  seo: {
    title: 'Zayed International Airport (AUH) — Digital Commerce',
    description:
      'Shop duty-free, book Airport Express shuttles, and explore passenger services at Zayed International Airport (AUH).',
    keywords: [
      'Zayed International Airport',
      'AUH',
      'Abu Dhabi airport',
      'duty free shopping',
      'Airport Express shuttle',
      'airport lounges',
    ],
  },
  hero: {
    eyebrow: 'Welcome to AUH',
    title: 'Zayed International Airport',
    subtitle:
      'Everything you need for your journey: duty-free shopping, Airport Express shuttles, lounges, parking, and passenger services — in one place.',
    primaryCta: { label: 'Explore Airport Express', href: '/services/shuttle' },
    secondaryCta: { label: 'Browse Duty Free', href: '/shopping' },
    searchLabel: 'Quick airport search',
    searchPlaceholder: 'Search products, brands, or shuttle routes',
  },
  sections: {
    campaignsTitle: 'Seasonal Duty-Free Promotions',
    servicesTitle: 'Popular passenger services',
    servicesSubtitle: 'Quick access to the tools and amenities travellers use most at AUH.',
    shuttleTitle: 'Airport Express Shuttle Services',
    shuttleSubtitle:
      'Direct air-conditioned transfers connecting Terminal A with Abu Dhabi and Dubai. Mock schedules shown until booking API integration.',
    categoriesTitle: 'Shop by category',
    categoriesSubtitle: 'Order online and collect in-store before departure or on arrival.',
    featuredProductsTitle: 'Featured Duty-Free Picks',
    featuredProductsSubtitle:
      'Curated fragrances and travel exclusives. Local mock pricing shown until WooGraphQL contract approval.',
    brandsTitle: 'Featured Duty-Free Brands',
    exploreTitle: 'Explore by journey pillar',
    exploreSubtitle: 'Browse the full airport experience — from flights to shopping and passenger care.',
    loadingLabel: 'Loading airport storefront preview…',
    errorTitle: 'Unable to load storefront preview',
    errorBody: 'Please try again. If the issue persists, check your connection.',
    retryLabel: 'Try again',
    viewDetailsLabel: 'View details',
    fromLabel: 'From',
  },
  campaigns: [
    {
      id: 'summer-sale',
      title: 'SUMMER BIG SALE UP TO 50% OFF',
      subtitle: 'Shop travel-exclusive fragrances and luxury gifts at airport prices.',
      ctaLabel: 'Explore offers',
      href: '/shopping',
      theme: 'rose',
      image: '/assets/shopping/campaign-bottles.png',
    },
    {
      id: 'exclusive-collection',
      title: 'EXCLUSIVE COLLECTIONS UP TO 40% OFF',
      subtitle: 'Discover premium Abu Dhabi Duty Free selections curated for travellers.',
      ctaLabel: 'Shop fragrance',
      href: '/shopping?category=fragrance',
      theme: 'cream',
      image: '/assets/shopping/campaign-bottles.png',
    },
    {
      id: 'new-arrivals',
      title: 'NEW ARRIVALS FROM TOP BRANDS',
      subtitle: 'Click & collect at Terminal A before your flight.',
      ctaLabel: 'Shop spirits (21+)',
      href: '/shopping?category=alcohol',
      theme: 'blush',
      image: '/assets/shopping/campaign-bottles.png',
    },
  ],
  categories: [
    {
      id: 'fragrance',
      title: 'Fragrance & Beauty',
      action: 'Shop Fragrance',
      tone: 'teal',
      image: '/assets/shopping/category-fragrance.png',
      href: '/shopping?category=fragrance',
    },
    {
      id: 'duty-free-exclusives',
      title: 'Alcohol & Spirits (21+)',
      action: 'Shop Alcohol',
      tone: 'sand',
      image: '/assets/shopping/category-alcohols.png',
      href: '/shopping?category=alcohol',
    },
    {
      id: 'luxury-gifting',
      title: 'Signature Scents',
      action: 'Explore Fragrance',
      tone: 'indigo',
      image: '/assets/shopping/category-fragrance-v2.png',
      href: '/shopping?category=fragrance',
    },
    {
      id: 'spirits-collection',
      title: 'Fine Spirits (21+)',
      action: 'Explore Spirits',
      tone: 'emerald',
      image: '/assets/shopping/category-alcohols-v2.png',
      href: '/shopping?category=alcohol',
    },
  ],
  featuredProducts: getCatalogProducts('en').slice(0, 6),
  shuttleServices: [
    {
      id: 'auh-dubai-ibn-battuta',
      route: 'Terminal A → Dubai (Ibn Battuta)',
      duration: '65 mins',
      frequency: 'Every 60 mins · 24/7',
      priceAed: 35,
      badge: 'Mock Schedule',
      description: 'Direct Airport Express coach with luggage storage and onboard Wi-Fi.',
      href: '/services/shuttle/auh-dubai-ibn-battuta',
    },
    {
      id: 'auh-abu-dhabi-city',
      route: 'Terminal A → Abu Dhabi City Centre',
      duration: '35 mins',
      frequency: 'Every 30 mins',
      priceAed: 20,
      badge: 'Mock Schedule',
      description: 'Frequent city shuttle stopping at Al Maryah Island and Corniche.',
      href: '/services/shuttle/auh-abu-dhabi-city',
    },
    {
      id: 'auh-yas-island',
      route: 'Terminal A → Yas Island Hotels',
      duration: '15 mins',
      frequency: 'Every 20 mins',
      priceAed: 15,
      badge: 'Mock Schedule',
      description: 'Express transfer to Yas Marina, Ferrari World, and waterfront resorts.',
      href: '/services/shuttle/auh-yas-island',
    },
  ],
  featurePromo: {
    eyebrow: 'New in 2026 · Terminal A Duty Free',
    title: 'New in 2026: YSL:',
    highlight: 'Libre Berry Crush',
    ctaLabel: 'Explore fragrance',
    href: '/shopping/product/ysl-libre-berry-crush',
    image: '/assets/shopping/promo-ysl-libre.png',
  },
  brands: [
    { id: 'balenciaga', name: 'Balenciaga', logo: '/assets/shopping/brands/balenciaga.svg' },
    { id: 'boss', name: 'BOSS', logo: '/assets/shopping/brands/boss.svg' },
    { id: 'burberry', name: 'Burberry', logo: '/assets/shopping/brands/burberry.svg' },
    { id: 'bvlgari', name: 'Bvlgari', logo: '/assets/shopping/brands/bvlgari.svg' },
    { id: 'butlers', name: 'Butlers', logo: '/assets/shopping/brands/butlers.svg' },
    { id: 'bedashing', name: 'Bedashing', logo: '/assets/shopping/brands/bedashing.svg' },
  ],
}

const MOCK_HOMEPAGE_AR: HomepageContent = {
  locale: 'ar',
  isMockData: true,
  mockNotice: 'معاينة بيانات تجريبية للمنتجات والحافلات — التكامل الحي مع ووردبريس ووكومرس في المرحلتين 3 و4.',
  seo: {
    title: 'مطار زايد الدولي (AUH) — التجارة الرقمية',
    description:
      'تسوّق من السوق الحرة، واحجز حافلات مطار إكسبريس، واستكشف خدمات المسافرين في مطار زايد الدولي (AUH).',
    keywords: [
      'مطار زايد الدولي',
      'AUH',
      'مطار أبوظبي',
      'السوق الحرة',
      'حافلة المطار إكسبريس',
      'صالات المطار',
    ],
  },
  hero: {
    eyebrow: 'مرحباً بكم في مطار زايد الدولي',
    title: 'مطار زايد الدولي',
    subtitle:
      'كل ما تحتاجه لرحلتك: التسوق في السوق الحرة، حافلات المطار إكسبريس، الصالات، المواقف، وخدمات المسافرين في مكان واحد.',
    primaryCta: { label: 'استكشف حافلة المطار إكسبريس', href: '/services/shuttle' },
    secondaryCta: { label: 'تصفح السوق الحرة', href: '/shopping' },
    searchLabel: 'بحث سريع في المطار',
    searchPlaceholder: 'ابحث عن المنتجات أو العلامات التجارية أو خطوط الحافلات',
  },
  sections: {
    campaignsTitle: 'عروض السوق الحرة الموسمية',
    servicesTitle: 'الخدمات الأكثر طلباً للمسافرين',
    servicesSubtitle: 'وصول سريع لأهم الأدوات والمرافق التي يستخدمها المسافرون في مطار زايد الدولي.',
    shuttleTitle: 'خدمات حافلة المطار إكسبريس',
    shuttleSubtitle:
      'رحلات مباشرة مكيفة تربط مبنى المسافرين A بأبوظبي ودبي. الجداول المعروضة تجريبية لحين اعتماد واجهة الحجز.',
    categoriesTitle: 'تسوّق حسب الفئة',
    categoriesSubtitle: 'اطلب عبر الإنترنت واستلم مشترياتك من المتجر قبل المغادرة أو عند الوصول.',
    featuredProductsTitle: 'مختارات السوق الحرة المميزة',
    featuredProductsSubtitle:
      'عطور ومختارات حصرية للسفر. الأسعار المعروضة بيانات محلية تجريبية لحين اعتماد عقود WooGraphQL.',
    brandsTitle: 'أبرز العلامات التجارية في السوق الحرة',
    exploreTitle: 'استكشف حسب مراحل رحلتك',
    exploreSubtitle: 'تصفح تجربة المطار الكاملة — من الرحلات إلى التسوق ورعاية المسافرين.',
    loadingLabel: 'جارٍ تحميل معاينة متجر المطار…',
    errorTitle: 'تعذر تحميل معاينة المتجر',
    errorBody: 'يرجى المحاولة مرة أخرى. إذا استمرت المشكلة، تحقق من اتصالك بالإنترنت.',
    retryLabel: 'إعادة المحاولة',
    viewDetailsLabel: 'عرض التفاصيل',
    fromLabel: 'ابتداءً من',
  },
  campaigns: [
    {
      id: 'summer-sale',
      title: 'تخفيضات الصيف الكبرى حتى 50%',
      subtitle: 'تسوّق العطور الحصرية للسفر والهدايا الفاخرة بأسعار السوق الحرة.',
      ctaLabel: 'استكشف العروض',
      href: '/shopping',
      theme: 'rose',
      image: '/assets/shopping/campaign-bottles.png',
    },
    {
      id: 'exclusive-collection',
      title: 'مجموعات حصرية بخصم حتى 40%',
      subtitle: 'اكتشف مختارات السوق الحرة في أبوظبي المصممة خصيصاً للمسافرين.',
      ctaLabel: 'تسوّق العطور',
      href: '/shopping?category=fragrance',
      theme: 'cream',
      image: '/assets/shopping/campaign-bottles.png',
    },
    {
      id: 'new-arrivals',
      title: 'أحدث الإصدارات من أشهر العلامات',
      subtitle: 'اطلب عبر الإنترنت واستلم من مبنى المسافرين A قبل رحلتك.',
      ctaLabel: 'تصفح السوق الحرة',
      href: '/shopping?category=alcohol',
      theme: 'blush',
      image: '/assets/shopping/campaign-bottles.png',
    },
  ],
  categories: [
    {
      id: 'fragrance',
      title: 'العطور والجمال',
      action: 'تسوّق العطور',
      tone: 'teal',
      image: '/assets/shopping/category-fragrance.png',
      href: '/shopping?category=fragrance',
    },
    {
      id: 'duty-free-exclusives',
      title: 'المشروبات الكحولية (21+)',
      action: 'تسوّق القسم',
      tone: 'sand',
      image: '/assets/shopping/category-alcohols.png',
      href: '/shopping?category=alcohol',
    },
    {
      id: 'luxury-gifting',
      title: 'عطور فاخرة للهدايا',
      action: 'استكشف العطور',
      tone: 'indigo',
      image: '/assets/shopping/category-fragrance-v2.png',
      href: '/shopping?category=fragrance',
    },
    {
      id: 'spirits-collection',
      title: 'مختارات السوق الحرة (21+)',
      action: 'تصفح المختارات',
      tone: 'emerald',
      image: '/assets/shopping/category-alcohols-v2.png',
      href: '/shopping?category=alcohol',
    },
  ],
  featuredProducts: getCatalogProducts('ar').slice(0, 6),
  shuttleServices: [
    {
      id: 'auh-dubai-ibn-battuta',
      route: 'مبنى المسافرين A ← دبي (ابن بطوطة)',
      duration: '65 دقيقة',
      frequency: 'كل 60 دقيقة · على مدار الساعة',
      priceAed: 35,
      badge: 'جدول تجريبي',
      description: 'حافلة مطار إكسبريس مباشرة مع مساحة للأمتعة وخدمة واي فاي مجانية.',
      href: '/services/shuttle/auh-dubai-ibn-battuta',
    },
    {
      id: 'auh-abu-dhabi-city',
      route: 'مبنى المسافرين A ← وسط مدينة أبوظبي',
      duration: '35 دقيقة',
      frequency: 'كل 30 دقيقة',
      priceAed: 20,
      badge: 'جدول تجريبي',
      description: 'حافلات منتظمة تتوقف في جزيرة المارية والكورنيش.',
      href: '/services/shuttle/auh-abu-dhabi-city',
    },
    {
      id: 'auh-yas-island',
      route: 'مبنى المسافرين A ← فنادق جزيرة ياس',
      duration: '15 دقيقة',
      frequency: 'كل 20 دقيقة',
      priceAed: 15,
      badge: 'جدول تجريبي',
      description: 'نقل سريع إلى ياس مارينا وعالم فيراري والمنتجعات البحرية.',
      href: '/services/shuttle/auh-yas-island',
    },
  ],
  featurePromo: {
    eyebrow: 'جديد 2026 · السوق الحرة مبنى A',
    title: 'جديد 2026: YSL:',
    highlight: 'ليبر بيري كراش',
    ctaLabel: 'استكشف العطور',
    href: '/shopping/product/ysl-libre-berry-crush',
    image: '/assets/shopping/promo-ysl-libre.png',
  },
  brands: MOCK_HOMEPAGE_EN.brands,
}

/**
 * Typed WordPress content adapter boundary.
 * Returns clearly labeled local mock data until verified WPGraphQL / WooGraphQL
 * homepage and shuttle contracts are enabled in Phases 2–4.
 */
export async function getHomepageContent(locale: Locale): Promise<HomepageContent> {
  return locale === 'ar' ? MOCK_HOMEPAGE_AR : MOCK_HOMEPAGE_EN
}

export function getHomepageContentSync(locale: Locale): HomepageContent {
  return locale === 'ar' ? MOCK_HOMEPAGE_AR : MOCK_HOMEPAGE_EN
}
