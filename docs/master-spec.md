# PROJE: Automated Faceless YouTube Documentary Factory

Tamamen otomatik çalışan, mümkün olan en düşük maliyetle ve başlangıçta mümkünse **0 TL dış servis maliyetiyle** İngilizce faceless YouTube belgeselleri üreten bir sistem geliştir.

Bu proje bir demo veya basit script olmayacak. Uzun vadede birden fazla YouTube kanalını yönetebilecek şekilde genişletilebilir, modüler ve production-grade bir içerik üretim sistemi olacak.

Ancak geliştirme **milestone milestone** yapılacak.

## ÇOK ÖNEMLİ ÇALIŞMA KURALI

Bu dokümanın tamamını oku ve mimariyi baştan buna göre tasarla.

Ancak:

- Aynı anda tüm projeyi geliştirme.
- Sadece benden açıkça istenen milestone'u uygula.
- Bir milestone tamamlandığında testlerini çalıştır.
- Bulguları ve yapılanları özetle.
- Sonraki milestone'a geçme.
- Benden onay bekle.
- Gereksiz refactor yapma.
- Çalışan özellikleri sonraki milestone için bozma.
- Her milestone sonunda mevcut proje çalışabilir durumda kalmalı.

Temel öncelik sırası:

1. Otomasyon
2. İçerik kalitesi
3. Ücretsiz çalışma
4. Güvenilirlik
5. Kullanım kolaylığı
6. Ölçeklenebilirlik
7. Ücretli servislerle sonradan kalite yükseltebilme

---

# 1. PROJENİN TEMEL AMACI

Kullanıcı hiçbir manuel içerik üretimi veya video edit işlemi yapmayacak.

Kullanıcının rolü yalnızca:

- üretilmiş video fikirlerini görmek,
- başlıkları okumak,
- senaryoya gerektiğinde göz atmak,
- kaynakları kontrol etmek,
- thumbnail alternatiflerini görmek,
- tamamlanmış videoyu izlemek,
- gerekirse "Regenerate" demek,
- uygun olduğunda "Approve" demek,
- son aşamada "Publish" komutu vermek.

Bunun dışındaki tüm üretim pipeline tarafından yapılacak.

Hedef kullanıcı deneyimi:

```text
Dashboard
    ↓
Generate Ideas
    ↓
AI proposes 10–20 topics
    ↓
User selects / AI selects best candidate
    ↓
Research
    ↓
Fact Check
    ↓
Script
    ↓
Storyboard
    ↓
Voiceover
    ↓
Visual Assets
    ↓
Motion Graphics
    ↓
Music / SFX
    ↓
Automatic Editing
    ↓
Subtitles
    ↓
Thumbnail
    ↓
Title / Description / Chapters
    ↓
Quality Control
    ↓
READY FOR REVIEW
    ↓
User watches video
    ↓
Approve / Regenerate
    ↓
YouTube Draft Upload
    ↓
Publish
```

---

# 2. KANAL STRATEJİSİ

İlk kanal İngilizce olacak.

Ana format:

# Cinematic Business Mystery / Hidden Systems

Kanalın editoryal vaadi:

> Money, business and the hidden systems that make the modern world work.

Videolar klasik eğitim videosu gibi değil, mini belgesel / hikâye gibi hissettirmeli.

İçerik dağılımı başlangıçta:

### %35 — Hidden Business Models

Örnek:

- Why Airlines Sell Seats They Don't Have
- Why Costco Barely Makes Money From Groceries
- Why IKEA Wants You To Get Lost
- Why Free Shipping Is Never Really Free
- The Business Behind Credit Card Rewards

### %25 — Global Systems

Örnek:

- The Billion-Dollar Business of Empty Shipping Containers
- What Happens to an Abandoned Shipping Container?
- Why Your Package Travels 8,000 Miles to Save $2
- Why One Tiny Strait Can Raise Prices Everywhere
- What Happens When a Cargo Ship Is One Day Late?

### %25 — Corporate Mystery / Disaster / Scandal

Örnek:

- The Billion-Dollar Mistake That Destroyed a Company
- The Secret Company Behind an Entire Industry
- The Acquisition That Went Horribly Wrong
- How One Bad Decision Cost Billions

