import type { Locale } from '../../../../../packages/contracts/src/airport'

export type CatalogCategoryId = 'fragrance' | 'alcohol'
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock'
export type CatalogSortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc'

export type ProductSpec = {
  label: string
  value: string
}

export type CatalogProduct = {
  id: string
  slug: string
  sku: string
  brand: string
  brandSlug: string
  name: string
  category: CatalogCategoryId
  categoryLabel: string
  price: number
  previousPrice?: number
  badge?: string
  tag?: string
  stockStatus: StockStatus
  stockQuantity: number
  featured?: boolean
  ageRestricted?: boolean
  image: string
  gallery: string[]
  description: string
  highlights: string[]
  specs: ProductSpec[]
  collectionNote: string
  href: string
}

export type CatalogCategoryMeta = {
  id: CatalogCategoryId
  label: string
  description: string
  image: string
}

export type CatalogQuery = {
  category?: CatalogCategoryId | 'all'
  brand?: string
  q?: string
  sort?: CatalogSortOption
  page?: number
  pageSize?: number
}

export type CatalogPageResult = {
  locale: Locale
  isMockData: boolean
  items: CatalogProduct[]
  totalItems: number
  page: number
  pageSize: number
  totalPages: number
  availableBrands: { slug: string; name: string; count: number }[]
  categories: (CatalogCategoryMeta & { count: number })[]
}

const IMG = {
  montblanc: '/assets/shopping/products/montblanc.png',
  ysl: '/assets/shopping/products/ysl-libre.png',
  sterling: '/assets/shopping/products/sterling-reserve.png',
  chivas: '/assets/shopping/products/chivas.png',
  martini: '/assets/shopping/products/martini.png',
  daura: '/assets/shopping/products/daura-damm.png',
  catFragrance: '/assets/shopping/category-fragrance.png',
  catAlcohol: '/assets/shopping/category-alcohols.png',
} as const

const CATEGORIES_EN: CatalogCategoryMeta[] = [
  {
    id: 'fragrance',
    label: 'Fragrance',
    description: 'Signature Eau de Parfum, travel exclusives, and luxury gift sets.',
    image: IMG.catFragrance,
  },
  {
    id: 'alcohol',
    label: 'Alcohol',
    description: 'Duty-free aged whiskies, vermouths, and travel-edition spirits (provisional 21+ mock label).',
    image: IMG.catAlcohol,
  },
]

const CATEGORIES_AR: CatalogCategoryMeta[] = [
  {
    id: 'fragrance',
    label: 'العطور',
    description: 'عطور أو دو بارفان الفاخرة وإصدارات السفر الحصرية ومجموعات الهدايا.',
    image: IMG.catFragrance,
  },
  {
    id: 'alcohol',
    label: 'المشروبات الكحولية',
    description: 'مختارات السوق الحرة وإصدارات السفر المحدودة (تصنيف 21+ تجريبي مؤقت).',
    image: IMG.catAlcohol,
  },
]

