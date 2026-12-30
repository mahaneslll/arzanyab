// Shopping lexicon for ارزان‌یاب query understanding.
// Each line: canonical Persian (form shops index best) | latin form | legit alternates | common misspellings | model code
// Alternates may be multi-word; matching uses the space-less "compact" key, so "لپ تاپ" also matches "لپتاپ".
import { DeleteIndex, skeleton } from './fuzzy';

export type TermKind = 'brand' | 'category' | 'line' | 'unit' | 'word';
export interface Term {
  id: number;
  kind: TermKind;
  fa: string;
  en?: string;
  alts: string[];
  typos: string[];
  code?: string;
}

const DATA: Record<TermKind, string> = {
  brand: `
سامسونگ|samsung|sumsung,سامسونك|samsong,samsang,samsoung,sansung,samsun,سامسونگگ,سامسنگ,سامسوگ,سمسونگ,سامسون
اپل|apple|اپل,apel|aple,appel,اپپل
آیفون|iphone|آیفن|ifone,iphon,ipone,aifon,ای فون,ای‌فون,ایفون,ایفن,آیفونن
آیپد|ipad|آی پد,ای پد|aipad,ایپد
مک بوک|macbook|مکبوک,مک‌بوک,mac book|makbook,macbok
ایرپاد|airpods|ایرپادز,ایر پاد,air pods,airpod|eirpod,ایربادز
اپل واچ|apple watch|applewatch|aple watch
شیائومی|xiaomi|شیاومی,شیایومی,mi,xiomi|shiaomi,xiami,xaomi,xioami,شیامی,شیاوومی,شیائمی,شیامی,شیاُمی
ردمی|redmi|ردمى|readmi,remdi,ردمي,رد می
پوکو|poco|پو کو|pocco,پکو
هواوی|huawei|هوآوی,هواوي|hawawei,huwaei,huawai,huawie,هوواوی,هاوای
آنر|honor|انر,هانر|honer,onor
نوکیا|nokia|نوکیااا|nokya,نکیا
موتورولا|motorola|موتو|motorla,motorolla,موترولا
ال جی|lg|الجی,ال‌جی|elji
سونی|sony|سونى|soni,سنی
ایسوس|asus|اسوس,ایسوز|asoos,asuss,assus,ایسس
لنوو|lenovo|لنوا|lenevo,lenova,lenvo,لنووو,لونوو
اچ پی|hp|اچپی,hewlett packard|hpp
دل|dell|دِل|del
ایسر|acer|ای سر|aser,acerr
ام اس آی|msi|ام اس ای,امس ای|emesai
مایکروسافت|microsoft|مایکروسافت سرفیس,مایکرسافت|microsft,mikrosoft
سرفیس|surface|سورفیس|surfac
بوش|bosch|بوشش|bosh,boch
فیلیپس|philips|فلیپس,فيليپس|philps,filips,phillips,فیلیپ
تفال|tefal|تفـال|tefall,teffal
براون|braun|براوون|brown,braon
پاناسونیک|panasonic|پاناسونيک|panasonik,pansonic,پاناسونک
اسنوا|snowa|اسنوآ|snova,esnowa,snoa,سنوا
دوو|daewoo|دوو,دئوو|daewo,dewoo,deawoo,دوه
پاکشوما|pakshoma|پاک شوما|pakshooma,pakshuma,پاکشما
امرسان|emersun|امرسـان|emerson,emersan,امرسون
جی پلاس|gplus|جیپلاس,g plus,g+|jplus,جی پلس
ایکس ویژن|x.vision|ایکس‌ویژن,xvision,x vision|ixvision,ایکس وژن,ایکسویژن
هایر|haier|هاير|haiar,hair
بکو|beko|بِکو|bekko,beco
دلونگی|delonghi|دلونگهی,de longhi|delongi,dlonghi,دلونگي
نایکی|nike|نایک,نایکى|naiki,nik,نایکیی
آدیداس|adidas|ادیداس|addidas,adiddas,adidass,آدیدس
پوما|puma|پوماا|pooma
ریلمی|realme|ریل می|relme,realmi
اوپو|oppo|اپو|opo
ویوو|vivo|ویو|vivoo
وان پلاس|oneplus|وانپلاس,one plus|onplus
گوگل|google|گوگل پیکسل|gogle,googel
پیکسل|pixel|پیکسـل|pixl,pixell
تکنو|tecno|تکنوو|techno,tekno
اینفینیکس|infinix|اینفنیکس|infinx,infinics
ناتینگ|nothing|ناثینگ|nathing
گیگابایت|gigabyte|گیگابایت گرافیک|gigabait
ریزر|razer|ریـزر|razor
لاجیتک|logitech|لاجیتـک,لوجیتک|logitec,logitek
تسکو|tsco|تی اس کو|tesco,tssco
کینگستون|kingston|کینگ استون|kingstone,kingstun
سن دیسک|sandisk|سندیسک|sandisc,sandsik
وسترن دیجیتال|western digital|wd,وسترن|westren digital
سیگیت|seagate|سی گیت|segate,seagat
ترنسند|transcend|ترانسند|transend
ای دیتا|adata|ایدیتا|a-data
تی پی لینک|tp-link|تیپی لینک,tplink|tp link,tpilink
دی لینک|d-link|دیلینک,dlink|deelink
کنون|canon|کانن|cannon,canen
اپسون|epson|اپسن|epsen
برادر|brother|برادر پرینتر|brodher
جی بی ال|jbl|جی‌بی‌ال,جیبیال|jibiel
انکر|anker|انـکر|ankar
باسئوس|baseus|باسیوس,بیسوس|basues,baseous
نینتندو|nintendo|نینتندو سوییچ|nintedo,nintendoo
گارمین|garmin|گارمـین|garmen
امیزفیت|amazfit|آمازفیت,امازفیت|amazefit,amazfeet
هایلو|haylou|هایلوو|hailou,haylo
کیو سی وای|qcy|کیوسی وای|qsy
شارپ|sharp|شارپ ژاپن|sharpp
توشیبا|toshiba|توشیبـا|toshyba,توشبا
هیتاچی|hitachi|هیتاچي|hitachy
ویرپول|whirlpool|ویرلپول|whirpool,wirlpool
الکترولوکس|electrolux|الکترولکس|electrolax
زیمنس|siemens|زیمنـس|simens,siemence
کنوود|kenwood|کنوودد|kenvood,kenwod
مولینکس|moulinex|مولینکـس|mulinex,moulinx
بلک اند دکر|black+decker|black and decker,بلک‌اند‌دکر|blak decker
گوسونیک|gosonic|گوسونيک|gosonik
فلر|feller|فلـر|feler
سام الکترونیک|sam electronic|سام|samelectronic
انتخاب|entekhab|انتخاب الکترونیک|entekhab electronic
بوتان|butane|بوتـان|botan
پارس خزر|pars khazar|پارس‌خزر,parskhazar|parskhazar
مارشال|marshal|مارشـال|marshall
هاردستون|hardstone|هارد استون|hardston
دسینی|dessini|دسینـی|desini
آاگ|aeg|آ ا گ|aegg
میله|miele|میلـه|miele
دایسون|dyson|دایسن|daison
کارچر|karcher|کرشر|karsher
ماکیتا|makita|ماکیتـا|makitta
اسکیچرز|skechers|اسکچرز|sketchers,skecher
نیوبالانس|new balance|نیو بالانس|newbalance
ریباک|reebok|ریبوک|rebok,reebook
آندر آرمور|under armour|اندر آرمور|underarmor
اسیکس|asics|آسیکس|asycs
کانورس|converse|کانورس آل استار|convers
زارا|zara|زارا اورجینال|zarah
ال سی وایکیکی|lc waikiki|lcw,lc waikki,السی وایکیکی,ال‌سی‌وایکیکی|lc vaikiki,lc waikiky,waikiki
منگو|mango|منگو اورجینال,مانگو|mangoo
اچ اند ام|h&m|اچ‌اند‌ام,h and m|ehenem
دفکتو|defacto|دی فکتو|defact
ونس|vans|ونز|vanss
کاسیو|casio|کاسيو|cassio,kasio
سیکو|seiko|سیکـو|siko
رولکس|rolex|رولکـس|rollex
دیور|dior|دیـور|diorr
شنل|chanel|شانل|chanell
ورساچه|versace|ورساچ|versachi
گوچی|gucci|گوچـی|guci
آرمانی|armani|ارمانی|armanni
هوگو باس|hugo boss|هوگوباس|hogo boss
لاکوست|lacoste|لاگوست|lacost
کالوین کلاین|calvin klein|کلوین کلاین|kalvin klein
تامی هیلفیگر|tommy hilfiger|تامی|tomy
پلی استیشن|playstation|play station,پلی‌استیشن,پلیاستیشن|پلی استشن,پلی استیشین,پلی استیشتن,plei station,pley steyshen,play steshen
پلی استیشن 5|ps5|playstation 5,پی اس 5,پلی استیشن5,پلی استیشن پنج|پلی استشن 5|ps5
پلی استیشن 4|ps4|playstation 4,پی اس 4,پلی استیشن4||ps4
ایکس باکس|xbox|ایکسباکس,اکس باکس|exbox,xbx
`,
  category: `
گوشی|phone|گوشى,=موبایل,=گوشی موبایل,mobile,smartphone,=تلفن همراه,gooshi,mobail|goshi,gushi,kooshi,کوشی,موبابل,موبیال
تبلت|tablet|tablet pc|tablt,tebelet,تبلیت
لپ تاپ|laptop|=نوت بوک,notebook,لپ‌تاپ,lap top,labtop|leptop,laptap,laptob,laptp,لب تاپ,لپ تاب,لبتاب
کامپیوتر|computer|pc,=کیس,=رایانه|komputer,کامپیتر
آل این وان|all in one|all-in-one,الین وان|allinone
یخچال|refrigerator|fridge,yakhchal,yakhchaal|yakchal,yakhchl,یخجال,یحچال
یخچال فریزر|fridge freezer|refrigerator freezer,yakhchal freezer|یخچال فرزر,یخچال فریرز
ساید بای ساید|side by side|ساید,ساید بای ساید یخچال,sidebyside|said by said,ساید بای سید
فریزر|freezer|فریزر صندوقی,ferizer|frizer,فرزر,فریرز
ماشین لباسشویی|washing machine|=لباسشویی,=لباس شویی,lebasshooyi,washer|labasshoyi,لباشویی,لباسشوی
ماشین ظرفشویی|dishwasher|=ظرفشویی,=ظرف شویی,zarfshooyi|zarfshoyi,ظرشویی,ظرفشوی
تلویزیون|tv|television,تی وی,تلوزیون هوشمند,televizion|telvizion,تلوزیون,تلویزون,تلوزیون,تلیویزیون
سرخ کن بدون روغن|air fryer|airfryer,ایرفرایر,ایر فرایر,سرخ‌کن بدون روغن,هواپز|airfrier,ایرفریر,ایر فرایرر
سرخ کن|fryer|سرخ‌کن,سرخکن|sorkhkon
جاروبرقی|vacuum cleaner|جارو برقی,vacuum,jaroobarghi|jarobarghi,جاروبرغی,جاربرقی
جارو شارژی|cordless vacuum|جاروشارژی|jaro sharji
جارو رباتیک|robot vacuum|جارو رباتی,=ربات جاروبرقی|robot vacum
هدفون|headphone|headphones,=هدست,headset,hedfon|hedphone,headfone,هدفن,هدقون
هدفون بی سیم|wireless headphones|هدفون بیسیم,هدفون وایرلس,wireless headphone,hedfon bisim,hedfon bi sim|هدفن بی سیم,headphone bisim
هندزفری|earphone|handsfree,هندزفری بلوتوثی,earbuds,ایربادز,هندز فری,hands free|handsfri,هندذفری,هنزفری,هندسفری
ساعت هوشمند|smartwatch|smart watch,اسمارت واچ,ساعت‌هوشمند,saat hooshmand,saat hoshmand|smartwach,ساعت هشمند
مچ بند هوشمند|smart band|smartband,مچبند هوشمند|smart bnad
ساعت|watch|saat,=ساعت مچی|wach
کنسول بازی|game console|console,=کنسول|consol
دسته بازی|gamepad|controller,=دسته,joystick,جوی استیک|gampad
مانیتور|monitor|=نمایشگر,monitur|moniter,مانیتر,مانیتو
پرینتر|printer|=چاپگر,پرینتر لیزری|priter,پرینتتر,پرینتـر
اسکنر|scanner|اسکنـر|scaner
اس اس دی|ssd|اس‌اس‌دی,اساسدی|ssdd
هارد|hard drive|hdd,هارد اکسترنال,hard,هارد دیسک|haard
فلش|usb flash|flash,=فلش مموری,flash memory|felash,فلاش
رم|ram|حافظه رم,memory|raam
مموری کارت|memory card|micro sd,microsd,=کارت حافظه,رم میکرو|memori card
کارت گرافیک|graphics card|gpu,vga,گرافیک|grafic card
پردازنده|cpu|processor,سی پی یو|prosessor
مادربرد|motherboard|مادر برد,mainboard|motherbord
کیبورد|keyboard|=صفحه کلید,کیبرد|keybord,kibord
ماوس|mouse|=موس|maus
وب کم|webcam|وبکم|web cam
مودم|modem|مودم روتر,modem router,مودم وایرلس|moodem,مدم
روتر|router|روتـر|ruter
اسپیکر|speaker|=بلندگو,اسپیکر بلوتوثی,اسپیکر بلوتوث|spiker,اسپیگر
ساندبار|soundbar|ساند بار|sound bar
پاوربانک|power bank|powerbank,پاور بانک,شارژر همراه|pawerbank,پاوربنک
شارژر|charger|شارژ,آداپتور,adapter|sharjer,charjer
کابل|cable|کابل شارژ,=سیم|kable
قاب گوشی|phone case|=قاب,=کاور,case,cover|ghab
گلس|screen protector|محافظ صفحه,glass|gelas
دوربین|camera|دوربین عکاسی,کمرا|camra,doorbin
دوربین مداربسته|cctv|دوربین مدار بسته,security camera|cctv camera
کولر گازی|air conditioner|=اسپلیت,split,کولرگازی,air conditioner split|koler gazi,کولر گاز
کولر آبی|evaporative cooler|کولرآبی,=کولر|koler abi
پنکه|fan|پنکه سقفی,پنکه ایستاده|panke
بخاری|heater|بخاری برقی,heater electric,بخاری گازی|bokhari,بخاري
شوفاژ|radiator|رادیاتور|shofaj
آبگرمکن|water heater|آب گرمکن,ابگرمکن|abgarmkon
پکیج|boiler|پکیج دیواری,combi boiler|pakij
اتو|iron|=اتو بخار,اتوی بخار,otu|otoo,اطو
کتری برقی|electric kettle|=کتری,kettle,کتری‌برقی|ketri barghi,کطری برقی
چای ساز|tea maker|چایساز,چای‌ساز|chaisaz
قهوه ساز|coffee maker|قهوه‌ساز,قهوهساز,coffee machine,ghahve saz,ghahvesaz,ghahveh saz|cofee maker,قهوه ساذ,ghahve saaz,ghahva saz,qahve saz
اسپرسو ساز|espresso machine|اسپرسوساز,اسپرسو|espreso
مخلوط کن|blender|مخلوط‌کن,مخلوطکن|blnder,مخلوط کون
غذاساز|food processor|غذا ساز|ghazasaz
آبمیوه گیری|juicer|آبمیوه‌گیری,ابمیوه گیری|juiser
همزن|mixer|همزن برقی,هم زن|hamzan
توستر|toaster|توستر نان|toster
مایکروویو|microwave|مایکروفر,ماکروویو|microvave,mikrowave,مایکرویو
اجاق گاز|stove|گاز,اجاق‌گاز,cooktop|ojagh gaz
فر|oven|فر برقی,فر توکار|ovn
هود|hood|هود آشپزخانه|hud
سشوار|hair dryer|سشوآر,hairdryer|seshvar,سشور
اتو مو|hair straightener|اتومو,صاف کننده مو|otu mo
ماشین اصلاح|trimmer|=ریش تراش,شیور,shaver,trimmer|mashin eslah
اپیلاتور|epilator|اپلیدی,موبر|epilatur
ترازو|scale|ترازوی دیجیتال|tarazo
فشارسنج|blood pressure monitor|فشار سنج|feshar sanj
چرخ خیاطی|sewing machine|چرخخیاطی|charkh khayati
کفش|shoes|shoe,=کتانی,kafsh,sneakers,کفش ورزشی|kafs,کقش
کتونی|sneaker|کتانی ورزشی|katooni
صندل|sandal|صندل‌ها|sandl
دمپایی|slippers|دم پایی|dampaei
عطر|perfume|=ادکلن,ادوپرفیوم,atr,cologne,عطر مردانه|parfum,اطر
کیف|bag|=کیف دستی,=کوله,backpack|kif
کوله پشتی|backpack|کوله‌پشتی,کولهپشتی|koleposhti
پیراهن|shirt|پیرهن|pirahan
تی شرت|t-shirt|تیشرت,تی‌شرت,tshirt|tishert
شلوار|pants|شلوار جین,jeans|shalvar
کاپشن|jacket|کاپشن زمستانی,جکت|kapshen
مانتو|manteau|مانتو زنانه|manto
کرم|cream|کرم پوست|kerem
شامپو|shampoo|شامپوو|shampo
مسواک برقی|electric toothbrush|مسواک|mesvak
عینک آفتابی|sunglasses|=عینک,عینک افتابی|eynak
لوازم خانگی|home appliances|لوازم برقی|lavazem khanegi
مبل|sofa|=کاناپه,couch|mobl
تخت خواب|bed|=تخت,تختخواب|takht
فرش|carpet|فرش ماشینی,rug|farsh
ظروف|dishes|سرویس غذاخوری,ظرف|zorof
قابلمه|pot|سرویس قابلمه,قابلمه چدن|ghablameh
ماهیتابه|pan|=تابه,frying pan|mahitabe
دوچرخه|bicycle|bike,دوچرخه کوهستان|docharkhe
تردمیل|treadmill|تردمیل خانگی|tredmil
اسکوتر برقی|electric scooter|اسکوتر,scooter|eskooter
لاستیک|tire|=تایر,لاستیک ماشین|lastik
باتری|battery|=باطری|batri
لامپ|lamp|لامپ ال ای دی,led lamp|lamp led
پاور|power supply|psu,منبع تغذیه|pawer
یو پی اس|ups|یوپی اس|upss
اسباب بازی|toy|اسباب‌بازی,toys|asbab bazi
لگو|lego|لِگو|legoo
پوشک|diaper|پوشک بچه,پمپرز|pooshak
کالسکه|stroller|کالسکه بچه|kaleske
شیر خشک|formula milk|شیرخشک|shir khoshk
کتاب|book|کتب|ketab
`,
  line: `
گلکسی|galaxy|گالاکسی,گلکسى|galaxi,galexy,glaxy,galacsy,گلگسی,گلکسیی,گالکسی
پرو|pro|پرو|proo,پروو
مکس|max|ماکس|maks
پرو مکس|pro max|پرومکس,promax|pro mex,پرو ماکس
الترا|ultra|اولترا,آلترا|ultera,ultar,التر
پلاس|plus|+|plas,پلس
مینی|mini|مینى|minni
لایت|lite|light|lait
نوت|note|نوتـ|noot,nout
اج|edge|ادج|edj
فولد|fold|فلد|foold
فلیپ|flip|فلپ|filip
ایر|air|ار|eir
بادز|buds|باد|budz
تب|tab|تبـ|tabb
نئو|neo|نیو|neoo
پرایم|prime|پریم|praim
توربو|turbo|توربـو|torbo
گیمینگ|gaming|گیمنگ,گیم|gameing,gamming
هوشمند|smart|اسمارت,hooshmand,hoshmand|smrt,hushmand,hooshmad
سری|series|سـری|seris
نسل|gen|generation,جنریشن|genn
کلاسیک|classic|کلاسيک|clasic
اکتیو|active|اکتیـو|activ
اسپرت|sport|اسپورت|spor
اوریجینال|original|اصل,اورجینال|orginal,اوریجنال
سوپر|super|سوپـر|supr
مگ سیف|magsafe|مگسیف|magsaf
اسلیم|slim|اسلیـم|slym
دیجیتال|digital|دیجیتـال|dijital
بی سیم|wireless|وایرلس,بیسیم,bisim,bi sim|wirless,bi seem,bisiim
بلوتوث|bluetooth|بلوتوثی|blutooth,bloetooth,بلوتوس
وای فای|wifi|wi-fi,وایفای|wify
فورکی|4k|4 کا,فور کی|4kk
اولد|oled|او ال ای دی|oeld
کیو ال ای دی|qled|کیولد|qeld
ساعت فیتنس|fitness tracker|فیتنس|fitnes
فن دار|fan heater|فندار|fandar
تمام اتوماتیک|fully automatic|اتوماتیک,automatic|tamam otomatik
اینورتر|inverter|اینورتور|inverer
`,
  unit: `
گیگ|gb|گیگابایت,gig,giga,گیگا|gyg
ترابایت|tb|ترا,tera|terabait
مگابایت|mb|مگ,mega|megabait
اینچ|inch|in,اینج|inc
فوت|ft|foot,feet|fut
لیتر|liter|litre,lit,لیتری|litr
کیلوگرم|kg|کیلو,kilo,کیلوگرمی|kilogeram
وات|watt|وات توان|wat
میلی آمپر|mah|میلی‌آمپر,میلی امپر|milliamp
هرتز|hz|هرتزی,hertz|herz
مگاپیکسل|mp|مگاپیکسلی,megapixel|megapixl
سانتی متر|cm|سانتیمتر,سانت|santimetr
متر|meter|m متر|metr
نفره|person|نفر|nafare
شعله|burner|شعله ای|shole
عددی|pcs|عدد,pieces|adadi
`,
  word: `
مشکی|black|=سیاه|meshki
سفید|white|سفيد|sefid
نقره ای|silver|نقره‌ای,silver color|noghrei
طلایی|gold|طلائی|talayi
آبی|blue|ابی|abi
قرمز|red|سرخ|ghermez
سبز|green|سبزز|sabz
خاکستری|gray|grey,طوسی|khakestari
صورتی|pink|صورتي|sorati
بنفش|purple|بنفشش|banafsh
زرد|yellow|زردد|zard
کرم رنگ|beige|بژ|bej
مردانه|men|مردونه,for men|mardane
زنانه|women|زنونه,for women|zanane
بچگانه|kids|بچه گانه,کودک|bachegane
دست دوم|used|=کارکرده,=استوک,second hand|dast dovom
نو|new|=آکبند,اکبند,brand new|now
ارزان|cheap|=ارزون,قیمت مناسب|arzan
قیمت|price|قيمت,gheymat|gheimat
خرید|buy|خريد,kharid|kharied
اقساطی|installment|=قسطی,اقساط|aghsati
گارانتی|warranty|ضمانت,garanti|garantee
اصلی|genuine|اصل,original genuine|asli
فابریک|factory|فابريک|fabrik
چرم|leather|چرمی|charm
پارچه ای|fabric|پارچه|parche
پلاستیکی|plastic|پلاستیک|plastik
فلزی|metal|فلز|felezi
استیل|steel|استیل ضد زنگ,stainless|estil
شیشه ای|glass made|شیشه|shishe
چوبی|wooden|چوب|choobi
بزرگ|large|big,لارج|bozorg
کوچک|small|کوچیک,small size|kochak
متوسط|medium|مدیوم|motevaset
سایز|size|اندازه|saiz
دو سیم کارت|dual sim|دوسیم,dual sim card|do sim
تک سیم کارت|single sim|تک سیم|tak sim
حافظه|storage|ظرفیت|hafeze
باتری قوی|big battery|باتری بالا|batri ghavi
ضد آب|waterproof|ضدآب|zed ab
فست شارژ|fast charge|شارژ سریع|fast sharj
تاچ|touch|لمسی|tach
پرتابل|portable|قابل حمل|portabl
خانگی|home|خونگی|khanegi
صنعتی|industrial|صنعتي|sanati
حرفه ای|professional|حرفه‌ای|herfei
ارزانترین|cheapest|ارزان ترین|arzantarin
تخفیف|discount|تخفیفی,off,sale|takhfif
جدید|new model|جديد,مدل جدید|jadid
مدل|model|مدلل|madel
ورزشی|sport wear|ورزشي|varzeshi
مجلسی|formal|مجلسي|majlesi
روزمره|casual|روزانه|roozmare
زمستانی|winter|زمستونی|zemestani
تابستانی|summer|تابستونی|tabestani
رنگی|colored|رنگـی|rangi
یخساز|ice maker|یخ ساز|yakhsaz
آبسردکن|water dispenser|آب سرد کن,ابسردکن|absardkon
برقی|electric|برقي|barghi
دستی|manual|دستي|dasti
شارژی|rechargeable|شارژي|sharji
گازی|gas|گازي|gazi
دیواری|wall mounted|دیواري|divari
ایستاده|standing|ایستاده ای|istade
رومیزی|desktop|رو میزی|roomizi
توکار|built in|تو کار|tokar
یخ|ice|یخی|yakh
آب|water|اب|ab
قهوه|coffee|قهوه ای|ghahve
چای|tea|چاي|chai
نان|bread|نون|nan
برنج|rice|برنج ایرانی|berenj
روغن|oil|روغن مایع|roghan
عسل|honey|عسلل|asal
شکلات|chocolate|شوکولات|shokolat
پسته|pistachio|پستـه|peste
زعفران|saffron|زعفرون|zafaran
خرما|dates|خرمـا|khorma
گوشت|meat|گوشت قرمز|goosht
مرغ|chicken|مرغ تازه|morgh
ماهی|fish|ماهي|mahi
پنیر|cheese|پنير|panir
شیر|milk|شير|shir
ماست|yogurt|ماستت|mast
تخم مرغ|eggs|تخممرغ,تخم‌مرغ|tokhme morgh
پودر لباسشویی|detergent|پودر,مایع لباسشویی|podr
مایع ظرفشویی|dish soap|مایع ظرف|mayee zarf
دستمال کاغذی|tissue|دستمال|dastmal
صابون|soap|صابـون|saboon
خمیر دندان|toothpaste|خمیردندان|khamir dandan
ریمل|mascara|ریمـل|rimel
رژ لب|lipstick|رژلب,رژ|rozh lab
لاک|nail polish|لاک ناخن|lak
کرم ضد آفتاب|sunscreen|ضد آفتاب,ضدآفتاب|zed aftab
ساعت مچی|wristwatch|ساعت مچی مردانه|saat mochi
گردنبند|necklace|گردن بند|gardanband
انگشتر|ring|حلقه|angoshtar
دستبند|bracelet|دست بند|dastband
طلا|gold jewelry|طلای|tala
نقره|silver jewelry|نقره جات|noghre
گوشواره|earrings|گوشوار|gooshvare
کمربند|belt|کمر بند|kamarband
کلاه|hat|کلاهی|kolah
شال|scarf|=روسری|shal
جوراب|socks|جوراب‌ها|joorab
لباس زیر|underwear|لباس‌زیر|lebas zir
لباس|clothes|=پوشاک|lebas
پتو|blanket|پتوی|patoo
بالش|pillow|بالشت|balesh
تشک|mattress|تشک طبی|toshak
پرده|curtain|پرده‌ها|parde
میز|table|میز کامپیوتر|miz
صندلی|chair|صندلی گیمینگ|sandali
کمد|wardrobe|کمد لباس|komod
قفسه|shelf|قفسه کتاب|ghafase
آینه|mirror|اینه|ayne
ساعت دیواری|wall clock|ساعت‌دیواری|saat divari
چراغ|light lamp|چراغ قوه,flashlight|cheragh
ابزار|tools|ابزارآلات|abzar
دریل|drill|دریل شارژی|deril
پیچ گوشتی|screwdriver|پیچگوشتی|pich gooshti
آچار|wrench|اچار|achar
فرغون|wheelbarrow|فرقون|farghon
`,
};