### %15 — Weird Economics

Örnek:

- Why Movie Theaters Barely Make Money From Movies
- Why Casinos Give Away Free Rooms
- Why Nobody Makes Money Delivering Food
- The Business Built on Forgotten Subscriptions

Kanal yalnızca belirli şirketlere veya lojistiğe kilitlenmemeli.

Asıl niş:

**merak uyandıran ekonomik ve ticari sistemleri hikâyeleştirmek.**

---

# 3. İÇERİK PRENSİPLERİ

Aşağıdaki klişe AI başlıklarından kaçın:

- Top 10...
- 7 Amazing Facts...
- Everything You Need To Know...
- What Is Inflation?
- How Credit Cards Work
- Top 5 AI Companies

Başlıklar mümkün olduğunca aşağıdaki psikolojik mekanizmalardan en az birini kullanmalı:

- contradiction,
- hidden mechanism,
- mystery,
- huge scale,
- unexpected economics,
- secret,
- failure,
- absurdity,
- counterintuitive fact,
- unanswered question,
- surprising cause and effect.

Örneğin:

Kötü:

> How Airline Overbooking Works

İyi:

> Why Airlines Sell Seats They Don't Have

Kötü:

> Credit Card Rewards Explained

İyi:

> Why Banks Pay You To Use Their Credit Cards

Kötü:

> Shipping Container Logistics

İyi:

> Why Millions of Empty Containers Travel Around the World

---

# 4. VIDEO FORMAT STANDARDI

Başlangıç hedefi:

- Dil: English
- Uzunluk: yaklaşık 8–15 dakika
- Format: 16:9 YouTube
- Minimum hedef: 1080p
- Ses: doğal İngilizce narration
- Stil: cinematic explanatory documentary
- Faceless
- Hızlı fakat yorucu olmayan kurgu
- İlk 30 saniye çok güçlü olmalı

İlk 5–10 saniyede klasik AI girişleri kullanma.

YASAK örnek:

> Today we're going to explore the fascinating world of...

Tercih edilen:

> Every day, airlines sell thousands of tickets for seats that technically don't exist.

Ardından:

> And that's not a mistake.

Ardından:

> It's one of the most carefully calculated bets in modern business.

Amaç:

ilk saniyelerde güçlü curiosity gap oluşturmak.

---

# 5. GÖRSEL STRATEJİ

Video yalnızca stock footage slideshow gibi görünmemeli.

Aynı zamanda her sahneyi pahalı AI video modelleriyle üretmeye çalışma.

Ücretsiz-first yaklaşım:

1. ücretsiz / lisansı uygun stock video,
2. lisansı uygun görsel,
3. motion graphics,
4. animated text,
5. charts,
6. diagrams,
7. maps,
8. screenshots/documents where legally appropriate,
9. locally generated AI images when available,
10. optional locally generated short AI video clips.

Görsel karışım mümkün olduğunca dinamik olmalı.

Örnek:

```text
Narration:
Airlines know that a percentage of passengers will never show up.

Visual sequence:
0:00–0:03 airport departure board
0:03–0:06 passenger walking through terminal
0:06–0:10 animated airplane seating chart
0:10–0:14 "100 seats" appears
0:14–0:18 number animates into "105 tickets"
0:18–0:22 no-show passengers disappear
```

Program mümkün olduğunca bu storyboard'u otomatik oluşturmalı.

---

# 6. ÜCRETSİZ-FIRST TEKNOLOJİ STRATEJİSİ

Proje ilk etapta ücretli API gerektirmeden çalışabilir olmalı.

Tercih sırası:

### Video rendering

Öncelik:

- FFmpeg
- Remotion veya benzeri programatik renderer

Manuel CapCut / Premiere / After Effects kullanımı gerektirme.

Kullanıcı timeline edit yapmayacak.

### Stock footage

Provider abstraction oluştur.

İlk ücretsiz provider olarak uygun ücretsiz API kullanılabilir.

Her asset için:

- source
- source URL/id
- creator when available
- license/provider
- local filename
- retrieval time

tut.

