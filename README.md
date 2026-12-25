# آگاهیم | سامانه مدیریت تعهدات مالیاتی

وب‌سایت و پرتال PWA برای مدیریت پرونده‌ها، اوراق و تعهدات مالیاتی کسب‌وکارهای حقیقی و حقوقی، با تقویم جلالی سررسیدها و هشدار پیامکی.

> وضعیت: نمونهٔ اولیهٔ سمت کلاینت. داده‌ها فقط در `localStorage` مرورگر ذخیره می‌شوند و ورود با OTP و ارسال پیامک شبیه‌سازی شده است.

## پشته فنی

Vite · React 19 · TypeScript · Tailwind CSS 4 · vite-plugin-pwa · Vitest

## اجرا

```bash
bun install
bun run dev      # http://localhost:3000
```

| دستور | کاربرد |
|---|---|
| `bun run lint` | بررسی TypeScript و ESLint |
| `bun run test` | اجرای تست‌ها |
| `bun run build` | بیلد production در `dist/` |
| `bun run preview` | پیش‌نمایش بیلد |

## تنظیمات

متغیرهای محیطی در `.env.example` آمده‌اند. `WEGLOT_API_KEY` اختیاری است؛ بدون آن، ترجمهٔ Weglot غیرفعال می‌شود.

## ساختار

- `src/components/public` — صفحات وب‌سایت عمومی
- `src/components/portal` — پرتال مشتریان (داشبورد، پرونده‌ها، گردش‌کار، گزارش‌ها)
- `src/components/admin` — مدیریت مهلت‌های قانونی
- `src/utils` — موتورهای محاسبه (مهلت‌ها، جرایم مواد ۱۹۰ و ۱۹۲، تاریخ جلالی، خروجی PDF و Excel)
- `src/config` — پیکربندی مراحل، فرم‌ها و تعطیلات رسمی

## استقرار

خروجی `dist/` به‌صورت SPA استاتیک از طریق `worker.js` (Cloudflare Workers Assets) سرو می‌شود.