function parse(): Term[] {
  const out: Term[] = [];
  for (const kind of Object.keys(DATA) as TermKind[]) {
    for (const raw of DATA[kind].split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      const [fa, en, alts = '', typos = '', code] = line.split('|');
      const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
      out.push({ id: out.length, kind, fa: fa.trim(), en: en?.trim() || undefined, alts: split(alts), typos: split(typos), code: code?.trim() || undefined });
    }
  }
  return out;
}

export const TERMS: Term[] = parse();

// ---------- normalization ----------
const ARABIC_FIX: Record<string, string> = {
  'ے': 'ی', 'ۓ': 'ی', 'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'ة': 'ه', 'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'ؤ': 'و', 'ۀ': 'ه', 'ھ': 'ه',
};
const DIGIT_RE = /[\u06F0-\u06F9\u0660-\u0669]/g;
const DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g; // harakat, superscript alef, tatweel
const ZW_RE = /[\u200B\u200D\u200E\u200F\uFEFF\u202A-\u202E]/g;

/** Canonical cleanup used for both queries and lexicon keys. */
export function normalizeText(s: string): string {
  let t = (s || '').normalize('NFKC');
  t = t.replace(DIGIT_RE, (d) => String((d.charCodeAt(0) & 0xf) % 10));
  t = t.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660));
  t = t.replace(/[يىكةأإٱؤۀھےۓ]/g, (ch) => ARABIC_FIX[ch] ?? ch);
  t = t.replace(DIACRITICS_RE, '').replace(ZW_RE, '').replace(/\u200C/g, ' ');
  t = t.toLowerCase();
  // any char that is not a letter/digit/+ becomes a space ("x.vision", "a-55", "tp-link")
  t = t.replace(/[^\p{L}\p{N}+]+/gu, ' ');
  t = t.replace(/(\p{L})\1{2,}/gu, '$1'); // سامسوووونگ -> سامسونگ
  return t.replace(/\s+/g, ' ').trim();
}

