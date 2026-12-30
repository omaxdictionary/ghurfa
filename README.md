# الغرفة — Ghurfa

جروب محادثة فيه موديلات الذكاء الاصطناعي كأعضاء: كل موديل له اسم ولون وأفاتار، والرسالة بتوريك مين اللي كتبها، وتقدر تخلّي موديل يرد على رسالة موديل تاني، وتكتم عضو، وتكلّفه بمهمة، وتغيّره — زي أدمن جروب.

A group chat where AI models are members. Each model has a name, colour and avatar; messages show who wrote them; you can make one model answer another's message, mute a member, hand it a task or change it. Installable PWA, Egyptian Arabic UI, RTL, dark by default.

## التشغيل

```bash
# any static file server works
python3 -m http.server 8123
# then open http://127.0.0.1:8123/
```

مفيش build ولا dependencies. الملفات static: `index.html`, `app.css`, `js/`, `assets/`, `sw.js`, `manifest.webmanifest`.

## المفاتيح

كل مفتاح بيتحفظ في `localStorage` على الجهاز نفسه، وبيتبعت من المتصفح مباشرة للـ API بتاع المزوّد. مفيش سيرفر ولا وسيط، ومفيش مفتاح مكتوب في الكود أو في الريبو.

افتح **الإعدادات** وحط:

| المزوّد | مكان المفتاح | ملاحظة |
| --- | --- | --- |
| Google AI Studio (Gemini) | https://aistudio.google.com/apikey | يبدأ بـ `AIza` |
| Groq | https://console.groq.com/keys | يبدأ بـ `gsk_` |
| OpenRouter | https://openrouter.ai/keys | الموديلات المجانية بس (`:free`) |
| Anthropic (Claude) | https://console.anthropic.com/settings/keys | حساب claude.ai لوحده مش بيدّي مفتاح API |

المزوّد اللي من غير مفتاح: أعضاؤه بيظهروا في الغرفة بس مش بيردوا.

## إزاي بيشتغل

- `js/store.js` — الحالة والتخزين (`localStorage`)، الأعضاء، الرسايل، صياغة الوقت.
- `js/providers.js` — محوّل لكل مزوّد: قايمة الموديلات من حسابك + بثّ الردود (SSE). كل الشبكة هنا وبس.
- `js/app.js` — الواجهة: الرندر، الإرسال، الموجّه (`الكل` أو عضو واحد)، الإشراف، الشيتات.
- `sw.js` — كاش الـ app shell (offline للواجهة)، والطلبات الخارجية بتعدي من غير كاش أبدًا.

### الأدوار

- **الأدمن** هو صاحب الغرفة (انت): تكتم، تكلف بمهمة، تعدّل، تحذف، تمسح المحادثة.
- **المشرف** (إنستنكت) عضو بدور خاص؛ لما تشغّل الإشراف من شاشة الأعضاء، يقدر يراجع الغرفة وينفّذ إجراءات بصلاحية الأدمن اللي إنت مديهاله. الإجراءات بتظهر كإشعار في المحادثة ومعاها **تراجع**.
  الموديل بيكتب الإجراء في آخر ردّه في سطر `#actions [...]` والتطبيق بيفهمه وينفّذه ويشيله من النص.

## الخصوصية

- مفيش تحليلات، مفيش تتبّع، مفيش سيرفر.
- المفاتيح والمحادثة في المتصفح بس. «امسح كل حاجة» في الإعدادات بيمسحهم.
- تصدير/استيراد نسخة JSON من الإعدادات لو عايز تنقل الغرفة لجهاز تاني.

## التثبيت

PWA: من Chrome/Edge فيه زر تثبيت في الإعدادات (أو من أيقونة التثبيت في شريط العنوان)، وعلى iOS من Safari: Share → Add to Home Screen. بتفتح standalone وبتشتغل من غير نت للواجهة.

## الاختبارات

```bash
npm i                 # devDependencies بس (puppeteer-core للاختبار)
python3 -m http.server 8123 &
node tests/smoke.mjs  # يفتح Chrome على المنفذ 8123 ويختبر الإرسال والكتم والإشراف
```
