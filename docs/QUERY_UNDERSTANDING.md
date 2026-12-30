# فهم جست‌وجو (Query understanding)

## فارسی

کاربران ارزان‌یاب همیشه درست تایپ نمی‌کنند: غلط املایی، انگلیسی، فینگلیش، کیبورد انگلیسی‌مانده، عدد فارسی و فاصلهٔ نادرست. پیش از ارسال به فروشگاه‌ها، `expandQuery` در `src/lib/query/expand.ts` جست‌وجو را این‌طور پردازش می‌کند:

1. **یکسان‌سازی**: «ي/ك» عربی ← «ی/ک»، اعداد فارسی و عربی ← لاتین، نیم‌فاصله و فاصله‌های اضافه ← یک فاصله، حروف لاتین کوچک.
2. **کیبورد اشتباه**: اگر متن لاتین است ولی کلمهٔ انگلیسی یا فینگلیش معنادار نیست، با نقشهٔ استاندارد کیبورد فارسی (ISIRI 9147) به فارسی برگردانده می‌شود (`',ad shls,k` ← «گوشی سامسونگ»).
3. **واژه‌نامه**: هر واژه به شکل استاندارد فارسی می‌رود (samsung / samsong / سامسونک ← «سامسونگ»). کدهای مدل لاتین می‌مانند (`A۵۵`، `a 55` ← `a55`).
4. **تصحیح غلط**: نزدیک‌ترین واژهٔ واژه‌نامه با فاصلهٔ ویرایشی کم («یخجال» ← «یخچال»).
5. خروجی: `corrected` (بهترین حدس)، `variants` (۱ تا ۳ جست‌وجو برای فروشگاه‌ها) و `didYouMean` (فقط وقتی واقعاً فرق دارد، برای نمایش «منظورتان … بود؟»).

| نوع | ورودی | حدس درست |
|---|---|---|
| غلط املایی | `یخجال سامسونگ` | یخچال سامسونگ |
| انگلیسی | `iphone 15 pro max` | آیفون 15 پرو مکس |
| فینگلیش | `gooshi samsung` | گوشی سامسونگ |
| کیبورد اشتباه | `,ad shls,k` | گوشی سامسونگ |
| ترکیبی | `گوشی samsung a55` | گوشی سامسونگ a55 |
| فاصله | `گوشیسامسونگ`، `آیفون13` | گوشی سامسونگ، آیفون 13 |
| عدد فارسی | `سامسونگ A۵۵` | سامسونگ a55 |

**افزودن واژه**: برای هر برند یا کالای جدید، شکل استاندارد فارسی و همهٔ املاهای رایج (انگلیسی، فینگلیش، غلط‌های رایج) را به واژه‌نامهٔ `expand.ts` اضافه کنید، سپس یک نمونه به `tests/fixtures/messy-queries.json` بیفزایید و ارزیابی را اجرا کنید.

**ارزیابی**:
```bash
npx tsx scripts/eval-queries.ts          # دقت به تفکیک نوع، خطاها، تأخیر p95
npx tsx scripts/eval-queries.ts --live   # به‌علاوه جست‌وجوی واقعی ۱۰ نمونه (ترب و باسلام)
```

## English

Users mistype. Before shops are queried, `expandQuery` (`src/lib/query/expand.ts`, contract in `src/lib/query/types.ts`) turns the raw text into:

1. **normalized**: Arabic ي/ك → Persian ی/ک, Persian/Arabic digits → ASCII, ZWNJ and extra spaces collapsed, latin lowercased.
2. **wrong layout**: latin text that is not a known English or Finglish word is re-typed through the standard Persian keyboard (ISIRI 9147, Windows "Persian (Standard)", see https://kbdlayout.info/00050429): `',ad shls,k` → «گوشی سامسونگ». Note that on the older Windows "Persian" layout `m` is ئ and `\` is پ; on ISIRI 9147 `m` is پ.
3. **lexicon**: every word maps to one canonical Persian form (samsung / samsong / سامسونک → سامسونگ); latin model codes are kept and normalized (`A۵۵`, `a 55` → `a55`).
4. **typo repair**: the closest lexicon word within a small edit distance (یخجال → یخچال).
5. Output: `corrected` (best guess), `variants` (1–3 queries sent to shops, corrected first) and `didYouMean` (only when it really differs, for the "Did you mean…?" line).

The examples table above applies to both languages.

**Extending the lexicon**: add the canonical Persian form plus every common spelling (English, Finglish, frequent typos) to the lexicon in `expand.ts`, then add a case to `tests/fixtures/messy-queries.json` and run the eval.

**Eval set**: `tests/fixtures/messy-queries.json` has 80 queries across 8 kinds (typo, english, finglish, wrong_layout, mixed, spacing, persian_digits, clean), covering phones, laptops, appliances, consoles, headphones, home goods and fashion. Each case lists `expectedTokens` (an entry `a|b` accepts either form) and optional `mustNotContain` (to catch over-correction, such as a54 for a55 or لباسشویی for ظرفشویی). A case passes when one of `corrected` / `variants` contains every expected token and none contains a forbidden one. wrong_layout inputs were generated from the ISIRI 9147 map, and the script checks that they round-trip.

```bash
npx tsx scripts/eval-queries.ts                  # per-kind accuracy, failures, p95 latency
npx tsx scripts/eval-queries.ts --live           # + aggregate() on 10 sampled queries (torob,basalam by default)
npx tsx scripts/eval-queries.ts --min=0.9        # exit 1 below 90% (CI gate)
npx tsx scripts/eval-queries.ts --wait=600       # poll up to 10 min for expand.ts
```