/** Space-less matching key. */
export function compactKey(s: string): string {
  return normalizeText(s).replace(/ /g, '');
}

// ---------- indexes ----------
export interface Hit { term: Term; typo: boolean; dist: number; spelling?: string }

const exact = new Map<string, { term: Term; typo: boolean; spelling: string }>();
const bySkeleton = new Map<string, { term: Term; typo: boolean }[]>();
const index = new DeleteIndex();

const WEIGHT: Record<TermKind, number> = { brand: 4, category: 4, line: 3, unit: 2, word: 1 };

function addKey(raw: string, term: Term, typo: boolean): void {
  // "=alt" marks a true Persian synonym that shops index as-is (keep the user's word instead of the canonical)
  const synonym = raw.startsWith('=');
  if (synonym) raw = raw.slice(1);
  const k = compactKey(raw);
  if (!k) return;
  // a more specific Persian alt that contains the canonical word ("کفش ورزشی", "پنکه سقفی") must not lose its extra words
  const faN = normalizeText(term.fa), rawN = normalizeText(raw);
  const refines = !typo && rawN !== faN && rawN.split(' ').length > 1 && rawN.split(' ').includes(faN.split(' ')[0]);
  const spelling = synonym || refines ? rawN : faN;
  const prev = exact.get(k);
  if (!prev || (prev.typo && !typo)) exact.set(k, { term, typo, spelling });
  const sk = skeleton(k);
  const arr = bySkeleton.get(sk);
  if (arr) { if (!arr.some((x) => x.term === term)) arr.push({ term, typo }); }
  else bySkeleton.set(sk, [{ term, typo }]);
  if (sk.length >= 3) index.add(sk);
}