Telif kaynağı belirsiz görüntüleri otomatik indirme.

### Image generation

Provider interface oluştur:

```text
ImageProvider
```

İlk etapta:

- local provider
- disabled provider
- future paid API providers

desteklenebilmeli.

Local image generation varsa kullanılabilsin.

Olmasa bile sistem stock + graphics ile çalışabilsin.

### AI video generation

İlk versiyon için zorunlu OLMASIN.

Aşağıdaki interface'i tanımla:

```text
VideoGenerationProvider
```

Free mode:

```text
disabled/local
```

Ücretli modeller ileride adapter olarak eklenebilir.

Ana video üretim sistemi AI video generation olmadan da kaliteli video oluşturabilmeli.

### TTS

Provider abstraction:

```text
TTSProvider
```

Başlangıç:

ücretsiz/local TTS.

Sonradan:

- premium TTS
- external TTS APIs

eklenebilmeli.

Kullanıcı provider değiştirdiğinde tüm pipeline değişmemeli.

### LLM

```text
LLMProvider
```

abstraction oluştur.

Local model veya mevcut erişilebilir model çalışabilsin.

Model adı kodun her yerine hardcode edilmesin.

---

# 7. PROJECT ARCHITECTURE

Mümkünse monorepo veya temiz modüler yapı kullan.

Örnek alanlar:

```text
/apps
    /dashboard
    /worker

/packages
    /research
    /ideation
    /scoring
    /script
    /fact-check
    /storyboard
    /assets
    /tts
    /render
    /thumbnail
    /youtube
    /analytics
    /providers
    /database
    /shared
```

Kesin yapı mevcut teknoloji kararına göre değişebilir.

Ancak modüller birbirinden ayrılmalı.

---

# MILESTONE 0 — FOUNDATION & ARCHITECTURE

AMAÇ:

Henüz gerçek video üretmeye çalışma.

Production-ready temel mimariyi oluştur.

Yapılacaklar:

- repository structure,
- application architecture,
- database schema,
- environment config,
- provider interfaces,
- job / pipeline state system,
- logging,
- error handling,
- basic dashboard shell,
- project configuration,
- automated tests,
- README,
- setup instructions.

Temel entity'ler:

```text
Channel
VideoProject
TopicCandidate
ResearchSource
ResearchNote
Claim
Script
ScriptSection
Scene
Asset
VoiceTrack
RenderJob
Thumbnail
YouTubeUpload
AnalyticsSnapshot
ProviderConfiguration
```

Video project state örneği:

```text
IDEA
RESEARCHING
RESEARCH_COMPLETE
SCRIPTING
SCRIPT_REVIEW
STORYBOARDING
GENERATING_ASSETS
GENERATING_VOICE
RENDERING
QUALITY_CHECK
READY_FOR_REVIEW
APPROVED
UPLOAD_READY
UPLOADED
PUBLISHED
FAILED
```

Gerektiğinde retry destekle.

Bu milestone sonunda:

- proje ayağa kalkmalı,
- dashboard açılmalı,
- boş bir VideoProject oluşturulabilmeli,
- state transitions test edilmeli.

Gerçek AI üretim henüz gerekmez.

TAMAMLANINCA DUR.

---

# MILESTONE 1 — TOPIC DISCOVERY & IDEA ENGINE

AMAÇ:

Sistem kendi kendine güçlü video fikirleri bulabilsin.

Fonksiyonlar:

### Topic Candidate Generator

Channel strategy kullanarak örneğin 20–50 aday konu üret.

Her konu için:

```text
title
alternateTitles[]
category
angle
hook
whyInteresting
targetViewer
evergreenScore
viralPotential
businessValue
visualPotential
competitionRisk
researchDifficulty
overallScore
```

100 üzerinden scoring sistemi oluştur.

Örneğin:

```text
Viral potential      25%
Curiosity            20%
Audience size        15%
Evergreen potential  15%
Visual potential     10%
Monetization         10%
Competition           5%
```

Scoring config'ten değiştirilebilsin.

Duplicate idea detection oluştur.

Daha önce yapılmış videolara çok benzeyen konular aşağı puan alsın.

Dashboard:

```text
Generate Ideas
```

