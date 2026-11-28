# מנהל השיחות

אפליקציה (PWA) להתקנה על מסך הבית. כותבים הנחיה או מעלים קבצים, הם נשמרים ברשימה בצד.
פריט מסומן "הועבר למנהל" רק אחרי שהגשר שבמחשב העביר אותו ל-Claude Code והחזיר הצלחה.

## הפעלה
1. שרת (במקום שנגיש מהטלפון ומהמחשב): `APP_TOKEN=סיסמה BRIDGE_TOKEN=סיסמה2 node server.js`
2. במחשב של המנהל: `SERVER_URL=https://הכתובת BRIDGE_TOKEN=סיסמה2 node bridge/bridge.js`
   (ברירת מחדל מריץ `claude -p "<הנחיה>"`; אפשר לשנות עם MANAGER_CMD / MANAGER_ARGS)
3. בטלפון/דפדפן: פותחים את הכתובת ובוחרים "הוסף למסך הבית".

## פריסה בנטליפיי
- Base directory: `app`. משתני סביבה: `APP_TOKEN`, `BRIDGE_TOKEN`.
- הפונקציה ב-`netlify/functions/api.mjs` מחליפה את `server.js` (שנשאר להרצה מקומית).
- מגבלה: גוף בקשה עד כ-6MB, כלומר קבצים קטנים עד כ-4MB לכל שליחה.

## תזמון הגשר (פעמיים ביום)
הגשר רץ פעם אחת ויוצא: `node bridge/bridge.js --once`. מתזמנים במחשב, למשל ב-crontab (Mac/Linux), ב-8:00 וב-18:00:

    0 8,18 * * * SERVER_URL=https://האתר-שלך.netlify.app BRIDGE_TOKEN=... /usr/bin/node /נתיב/app/bridge/bridge.js --once

אפשר גם להריץ ידנית בכל רגע. הודעות שנשלחו בין הריצות יחכו עם הסימון "ממתין להעברה".