for (const t of TERMS) {
  addKey(t.fa, t, false);
  if (t.en) addKey(t.en, t, false);
  for (const a of t.alts) addKey(a, t, false);
  for (const a of t.typos) addKey(a, t, true);
}

export function lookupExact(compact: string): Hit | undefined {
  const e = exact.get(compact);
  return e ? { term: e.term, typo: e.typo, dist: 0, spelling: e.spelling } : undefined;
}

/** Fuzzy lookup by Persian-confusion skeleton + Damerau-Levenshtein. Never returns dist-0 raw exact (use lookupExact). */
export function lookupFuzzy(compact: string): Hit | undefined {
  if (compact.length < 3 || /\d/.test(compact)) return undefined;
  const sk = skeleton(compact);
  const same = bySkeleton.get(sk);
  if (same && same.length) {
    const best = [...same].sort((a, b) => WEIGHT[b.term.kind] - WEIGHT[a.term.kind])[0];
    return { term: best.term, typo: true, dist: 0.5 };
  }
  const res = index.lookup(sk);
  if (!res.length) return undefined;
  const bestDist = res[0].dist;
  let best: Hit | undefined;
  for (const r of res) {
    if (r.dist !== bestDist) break;
    for (const e of bySkeleton.get(r.key) || []) {
      // keep script consistent: a latin token should match latin keys, persian -> persian
      if (/[a-z]/.test(compact) !== /[a-z]/.test(r.key)) continue;
      if (!best || WEIGHT[e.term.kind] > WEIGHT[best.term.kind]) best = { term: e.term, typo: true, dist: r.dist };
    }
  }
  return best;
}

export function isUnit(t: Term): boolean { return t.kind === 'unit'; }

/** All spellings of a term (for QueryToken.alts). */
export function termAlts(t: Term): string[] {
  const s = new Set<string>([t.fa]);
  if (t.en) s.add(t.en);
  for (const a of t.alts) s.add(a.replace(/^=/, ''));
  for (const a of t.typos) s.add(a);
  return [...s];
}