const CATALOG_EN: CatalogProduct[] = [
  {
    id: 'montblanc-star-oud',
    slug: 'montblanc-star-oud',
    sku: 'MB-SO-125',
    brand: 'Montblanc',
    brandSlug: 'montblanc',
    name: 'Star Oud Eau de Parfum, 125 ml',
    category: 'fragrance',
    categoryLabel: 'Fragrance',
    price: 625,
    previousPrice: 780,
    badge: 'Save 20%',
    tag: 'Top Rated',
    stockStatus: 'in_stock',
    stockQuantity: 18,
    featured: true,
    image: IMG.montblanc,
    gallery: [IMG.montblanc, IMG.ysl, IMG.catFragrance],
    description:
      'A rich woody-spicy composition pairing smoky oud accords with cardamom, cinnamon leaf, and warm amber for long-haul sophistication.',
    highlights: [
      'Terminal A Duty Free exclusive 125 ml flacon',
      'Warm spicy oud and amber signature trail',
      'Complimentary gift sleeve at Terminal A collection desk',
    ],
    specs: [
      { label: 'Brand', value: 'Montblanc' },
      { label: 'Volume', value: '125 ml' },
      { label: 'Concentration', value: 'Eau de Parfum' },
      { label: 'Fragrance Family', value: 'Woody Spicy' },
      { label: 'Origin', value: 'France' },
    ],
    collectionNote: 'Available for Terminal A Duty Free collection (mock availability).',
    href: '/shopping/product/montblanc-star-oud',
  },
  {
    id: 'ysl-libre-90',
    slug: 'ysl-libre-90',
    sku: 'YSL-LB-90',
    brand: 'Yves Saint Laurent',
    brandSlug: 'yves-saint-laurent',
    name: 'Libre Eau de Parfum, 90 ml',
    category: 'fragrance',
    categoryLabel: 'Fragrance',
    price: 480,
    previousPrice: 560,
    badge: 'Save 14%',
    tag: 'Top Rated',
    stockStatus: 'in_stock',
    stockQuantity: 24,
    featured: true,
    image: IMG.ysl,
    gallery: [IMG.ysl, IMG.montblanc, IMG.catFragrance],
    description:
      'French lavender essence meets Moroccan orange blossom and warm musk in Yves Saint Laurent’s iconic statement fragrance.',
    highlights: [
      'Iconic gold Cassandre couture bottle',
      'Floral lavender signature crafted in France',
      'Duty-free travel savings vs. downtown retail',
    ],
    specs: [
      { label: 'Brand', value: 'Yves Saint Laurent' },
      { label: 'Volume', value: '90 ml' },
      { label: 'Concentration', value: 'Eau de Parfum' },
      { label: 'Fragrance Family', value: 'Floral Lavender' },
      { label: 'Origin', value: 'France' },
    ],
    collectionNote: 'Available for Terminal A Duty Free collection (mock availability).',
    href: '/shopping/product/ysl-libre-90',
  },
  {
    id: 'dior-sauvage-60',
    slug: 'dior-sauvage-60',
    sku: 'DIO-SV-60',
    brand: 'Dior',
    brandSlug: 'dior',
    name: 'Sauvage Eau de Parfum, 60 ml',
    category: 'fragrance',
    categoryLabel: 'Fragrance',
    price: 450,
    tag: 'Travel Favourite',
    stockStatus: 'low_stock',
    stockQuantity: 4,
    featured: true,
    image: IMG.montblanc,
    gallery: [IMG.montblanc, IMG.catFragrance, IMG.ysl],
    description:
      'Calabrian bergamot and Sichuan pepper meet sensual ambroxan and Papua New Guinean vanilla absolute in a bold, fresh scent.',
    highlights: [
      'Cabin-friendly 60 ml Eau de Parfum bottle',
      'Limited units remaining in Terminal A stock',
      'Sealed airport duty-free authenticity guarantee',
    ],
    specs: [
      { label: 'Brand', value: 'Dior' },
      { label: 'Volume', value: '60 ml' },
      { label: 'Concentration', value: 'Eau de Parfum' },
      { label: 'Fragrance Family', value: 'Fresh Woody' },
      { label: 'Origin', value: 'France' },
    ],
    collectionNote: 'Low stock at Terminal A Duty Free (mock availability).',
    href: '/shopping/product/dior-sauvage-60',
  },
  {
    id: 'ysl-libre-berry-crush',
    slug: 'ysl-libre-berry-crush',
    sku: 'YSL-BC-90',
    brand: 'Yves Saint Laurent',
    brandSlug: 'yves-saint-laurent',
    name: 'Libre Berry Crush Collector Edition, 90 ml',
    category: 'fragrance',
    categoryLabel: 'Fragrance',
    price: 540,
    badge: 'New in 2026',
    tag: 'Limited Edition',
    stockStatus: 'out_of_stock',
    stockQuantity: 0,
    featured: false,
    image: IMG.ysl,
    gallery: [IMG.ysl, IMG.catFragrance],
    description:
      'A limited 2026 collector release infusing Libre’s signature orange blossom and lavender with bright crushed red berries.',
    highlights: [
      '2026 Terminal A limited collector bottle',
      'Currently out of stock in mock inventory preview',
      'Restock schedule confirmed with live catalog API',
    ],
    specs: [
      { label: 'Brand', value: 'Yves Saint Laurent' },
      { label: 'Volume', value: '90 ml' },
      { label: 'Concentration', value: 'Eau de Parfum' },
      { label: 'Fragrance Family', value: 'Fruity Floral' },
      { label: 'Origin', value: 'France' },
    ],
    collectionNote: 'Currently out of stock (mock availability).',
    href: '/shopping/product/ysl-libre-berry-crush',
  },
  {
    id: 'sterling-reserve-b10',
    slug: 'sterling-reserve-b10',
    sku: 'STR-B10-750',
    brand: 'Sterling Reserve',
    brandSlug: 'sterling-reserve',
    name: 'B10 Premium Blended Whisky, 750 ml',
    category: 'alcohol',
    categoryLabel: 'Alcohol',
    price: 255,
    tag: 'Travel Exclusive',
    stockStatus: 'in_stock',
    stockQuantity: 16,
    featured: true,
    ageRestricted: true,
    image: IMG.sterling,
    gallery: [IMG.sterling, IMG.chivas, IMG.catAlcohol],
    description:
      'Smooth blended Scotch and Indian grain spirits aged in charred oak casks for balanced notes of toasted oak, honey, and peat.',
    highlights: [
      'Provisional mock notice: 21+ age policy pending Legal & Operations approval',
      'Charred oak barrel finish with smooth honeyed notes',
      'Sealed tamper-evident STEB bag for transit passengers',
    ],
    specs: [
      { label: 'Brand', value: 'Sterling Reserve' },
      { label: 'Volume', value: '750 ml' },
      { label: 'Style', value: 'Blended Whisky' },
      { label: 'ABV', value: '42.8%' },
      { label: 'Age Policy (Mock)', value: 'Provisional 21+ (pending approval)' },
    ],
    collectionNote: 'Provisional mock collection note (21+ verification pending Legal & Operations approval).',
    href: '/shopping/product/sterling-reserve-b10',
  },
  {
    id: 'chivas-regal-12',
    slug: 'chivas-regal-12',
    sku: 'CHV-12-1000',
    brand: 'Chivas',
    brandSlug: 'chivas',
    name: 'Chivas Regal 12 Years Old, 1L',
    category: 'alcohol',
    categoryLabel: 'Alcohol',
    price: 195,
    previousPrice: 230,
    badge: 'Save 15%',
    tag: 'Best Seller',
    stockStatus: 'in_stock',
    stockQuantity: 32,
    featured: true,
    ageRestricted: true,
    image: IMG.chivas,
    gallery: [IMG.chivas, IMG.sterling, IMG.catAlcohol],
    description:
      'Rich and generous Speyside blended Scotch whisky matured for at least 12 years with notes of ripe apple, heather honey, and hazelnut.',
    highlights: [
      'Duty-free 1 Litre travel format',
      'Matured minimum 12 years in Scotland',
      'Provisional mock notice: 21+ age policy pending Legal & Operations approval',
    ],
    specs: [
      { label: 'Brand', value: 'Chivas' },
      { label: 'Volume', value: '1000 ml' },
      { label: 'Style', value: 'Blended Scotch Whisky' },
      { label: 'ABV', value: '40%' },
      { label: 'Origin', value: 'Scotland' },
    ],
    collectionNote: 'Provisional mock collection note (21+ verification pending Legal & Operations approval).',
    href: '/shopping/product/chivas-regal-12',
  },
  {
    id: 'martini-bianco',
    slug: 'martini-bianco',
    sku: 'MRT-BI-1000',
    brand: 'Martini',
    brandSlug: 'martini',
    name: 'Bianco Vermouth Travel Edition, 1L',
    category: 'alcohol',
    categoryLabel: 'Alcohol',
    price: 85,
    stockStatus: 'low_stock',
    stockQuantity: 5,
    featured: true,
    ageRestricted: true,
    image: IMG.martini,
    gallery: [IMG.martini, IMG.catAlcohol],
    description:
      'Crisp Italian white wine infused with aromatic alpine herbs and soft vanilla blossoms, crafted in Turin since 1910.',
    highlights: [
      '1 Litre travel edition bottle',
      'Balanced botanical and vanilla aperitivo profile',
      'Provisional mock notice: 21+ age policy pending Legal & Operations approval',
    ],
    specs: [
      { label: 'Brand', value: 'Martini' },
      { label: 'Volume', value: '1000 ml' },
      { label: 'Style', value: 'Bianco Vermouth' },
      { label: 'ABV', value: '15%' },
      { label: 'Origin', value: 'Italy' },
    ],
    collectionNote: 'Low stock — provisional mock collection note (21+ verification pending Legal & Operations approval).',
    href: '/shopping/product/martini-bianco',
  },
  {
    id: 'daura-damm',
    slug: 'daura-damm',
    sku: 'DAU-LG-6PK',
    brand: 'Daura Damm',
    brandSlug: 'daura-damm',
    name: 'Gluten-Free Mediterranean Lager Pack',
    category: 'alcohol',
    categoryLabel: 'Alcohol',
    price: 68,
    tag: 'New Arrival',
    stockStatus: 'in_stock',
    stockQuantity: 14,
    featured: false,
    ageRestricted: true,
    image: IMG.daura,
    gallery: [IMG.daura, IMG.catAlcohol],
    description:
      'Award-winning Barcelona lager brewed with real barley malt and certified gluten-free (<3 ppm) for crisp Mediterranean refreshment.',
    highlights: [
      'Certified gluten-free Mediterranean lager',
      'Duty-free multi-pack travel format',
      'Provisional mock notice: 21+ age policy pending Legal & Operations approval',
    ],
    specs: [
      { label: 'Brand', value: 'Daura Damm' },
      { label: 'Format', value: '6 × 330 ml' },
      { label: 'Style', value: 'Mediterranean Lager' },
      { label: 'ABV', value: '5.4%' },
      { label: 'Origin', value: 'Spain' },
    ],
    collectionNote: 'Provisional mock collection note (21+ verification pending Legal & Operations approval).',
    href: '/shopping/product/daura-damm',
  },
]