butonu.

Sonuç:

card/list halinde topic candidates.

Kullanıcı:

```text
Approve
Reject
Regenerate
```

yapabilsin.

İsterse sistem en yüksek puanlı konuyu otomatik önerebilsin.

Bu aşamada kullanıcı tek tek konu üretmek zorunda kalmamalı.

TAMAMLANINCA DUR.

---

# MILESTONE 2 — RESEARCH ENGINE

AMAÇ:

Onaylanan konu için otomatik araştırma dosyası oluştur.

Research Agent:

- güvenilir kaynakları bul,
- ana olayları çıkar,
- rakamları çıkar,
- tarihleri çıkar,
- kişileri/şirketleri çıkar,
- karşıt bilgileri tespit et,
- önemli iddiaları kaynaklarla eşleştir.

Her factual claim:

```text
claim
source
sourceUrl
confidence
supportingEvidence
dateAccessed
```

ile tutulmalı.

Kaynağı bulunamayan kritik iddialar:

```text
UNVERIFIED
```

işaretlenmeli.

Sistem uydurma bilgi üretmemeli.

Kaynak hiyerarşisi:

1. official / primary
2. regulatory / filings / reports
3. reputable journalism
4. reputable research
5. secondary sources

Random blog ve SEO siteleri mümkün olduğunca tercih edilmesin.

Research output:

```text
Research Brief
Timeline
Key Facts
Key Numbers
Main Characters
Interesting Contradictions
Potential Hooks
Potential Visuals
Source List
Unverified Claims
```

Dashboard'da kullanıcı tüm kaynakları görebilmeli.

TAMAMLANINCA DUR.

---

# MILESTONE 3 — SCRIPT ENGINE

AMAÇ:

Research brief'ten yüksek retention potansiyelli belgesel senaryosu üret.

Script yapısı:

```text
Cold Open
Setup
Context
Escalation
Core Explanation
Twist / Reveal
Consequences
Resolution
Final Takeaway
```

Her senaryo kelime kelime source attribution taşımak zorunda değil fakat factual claim'ler research database ile ilişkilendirilmeli.

Script üzerinde ayrı analizler oluştur:

```text
Hook Score
Pacing Score
Curiosity Score
Clarity Score
Repetition Score
AI-Cliche Score
Estimated Duration
```

AI klişe detector:

şunlara benzer cümleleri işaretle:

- In today's fast-paced world
- But here's the interesting part
- Let's dive in
- The answer may surprise you
- Welcome back
- Today we'll explore
- It's important to note

Bunları mümkün olduğunca doğal anlatımla değiştir.

Script Reviewer Agent ekle.

İlk draft tamamlandıktan sonra ayrı reviewer:

- weak hook,
- filler,
- repetitive explanation,
- factual problems,
- boring sections,
- confusing wording,
- excessive exposition

tespit etsin.

Gerekirse Script Writer'a otomatik revision yaptırsın.

Maksimum otomatik revision sayısı config'ten değiştirilebilir olsun.

Öneri:

```text
maxAutomaticRevisions = 2
```

TAMAMLANINCA DUR.

---

# MILESTONE 4 — STORYBOARD ENGINE

AMAÇ:

Senaryoyu otomatik olarak sahnelere dönüştür.

Her Scene:

```text
sceneNumber
startEstimate
durationEstimate
narration
visualIntent
visualType
searchQuery
imagePrompt
videoPrompt
onScreenText
motionStyle
transition
chartData
sourceReference
```

VisualType:

```text
STOCK_VIDEO
STOCK_IMAGE
AI_IMAGE
AI_VIDEO
MAP
CHART
INFOGRAPHIC
DOCUMENT
SCREENSHOT
KINETIC_TEXT
ICON_ANIMATION
B_ROLL
```

Sahneler çok uzun olmamalı.

Görsel tempo otomatik hesaplanmalı.

Örneğin narration devam ederken 40 saniye aynı footage gösterme.

Visual repetition detector oluştur.

Aynı asset'in gereksiz tekrarını önle.

TAMAMLANINCA DUR.

---

# MILESTONE 5 — ASSET FACTORY

AMAÇ:

