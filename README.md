# BITworks AI Lab: website

The website where students in Classes 3–8 register, pay, and run their class lab.
Built with **Next.js 16**, **Supabase** (login, database, file storage) and **Razorpay** (payments).

```
Parent registers student ──► confirms email ──► pays for the class (Razorpay)
        │                                              │
        ▼                                              ▼
 students row (class fixed)                 enrolments row (valid for the academic year)
                                                       │
  /learn/[grade]  lesson plan + progress   ◄───────────┤ checked on every request
  /run/[grade]/…  the class lab (Classes 3–8, in the browser)
  /api/download/N gated lab downloads (no lab uses this now; every class runs in the browser)
```

## What's included

| Area | Features |
|---|---|
| Public site | Landing page with a live in-browser hand-tracking demo, class pages generated from each `SYLLABUS.md`, pricing, FAQ, safety section, privacy/terms/refund templates, contact page, dark mode |
| Registration | 5-step wizard: student, school, residence (PIN-code auto-fill), parents/guardian, account + parental consent. Checks every step; restores an unfinished form after a reload |
| Authentication | Email + password with email confirmation, password reset, session refresh in `src/proxy.ts` |
| Authorization | Students can take **several classes**: each class lab opens **only with a paid enrolment for that class** (their registered class is their *home class*). Teachers see only the classes assigned to them (a limited roster, no contact details). Admins see everything. Enforced in the database (Row Level Security) **and** on the server |
| Payments | Razorpay Checkout (UPI, cards, net banking, wallets), server-side signature check, webhook backup, coupons (including 100% free), printable receipts, one price per class per academic year |
| Labs | Classes 3–8 are served from `lab-content/` behind access checks with strict security headers. Work saves to the student's account and is restored on any computer. Students sharing a computer cannot see each other's work. **Face prints never leave the computer** |
| Student dashboard | Progress ring, open lab, lesson plan with completed lessons ticked, access dates, announcements, receipts |
| Teacher | Roster per class, progress, last active, post announcements, preview the lab |
| Admin | KPIs, students (search, filter, CSV export), student detail (grant/revoke access, change class), payments, prices, coupons, announcements, staff roles, privacy requests, audit log |
| Privacy (India DPDP Act) | Verified parental consent with version and time, download-my-data, deletion requests, data kept to a minimum |

## Set-up (about 30 minutes)