const CATALOG_AR: CatalogProduct[] = [
  {
    ...CATALOG_EN[0],
    brand: 'مون بلان',
    name: 'عطر ستار عود أو دو بارفان، 125 مل',
    categoryLabel: 'العطور',
    badge: 'وفر 20%',
    tag: 'الأعلى تقييماً',
    description:
      'تركيبة خشبية متبلة غنية تمزج نفحات العود المدخن مع الهيل وأوراق القرفة والعنبر الدافئ لإطلالة راقية أثناء السفر.',
    highlights: [
      'إصدار حصري للسوق الحرة في مبنى المسافرين A بحجم 125 مل',
      'ثبات طويل بنفحات العود والعنبر الدافئ',
      'تغليف هدايا مجاني عند الاستلام من مبنى المسافرين A',
    ],
    specs: [
      { label: 'العلامة التجارية', value: 'مون بلان' },
      { label: 'الحجم', value: '125 مل' },
      { label: 'التركيز', value: 'أو دو بارفان' },
      { label: 'العائلة العطرية', value: 'خشبي متبل' },
      { label: 'بلد المنشأ', value: 'فرنسا' },
    ],
    collectionNote: 'متوفر للاستلام من السوق الحرة في مبنى المسافرين A (بيانات تجريبية).',
  },
  {
    ...CATALOG_EN[1],
    brand: 'إيف سان لوران',
    name: 'عطر ليبر أو دو بارفان، 90 مل',
    categoryLabel: 'العطور',
    badge: 'وفر 14%',
    tag: 'الأعلى تقييماً',
    description:
      'خلاصة اللافندر الفرنسي تلتقي بزهر البرتقال المغربي والمسك الدافئ في العطر الأيقوني من إيف سان لوران.',
    highlights: [
      'زجاجة كاساندر الذهبية الأيقونية',
      'عطر زهري فاخر صُنع في فرنسا',
      'توفير حصري في السوق الحرة مقارنة بالمتاجر الخارجية',
    ],
    specs: [
      { label: 'العلامة التجارية', value: 'إيف سان لوران' },
      { label: 'الحجم', value: '90 مل' },
      { label: 'التركيز', value: 'أو دو بارفان' },
      { label: 'العائلة العطرية', value: 'زهري لافندر' },
      { label: 'بلد المنشأ', value: 'فرنسا' },
    ],
    collectionNote: 'متوفر للاستلام من السوق الحرة في مبنى المسافرين A (بيانات تجريبية).',
  },
  {
    ...CATALOG_EN[2],
    brand: 'ديور',
    name: 'عطر سوفاج أو دو بارفان، 60 مل',
    categoryLabel: 'العطور',
    tag: 'مفضل للمسافرين',
    description:
      'برغموت كالابريا وفلفل سيتشوان يمتزجان مع الأمبروكسان والفانيليا في عطر منعش وجريء.',
    highlights: [
      'حجم 60 مل مناسب لحقيبة السفر',
      'كمية محدودة متبقية في مخزون مبنى المسافرين A',
      'ضمان الأصالة المختومة من السوق الحرة بالمطار',
    ],
    specs: [
      { label: 'العلامة التجارية', value: 'ديور' },
      { label: 'الحجم', value: '60 مل' },
      { label: 'التركيز', value: 'أو دو بارفان' },
      { label: 'العائلة العطرية', value: 'خشبي منعش' },
      { label: 'بلد المنشأ', value: 'فرنسا' },
    ],
    collectionNote: 'مخزون منخفض في السوق الحرة بمبنى المسافرين A (بيانات تجريبية).',
  },
  {
    ...CATALOG_EN[3],
    brand: 'إيف سان لوران',
    name: 'إصدار ليبر بيري كراش المحدود، 90 مل',
    categoryLabel: 'العطور',
    badge: 'جديد 2026',
    tag: 'إصدار محدود',
    description:
      'إصدار محدود لعام 2026 يجمع بين زهر البرتقال واللافندر ونفحات التوت الأحمر المنعشة.',
    highlights: [
      'زجاجة إصدار محدود لعام 2026 في مبنى المسافرين A',
      'غير متوفر حالياً في معاينة المخزون التجريبي',
      'سيتم تحديث التوفر عند ربط واجهة الكتالوج الحية',
    ],
    specs: [
      { label: 'العلامة التجارية', value: 'إيف سان لوران' },
      { label: 'الحجم', value: '90 مل' },
      { label: 'التركيز', value: 'أو دو بارفان' },
      { label: 'العائلة العطرية', value: 'زهري فاكهي' },
      { label: 'بلد المنشأ', value: 'فرنسا' },
    ],
    collectionNote: 'غير متوفر حالياً (بيانات تجريبية).',
  },
  {
    ...CATALOG_EN[4],
    brand: 'ستيرلنغ ريزيرف',
    name: 'ستيرلنغ ريزيرف B10 إصدار السفر، 750 مل',
    categoryLabel: 'المشروبات الكحولية',
    tag: 'حصري للسفر',
    description:
      'مزيج متوازن معتّق في براميل البلوط مع نفحات العسل والخشب المحمص (مخصص للبالغين 21+ فقط).',
    highlights: [
      'إشعار تجريبي مؤقت: سياسة العمر 21+ وحدود الإعفاء قيد اعتماد الشؤون القانونية والعمليات',
      'معتّق في براميل البلوط بنكهة متوازنة',
      'حقيبة أمان مختومة لركاب الترانزيت',
    ],
    specs: [
      { label: 'العلامة التجارية', value: 'ستيرلنغ ريزيرف' },
      { label: 'الحجم', value: '750 مل' },
      { label: 'النوع', value: 'ويسكي ممزوج' },
      { label: 'نسبة الكحول', value: '42.8%' },
      { label: 'سياسة العمر (تجريبي)', value: '21+ مؤقت (قيد الاعتماد)' },
    ],
    collectionNote: 'ملاحظة استلام تجريبية مؤقتة (قواعد التحقق 21+ قيد اعتماد الشؤون القانونية والعمليات).',
  },
  {
    ...CATALOG_EN[5],
    brand: 'شيفاز',
    name: 'شيفاز ريجال 12 عاماً، 1 لتر',
    categoryLabel: 'المشروبات الكحولية',
    badge: 'وفر 15%',
    tag: 'الأكثر مبيعاً',
    description:
      'إصدار السفر سعة 1 لتر معتّق لمدة 12 عاماً على الأقل في اسكتلندا بنفحات العسل والبندق (للبالغين 21+ فقط).',
    highlights: [
      'حجم السفر الحصري سعة 1 لتر',
      'معتّق لمدة 12 عاماً على الأقل في اسكتلندا',
      'إشعار تجريبي مؤقت: سياسة العمر 21+ وحدود الإعفاء قيد اعتماد الشؤون القانونية والعمليات',
    ],
    specs: [
      { label: 'العلامة التجارية', value: 'شيفاز' },
      { label: 'الحجم', value: '1000 مل' },
      { label: 'النوع', value: 'ويسكي اسكتلندي ممزوج' },
      { label: 'نسبة الكحول', value: '40%' },
      { label: 'بلد المنشأ', value: 'اسكتلندا' },
    ],
    collectionNote: 'ملاحظة استلام تجريبية مؤقتة (قواعد التحقق 21+ قيد اعتماد الشؤون القانونية والعمليات).',
  },
  {
    ...CATALOG_EN[6],
    brand: 'مارتيني',
    name: 'مارتيني بيانكو إصدار السفر، 1 لتر',
    categoryLabel: 'المشروبات الكحولية',
    description:
      'إصدار إيطالي كلاسيكي بنفحات الأعشاب العطرية وزهور الفانيليا، سعة 1 لتر للسفر (للبالغين 21+ فقط).',
    highlights: [
      'زجاجة إصدار السفر سعة 1 لتر',
      'نفحات نباتية وفانيليا متوازنة',
      'إشعار تجريبي مؤقت: سياسة العمر 21+ وحدود الإعفاء قيد اعتماد الشؤون القانونية والعمليات',
    ],
    specs: [
      { label: 'العلامة التجارية', value: 'مارتيني' },
      { label: 'الحجم', value: '1000 مل' },
      { label: 'النوع', value: 'فيرموث بيانكو' },
      { label: 'نسبة الكحول', value: '15%' },
      { label: 'بلد المنشأ', value: 'إيطاليا' },
    ],
    collectionNote: 'مخزون منخفض — ملاحظة استلام تجريبية مؤقتة (قواعد التحقق 21+ قيد اعتماد الشؤون القانونية والعمليات).',
  },
  {
    ...CATALOG_EN[7],
    brand: 'داورا دام',
    name: 'عبوة داورا دام الخالية من الغلوتين',
    categoryLabel: 'المشروبات الكحولية',
    tag: 'وصل حديثاً',
    description:
      'عبوة سفر متوسطية معتمدة خالية من الغلوتين من برشلونة (للبالغين 21+ فقط).',
    highlights: [
      'معتمدة خالية من الغلوتين (<3 جزء في المليون)',
      'عبوة سفر متعددة مخصصة للسوق الحرة',
      'إشعار تجريبي مؤقت: سياسة العمر 21+ وحدود الإعفاء قيد اعتماد الشؤون القانونية والعمليات',
    ],
    specs: [
      { label: 'العلامة التجارية', value: 'داورا دام' },
      { label: 'الحجم', value: '6 × 330 مل' },
      { label: 'النوع', value: 'لاغر متوسطي' },
      { label: 'نسبة الكحول', value: '5.4%' },
      { label: 'بلد المنشأ', value: 'إسبانيا' },
    ],
    collectionNote: 'ملاحظة استلام تجريبية مؤقتة (قواعد التحقق 21+ قيد اعتماد الشؤون القانونية والعمليات).',
  },
]