Storyboard'daki sahneler için gereken görüntüleri otomatik topla veya oluştur.

Öncelik:

1. free stock video,
2. free stock image,
3. locally generated graphics,
4. charts/maps,
5. locally generated AI images,
6. optional AI video generation.

Asset search ranking:

```text
semantic relevance
resolution
orientation
duration
licensing
visual quality
duplicate penalty
```

Asset cache oluştur.

Aynı videoyu yeniden render ederken aynı dosyaları gereksiz tekrar indirme.

Her asset lisans metadata'sı saklanmalı.

Eksik asset durumunda pipeline çökmesin.

Fallback zinciri:

```text
stock video
↓
stock image + motion
↓
generated graphic
↓
kinetic typography
↓
generic contextual visual
```

TAMAMLANINCA DUR.

---

# MILESTONE 6 — AUTOMATED VOICEOVER

AMAÇ:

Senaryonun tamamını otomatik seslendirmek.

Ücretsiz/local TTS provider öncelikli.

Özellikler:

- English narration
- consistent voice
- sentence timestamps
- section timestamps
- pacing control
- pause control
- pronunciation dictionary
- number pronunciation
- acronym handling

Örneğin:

```text
$1.9 billion
```

yanlış okunmamalı.

İsim pronunciation overrides destekle.

Voice dosyası oluşturulduktan sonra duration storyboard ile yeniden senkronlanmalı.

TAMAMLANINCA DUR.

---

# MILESTONE 7 — AUTOMATED VIDEO RENDERER

BU PROJENİN EN ÖNEMLİ MILESTONE'LARINDAN BİRİ.

AMAÇ:

Kullanıcının timeline editor açmasına gerek kalmadan tam YouTube videosu üretmek.

Renderer:

- voiceover,
- stock footage,
- images,
- AI assets,
- maps,
- charts,
- animations,
- transitions,
- music,
- SFX,
- subtitles,
- on-screen text

birleştirsin.

FFmpeg / Remotion benzeri programatik yaklaşım kullan.

Minimum:

```text
1920x1080
30 fps
H.264
AAC
YouTube compatible
```

Render styles:

```text
CINEMATIC_DOCUMENTARY
BUSINESS_DOCUMENTARY
DARK_MYSTERY
CLEAN_EXPLAINER
```

Başlangıçta bir tane iyi style yeterli.

Cinematic Documentary default olsun.

### Otomatik camera motion

Static images:

- slow zoom,
- pan,
- parallax where practical,
- crop,
- subtle motion

ile kullanılabilsin.

### Text animation

Başlıca sayılar veya kelimeler gerektiğinde ekranda gösterilsin.

Örneğin:

```text
100 SEATS
105 TICKETS
5 NO-SHOWS
```

### Charts

Basit chart renderer:

- bar,
- line,
- timeline,
- comparison,
- number counter.

### Maps

Basit geographic animation mümkünse destekle.

### Music

Royalty-free / locally available music only.

Narration sırasında müzik sesi otomatik ducking yapsın.

### SFX

Abartılı kullanılmasın.

### Subtitles

Otomatik altyazı:

- SRT
- optional burned-in subtitle

çıktısı oluştur.

Belgeselde başlangıçta YouTube subtitle file tercih edilebilir.

Final çıktı:

```text
final-video.mp4
subtitles.srt
```

TAMAMLANINCA DUR.

---

# MILESTONE 8 — THUMBNAIL FACTORY

AMAÇ:

Her video için en az 3 farklı thumbnail konsepti oluştur.

Thumbnail prensipleri:

- mobilde okunabilir,
- az kelime,
- yüksek görsel kontrast,
- tek ana fikir,
- mümkün olduğunca clutter-free,
- başlığı birebir tekrar etme,
- mystery / consequence / scale göster.

Her thumbnail için:

```text
concept
visualPrompt
headlineText
rationale
predictedStrength
```

A/B/C seçenekleri.

Dashboard:

```text
Thumbnail A
Thumbnail B
Thumbnail C
```

Kullanıcı seçebilsin.

Ücretsiz modda:

- local/generated imagery,
- stock assets,
- programmatic typography