### 1. Supabase
1. Create a project at supabase.com (region: Mumbai).
2. **SQL Editor:** run these three files, one at a time and in this order (open each file, copy all of it, paste, **Run**). Each is safe to run again.
   1. `supabase/migrations/0001_init.sql` (tables, security rules, sign-up trigger, payments, the five classes)
   2. `supabase/migrations/20261130120000_course_catalog.sql` (course pages)
   3. `supabase/migrations/20261201090000_parent_name_required.sql` (parent/guardian name rule)
   4. `supabase/migrations/20261202090000_schools.sql` (schools; teachers see only their school's students)
3. **Authentication → URL configuration:**
   - Site URL = your domain.
   - Redirect URLs: `https://YOUR-DOMAIN/auth/confirm` and `http://localhost:3000/auth/confirm`.
4. **Authentication → Providers → Email:** keep "Confirm email" ON.
5. **Authentication → Emails → SMTP:** add your own SMTP provider before real families sign up. The built-in sender is only for testing: it sends very few emails per hour and only to the email addresses of your Supabase team members.
6. Copy the API keys into `.env.local` (see `.env.example`): **Project Settings → API Keys**. The *publishable* key (or legacy *anon* key) goes in `NEXT_PUBLIC_SUPABASE_ANON_KEY`; the *secret* key (or legacy *service_role* key) goes in `SUPABASE_SERVICE_ROLE_KEY`.

### 2. Razorpay
1. Create the account and complete KYC. Start with **Test mode** keys.
2. Put the key ID and secret in `.env.local`.
3. **Webhooks:** URL `https://YOUR-DOMAIN/api/razorpay/webhook`, events `payment.captured`, `order.paid`, `payment.failed`. Use the same secret as `RAZORPAY_WEBHOOK_SECRET`.
4. Razorpay must approve your website before you can go live. It checks for the privacy, terms, refund and contact pages; these exist, but **have the legal pages reviewed by a lawyer first**.

### 3. Lab content
```bash
npm install
npm run sync-labs          # copies the class labs from ../Class-4, ../class-5, ../Class-6, ../class-7
npm run upload-downloads   # uploads downloadable labs to a PRIVATE storage bucket (not used at the moment)
```
Run `sync-labs` again whenever a lab or a `SYLLABUS.md` changes. Commit `lab-content/`; it is deployed with the site. `lab-downloads/` is not deployed; it goes to Supabase Storage.

### 4. Run and deploy
```bash
npm run dev               # http://localhost:3000
```
Deploy on **Vercel**: import the `website` folder, add the same environment variables, and set `NEXT_PUBLIC_SITE_URL`.

### 5. Make yourself admin
Sign up on the site, then run this in the Supabase SQL editor:
```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```
Teachers sign up normally; you then give them their role and classes in **Admin → Teachers & admins**.

## Schools and teachers

- There is no school list to maintain. The school name is **required** when registering, and **Admin → Schools** lists every school that registered students gave, with students per class. Names are matched ignoring capitals and extra spaces; use **Rename or merge** to join different spellings of the same school.
- **Admin → Teachers & admins:** a teacher is given a school (required) and the classes they teach there (for example KPL School · Class 4). They see only those students, can post announcements only to them, and can open those class labs in preview mode. Save again with another school to add classes there; remove one with the × on its badge.
- Families cannot change their school themselves (the database refuses it); an admin can, on the student's page.

## Courses and the admin course editor

Admins manage courses at **/admin/courses** (only accounts with the `admin` role can open it; every save is checked on the server and written to the audit log).

- **New course** creates a course with its own page at `/courses/<address>`: title, tagline, description, icon, colour, audience, duration, format, price, what's included, requirements, outcomes, course plan and Q&A. Drafts are visible only to admins (with an "Edit this page" bar).
- Visitors browse **/courses** (the *Courses* tab), open a course, then register (free) and come back to the course page. Paying is a separate step, now or later.
- A course can be **linked to a class lab (Class 3–8)**. Linked courses are paid through the existing class checkout and unlock the lab; their price is kept in step with the `courses` table. Other courses are paid through `/courses/<address>/checkout` (`course_orders`, `course_enrolments`), and accept coupons that are not tied to a class.
- **Setup:** run `supabase/migrations/20261130120000_course_catalog.sql` once in the Supabase SQL editor. It adds the tables and creates editable pages for Classes 3–8. Existing databases also run `20261223090000_class_3.sql`. Until catalog setup is run, the site shows the six fallback classes and the admin page explains what to do.

## Tests
```bash
npm run test:db        # 34 security checks on the real schema (in-memory Postgres)
npm run test:bridge    # lab save/restore + shared-computer isolation, in Chrome
npm run test:labs      # each lab under the site's security headers, in Chrome
npm run test:register  # registration wizard end-to-end (needs `npm run start -- -p 3005`)
```
Browser tests use the installed Google Chrome. Set `CHROME=` to another path if needed.

## Before going live (placeholders to replace)
- `src/lib/config.ts`: support email, phone and registered business name.
- Prices: **Admin → Courses** (the seed values ₹1,999 / ₹2,499 / ₹2,499 / ₹2,999 are placeholders).
- `src/app/(site)/legal/[doc]/page.tsx`: lawyer-reviewed privacy policy, terms and refund policy (including your refund window).
- GST: the receipt is not a tax invoice. Add your GSTIN and invoice numbering if you are registered.

## Known limitations
- **Class 5 runs in the browser.** `lab-content/class-5` is the browser edition of the AI Vision Code IDE (`../class-5/AIVisionIDE_v1.4`). Python, numpy and OpenCV run in Pyodide inside a Web Worker (`js/pyworker.js`); the camera and the face AI (face-api.js: SSD face finder, face recognition, emotion) run in the page (`js/engine.js`). `py/aivision.py` keeps the desktop library's functions, so the 56 experiments in `data/experiments.json` are unchanged. It is **not** a plain copy of the desktop folder: do not let `sync-labs` overwrite it. Regenerate only `data/experiments.json` when the experiments change. Work and progress sync to the account (`aiv5_` keys); face photos (`aiv5_faces`) stay on the computer. First visit downloads about 25 MB (Pyodide + OpenCV), cached afterwards.
- Lab files cannot be fully protected from a paying student who saves the page. The access checks stop everyone else.
- Some Class 7 voice projects use the browser's speech service (Chrome/Edge send that audio to Google/Microsoft). The privacy policy says so.

## Page builder

Admins design pages at **Admin > Pages** (or **Design the page** on a course) and publish them. Nothing shows until it is published.

- Set up: run `supabase/migrations/20261220090000_page_builder.sql` in the Supabase SQL editor. It also makes the public `site-media` bucket for pictures.
- Blocks: `src/components/page-blocks.tsx` (what they look like) and `src/lib/page-builder/config.tsx` (their fields). To add a block, add it to both.
- Built-in templates: `src/lib/page-builder/templates.ts`. Admins can also save their own from the editor.
- Price, dates, duration and the enrol button are read live from the course details; they are not stored in the page.

## Google search

- Build with `NEXT_PUBLIC_SITE_URL` set to the real https address. Without it the site asks search engines to stay away.
- `/robots.txt` and `/sitemap.xml` are made from the published courses and pages.
- To prove ownership in Google Search Console, choose "URL prefix" > "HTML tag", put the code in `GOOGLE_SITE_VERIFICATION`, and deploy again.
- Ownership of biitworks.netlify.app is proved by `public/googlebef388504567d8e2.html`. Keep that file, or Search Console access is lost.
- If the domain changes, change `NEXT_PUBLIC_SITE_URL`, deploy, and add the new address in Search Console.

## Contact form

- `/contact` sends messages through Netlify Forms, so it works only on the deployed site (on your computer it shows "not sent").
- Netlify emails each message to the address under Project > Forms > Submission notifications, and keeps a copy there. Form detection must be on.
- The field names are in both `src/components/contact-form.tsx` and `public/__forms.html`. Change both together, and deploy the `public` folder.

## Registration, payment and access

- **Registering is free** and never depends on paying. After confirming the email, the parent returns to the course they picked (or the dashboard).
- **A course opens only when it is paid for**, is free, or an admin opens it on the student's page (for cash or direct transfers). The server checks this on every request.
- Without real Razorpay keys (`env.paymentsOpen`), families can register but see "Online payment opens soon" instead of a pay button. Add the keys and build again to switch payment on.
- Lessons for paid students: **Admin > Courses > (course)**. Set up: run `supabase/migrations/20261221090000_course_materials.sql`.