export function getCatalogProducts(locale: Locale): CatalogProduct[] {
  return locale === 'ar' ? CATALOG_AR : CATALOG_EN
}

export function getCatalogCategories(locale: Locale): CatalogCategoryMeta[] {
  return locale === 'ar' ? CATEGORIES_AR : CATEGORIES_EN
}

export function getAllProductSlugs(): string[] {
  return CATALOG_EN.map((product) => product.slug)
}

export function getProductBySlug(locale: Locale, slug: string): CatalogProduct | null {
  const normalized = slug.trim().toLowerCase()
  return getCatalogProducts(locale).find((product) => product.slug === normalized) ?? null
}

export function getRelatedProducts(locale: Locale, product: CatalogProduct, limit = 3): CatalogProduct[] {
  return getCatalogProducts(locale)
    .filter((item) => item.slug !== product.slug && item.category === product.category)
    .slice(0, limit)
}

export function queryCatalog(locale: Locale, query: CatalogQuery = {}): CatalogPageResult {
  const allProducts = getCatalogProducts(locale)
  const categoryMetas = getCatalogCategories(locale)
  const activeCategory = query.category && query.category !== 'all' ? query.category : 'all'
  const activeBrand = (query.brand || '').trim().toLowerCase()
  const searchTerm = (query.q || '').trim().toLowerCase()
  const sort: CatalogSortOption = query.sort ?? 'featured'
  const pageSize = Math.max(1, Math.min(24, query.pageSize ?? 6))

  const categoryFiltered =
    activeCategory === 'all'
      ? allProducts
      : allProducts.filter((item) => item.category === activeCategory)

  const brandCounts = new Map<string, { slug: string; name: string; count: number }>()
  for (const item of categoryFiltered) {
    const existing = brandCounts.get(item.brandSlug)
    if (existing) existing.count += 1
    else brandCounts.set(item.brandSlug, { slug: item.brandSlug, name: item.brand, count: 1 })
  }

  let filtered = categoryFiltered
  if (activeBrand) {
    filtered = filtered.filter((item) => item.brandSlug === activeBrand)
  }
  if (searchTerm) {
    filtered = filtered.filter(
      (item) =>
        item.name.toLowerCase().includes(searchTerm) ||
        item.brand.toLowerCase().includes(searchTerm) ||
        item.sku.toLowerCase().includes(searchTerm) ||
        item.categoryLabel.toLowerCase().includes(searchTerm),
    )
  }

  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'price-asc':
        return a.price - b.price
      case 'price-desc':
        return b.price - a.price
      case 'name-asc':
        return a.name.localeCompare(b.name, locale === 'ar' ? 'ar' : 'en')
      case 'featured':
      default:
        return Number(Boolean(b.featured)) - Number(Boolean(a.featured))
    }
  })

  const totalItems = sorted.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.max(1, Math.min(totalPages, Number(query.page) || 1))
  const start = (safePage - 1) * pageSize
  const items = sorted.slice(start, start + pageSize)

  const categories = categoryMetas.map((meta) => ({
    ...meta,
    count: allProducts.filter((item) => item.category === meta.id).length,
  }))

  return {
    locale,
    isMockData: true,
    items,
    totalItems,
    page: safePage,
    pageSize,
    totalPages,
    availableBrands: Array.from(brandCounts.values()).sort((a, b) => a.name.localeCompare(b.name)),
    categories,
  }
}

export function getStockLabel(status: StockStatus, locale: Locale, quantity?: number): string {
  if (locale === 'ar') {
    if (status === 'out_of_stock') return 'غير متوفر'
    if (status === 'low_stock') return quantity ? `متبقي ${quantity} فقط` : 'مخزون منخفض'
    return 'متوفر'
  }
  if (status === 'out_of_stock') return 'Out of stock'
  if (status === 'low_stock') return quantity ? `Only ${quantity} left` : 'Low stock'
  return 'In stock'
}