ile çalışabilsin.

TAMAMLANINCA DUR.

---

# MILESTONE 9 — METADATA FACTORY

Video tamamlanınca otomatik üret:

### YouTube Titles

5–10 alternatif.

Her title için:

```text
Curiosity Score
Clarity Score
Click Potential
Length
Risk
```

### Description

Doğal ve spam olmayan description.

### Chapters

Video timeline'dan otomatik.

### Tags / keywords

Yalnızca gerçekten alakalı olanlar.

### Pinned comment

Optional.

### Shorts ideas

Aynı uzun videodan 3–5 Shorts fikri çıkar.

Henüz Shorts render etmek zorunda değiliz.

TAMAMLANINCA DUR.

---

# MILESTONE 10 — AUTOMATED QUALITY CONTROL

AMAÇ:

Kullanıcının önüne kötü video gelme ihtimalini azaltmak.

Final Quality Agent şunları kontrol etsin:

### Content QC

- factual contradictions
- unsupported claims
- repeated information
- weak intro
- unfinished sentences
- unnatural wording

### Audio QC

- missing audio
- long silence
- clipping
- extreme volume changes
- TTS failure

### Visual QC

- missing asset
- black frames
- wrong aspect ratio
- repeated asset
- low resolution
- empty frame
- broken text
- excessively long static shot

### Render QC

- duration
- codec
- resolution
- audio stream
- playable output

QC sonucu:

```text
PASS
PASS_WITH_WARNINGS
FAIL
```

FAIL ise kullanıcıya göstermeden önce mümkün olduğunca otomatik düzelt.

Maksimum retry sayısı olsun.

Sonsuz retry yapma.

TAMAMLANINCA DUR.

---

# MILESTONE 11 — REVIEW DASHBOARD

AMAÇ:

Kullanıcının yaptığı işi minimuma indir.

Video review ekranı:

```text
----------------------------------
Why Airlines Sell Seats They Don't Have

Score: 92/100
Duration: 11:48

[ WATCH FINAL VIDEO ]

TITLE
Why Airlines Sell Seats They Don't Have

THUMBNAIL
[A] [B] [C]

SCRIPT
[View]

SOURCES
[View]

WARNINGS
None

ESTIMATED PRODUCTION COST
$0.00

[REGENERATE]
[APPROVE]
----------------------------------
```

Regenerate seçenekleri:

```text
Regenerate entire video
Regenerate script
Regenerate voice
Regenerate scene
Regenerate thumbnail
Change title
```

Normal kullanıcı mümkün olduğunca bunlara ihtiyaç duymamalı.

Approve sonrası:

```text
APPROVED
```

state.

TAMAMLANINCA DUR.

---

# MILESTONE 12 — YOUTUBE INTEGRATION

AMAÇ:

Onaylanmış videoyu manuel dosya işlemi gerektirmeden YouTube'a yüklemek.

Official YouTube API kullan.

Destekle:

- OAuth
- upload
- title
- description
- thumbnail
- subtitles
- playlist
- visibility
- scheduling where supported

Güvenlik nedeniyle başlangıçta default:

```text
PRIVATE
```

veya:

```text
UNLISTED
```

olsun.

Kullanıcı explicit Publish yapmadan PUBLIC yapma.

Dashboard:

```text
UPLOAD TO YOUTUBE
```

↓

```text
Uploaded as Private
```

↓

```text
PUBLISH
```

TAMAMLANINCA DUR.

---

# MILESTONE 13 — ANALYTICS FEEDBACK LOOP

AMAÇ:

Sistemin yayınlanan videolardan öğrenmesi.

Periyodik olarak mümkün olan metrikleri çek:

```text
Views
CTR
Impressions
Average View Duration
Average Percentage Viewed
Subscribers Gained
Watch Time
Traffic Sources
Countries
```

Mümkün olan metrikler API erişimine göre adapte edilmeli.

Özellikle analiz et:

```text
24 hours
72 hours
7 days
30 days
```

Topic-level performance kaydet.

Örneğin:

```text
Hidden Business Models
avg score...

Global Systems
avg score...

Corporate Disaster
avg score...
```

Başlık pattern performance:

```text
Why X...
The Secret...
The Billion-Dollar...
What Happens When...
```

Kanal büyüdükçe Idea Engine geçmiş verilere göre topic scoring ağırlıklarını optimize edebilsin.

Ancak sistemi kör şekilde reinforcement loop'a sokma.

Kullanıcı kontrolü kalsın.

TAMAMLANINCA DUR.

---

# MILESTONE 14 — SHORTS FACTORY

Uzun video sistemi stabil olduktan sonra yapılacak.

AMAÇ:

Her uzun videodan otomatik 3–5 Shorts çıkar.

Ayrıca bağımsız kısa viral içerik pipeline'ı desteklenebilecek şekilde tasarla.

Long-form documentary ile Shorts aynı kanal/strateji olmak zorunda değil.

Documentary Shorts:

- 20–60 seconds
- vertical 9:16
- strong opening
- captions
- dynamic cuts
- CTA optional.

Long video içeriğini yalnızca kırpma.

Short kendi mini hikâyesine sahip olmalı.

TAMAMLANINCA DUR.

---

# MILESTONE 15 — MULTI-CHANNEL SUPPORT

Sistem kanıtlandıktan sonra.

Destekle:

```text
Channel 1
Cinematic Business Mystery

Channel 2
AI Funny Shorts

Channel 3
Future Channel
```

Her kanalın ayrı:

```text
strategy
voice
visual style
content pillars
title formulas
upload schedule
provider settings
analytics
```

ayarları olsun.

TAMAMLANINCA DUR.

---

# FREE MODE

Uygulamada global çalışma modu:

```text
FREE MODE
```

olsun.

FREE MODE aktifken:

- paid AI video API kullanma,
- paid TTS kullanma,
- paid image API kullanma,
- ücret oluşturabilecek provider çağrısı yapma.

Her provider:

```text
FREE
PAID
LOCAL
```

olarak işaretlensin.

Ücretli provider çalıştırmadan önce maliyet tahmini göster.

Örneğin:

```text
Estimated cost:
Voice: $0.00
Images: $0.00
Video generation: $0.00
Stock footage: $0.00

TOTAL: $0.00
```

Paid mode gelecekte açılırsa:

```text
Estimated cost: $4.37

Proceed?
```

gibi kullanıcı onayı gerektirsin.

Varsayılan:

```text
FREE_MODE=true
```

---

# PROVIDER ARCHITECTURE

Aşağıdakilerin tamamında interface/provider pattern kullan:

```text
LLMProvider
SearchProvider
StockVideoProvider
StockImageProvider
ImageGenerationProvider
VideoGenerationProvider
TTSProvider
MusicProvider
YouTubeProvider
AnalyticsProvider
```

Ama hiçbir external provider business logic içine hardcode edilmesin.

Amaç:

bugün ücretsiz provider,

yarın kaliteli ücretli provider

tek config değişikliğiyle kullanılabilsin.

---

# COST TRACKING

Her VideoProject için:

```text
LLM cost
TTS cost
Image cost
Video generation cost
Stock cost
Other cost
Total cost
```

kaydet.

Ücretsiz bile olsa usage kaydı tutulabilirse tut.

Dashboard'da:

```text
Production Cost: $0.00
```

göster.

Sonradan analytics ile:

```text
Revenue
Production Cost
Profit
ROI
```

karşılaştırabilmek için mimari hazır olsun.

---

# CONTENT SAFETY / COPYRIGHT

Asla:

- YouTube videolarını izinsiz kopyalayıp yeniden kullanma,
- TikTok/Instagram videolarını scrape edip yeniden upload etme,
- watermark kaldırma,
- telif kaynağı belli olmayan içerikleri otomatik kullanma.

Her asset'in provenance bilgisi tutulmalı.

Duplicate / reused content riskini azalt.

Videoların:

- script,
- narration,
- graphics,
- editing,
- structure

özgün olması temel koşul.

---

# SOURCE INTEGRITY

Her videonun sonunda internal bir:

```text
Source Report
```

oluştur.

Kullanıcı dashboard'dan:

```text
View Sources
```

diyebilsin.

Script'teki kritik claim'e tıklayınca destekleyen source görülebilsin.

AI'ın kaynak uydurmasına izin verme.

Var olmayan URL üretme.

---

# FAILURE HANDLING

Pipeline bir noktada hata verirse tüm projeyi çöpe atma.

Örneğin:

```text
Scene 17 stock asset failed
```

ise yalnızca Scene 17 retry edilsin.

Job sisteminde:

```text
retry
resume
cancel
```

olmalı.

Interrupted render yeniden başlanabilir veya uygun yerden devam edebilir olsun.

---

# LOGGING

Her VideoProject için human-readable activity log:

```text
18:04 Research started
18:06 14 sources collected
18:08 Script draft completed
18:09 Script reviewer requested revision
18:11 Script v2 approved automatically
18:14 Voice generated
18:18 43/48 assets found
18:19 5 fallback graphics generated
18:26 Render started
18:32 Render completed
18:34 QC passed
18:34 Ready for review
```

---

# TEST STRATEGY

Her milestone için uygun:

- unit tests,
- integration tests,
- contract tests,
- smoke tests

ekle.

External API testlerinde gerçek ücret oluşturma.

Mock/fake provider kullan.

Video renderer için küçük test fixture oluştur.

Örneğin 10–20 saniyelik sample video.

Full 10 dakika render testini her CI run'da yapma.

---

# DEVELOPMENT PRIORITIES

Aşağıdaki sırayı bozma:

```text
Milestone 0
↓
1
↓
2
↓
3
↓
4
↓
5
↓
6
↓
7
↓
8
↓
9
↓
10
↓
11
↓
12
↓
13
```

14 ve 15 ancak ana sistem stabil olduğunda.

---

# ÖNEMLİ: MVP'NİN TANIMI

İlk gerçek MVP:

Bir kullanıcı:

1. Generate Ideas'a basabilmeli.
2. Bir topic seçebilmeli.
3. Sistem araştırmayı yapmalı.
4. Script oluşturmalı.
5. Storyboard oluşturmalı.
6. Voice oluşturmalı.
7. Assets toplamalı.
8. Videoyu otomatik render etmeli.
9. Thumbnail oluşturmalı.
10. Metadata hazırlamalı.
11. QC yapmalı.
12. Kullanıcı bitmiş videoyu izlemeli.
13. Approve diyebilmeli.
14. YouTube'a private upload yapabilmeli.

Kullanıcı:

- video editörü,
- ses kayıt programı,
- Photoshop,
- CapCut,
- Premiere,
- FFmpeg terminali

açmak zorunda kalmamalı.

---

# BAŞARI KRİTERİ

Bu projenin nihai başarı kriteri:

Kullanıcı dashboard'u açar.

```text
Generate Video
```

der.

Bir süre sonra:

```text
VIDEO READY FOR REVIEW
```

bildirimi görür.

Videoyu izler.

Başlığı okur.

Thumbnail seçer.

```text
APPROVE
```

der.

Ardından:

```text
UPLOAD TO YOUTUBE
```

der.

Bunun dışında içerik üretimi için hiçbir teknik işlem yapmak zorunda kalmaz.

---

# İLK UYGULAMA TALİMATI

Şimdi yalnızca:

# MILESTONE 0 — FOUNDATION & ARCHITECTURE

üzerinde çalış.

Önce mevcut ortamı/repository'yi incele.

Henüz repository yoksa uygun bir project structure oluştur.

Bu master specification'ı repository içinde kalıcı olarak örneğin:

```text
docs/master-spec.md
```

olarak kaydet ki sonraki milestone'larda ana referans olarak kullanılabilsin.

Milestone 0 için:

1. kısa implementation plan oluştur,
2. mimari kararları ver,
3. implement et,
4. testleri çalıştır,
5. gerekli dokümantasyonu oluştur,
6. master spec ile audit et,
7. yalnızca Milestone 0 kapsamındaki sorunları düzelt,
8. tamamlandığında bana:
   - yapılanları,
   - test sonuçlarını,
   - mimariyi,
   - açık riskleri,
   - sonraki milestone için hazır olup olmadığını

raporla.

**Milestone 1'e geçme.**