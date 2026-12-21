# LSTE 2027: decisions awaiting Q-Leap (audit of 7 Dec 2026)

Decided on 7 Dec 2026: hero stays sponsor-first during the sponsor search;
"Maximum ROI" removed; "100 % QA-focused" kept; "4 countries" tile replaced by
LU·FR·BE·DE; "19 sponsors and partners in 2026" on /become-a-sponsor/;
lste-2027.ics generated and linked from /venue/.

Internal file (documentation/ is excluded from the Jekyll build). Nothing here
is on the site. Every [TO CONFIRM] slot needs a verified value from Q-Leap; no
figure, price or benefit below has been invented.

## A. One figure per indicator, the same everywhere

| Indicator | Where | Current value | Decision |
|---|---|---|---|
| Organisations 2026 | Homepage stats | 100+ | [TO CONFIRM] or remove the tile |
| Organisations | /become-a-sponsor/ stats | 100+ | DECIDED 2026-12-21 (Lucas): 100+ everywhere, like the homepage. The 2025 edition pages keep their own dated figure (60+ in 2025). |
| Sponsors | /become-a-sponsor/ | 15+ trusted sponsors | edition-2026 says "19 sponsors and partners": pick one |
| Audience share | /become-a-sponsor/ | 100 % QA and testing-focused | source, or reword without a figure |
| Countries | Homepage stats | 4 countries connected | source (LU, FR, BE, DE?), or remove |
| Attendance 2026 | everywhere | 460 = registrations | number of people present [TO CONFIRM], like 2025 ("400+ registrations, nearly 300 participants") |
| Claims | sponsor H2 "Maximum ROI", "entire QA community" (footer, sponsor meta), "premier" (removed from homepage meta) | unsourced | keep or soften |

## B. Homepage hero: sponsors first or tickets first?

Today (sponsor-search mode asked on 7 Dec): badge "LSTE 2027 · Sponsorship open",
primary button "Become a sponsor", ticket second.
Audit proposal for LinkedIn traffic:
- Badge: "Free software testing conference · 25 Nov 2027 · Luxembourg City"
- Primary: "Get your free ticket"; secondary: "Become a sponsor"

## C. /become-a-sponsor/ content

- Title: "Sponsor LSTE 2027 | Software Testing Conference Luxembourg"
- Comparison table (no prices), rows to fill from the 2027 sponsor brochure:

  | Benefit | Gold | Platinum |
  |---|---|---|
  | Logo on site and on-site signage | [TO CONFIRM] | [TO CONFIRM] |
  | Booth / on-site activation | [TO CONFIRM] | [TO CONFIRM] |
  | Keynote or talk slot | [TO CONFIRM] | [TO CONFIRM] |
  | Workshop | [TO CONFIRM] | [TO CONFIRM] |
  | Lead scanning | [TO CONFIRM] (see D) | [TO CONFIRM] (see D) |
  | Pre-event content (LinkedIn, newsletter, Silicon Luxembourg) | [TO CONFIRM] | [TO CONFIRM] |

- 2026 sponsor logos block: reuse the homepage strip (already on the site).
- 1-page PDF: slot for assets/downloads/lste-2027-sponsoring.pdf [FILE TO PROVIDE].
- Deadline to appear on printed material: [DATE TO CONFIRM].
- Contact form instead of mailto: needs a tool (Odoo form?) and a privacy notice.

## D. GDPR

/become-a-sponsor/ promises "badge QR lead scanning". /privacy-policy/ does not
cover: sharing scanned attendee data with sponsors, Odoo registration, photos
and videos of attendees. Either Q-Leap's DPO validates an added section, or
the promise is removed from the sponsor page.

## E. 2027 milestones box (top of /schedule/ and /speakers/)

- Call for speakers opens: [DATE]
- Call for speakers closes: [DATE]
- Programme announced: [DATE]
- Workshop booking opens: [DATE]
- Event: 25 November 2027, 13:00-21:00, Hôtel Parc Belle-Vue (confirmed)

## F. /call-for-speakers/

Deadline [DATE], themes [LIST], formats and durations [keynote X min, workshop
Y min], submission form [TOOL]. To validate with the programme committee.

## G. Email capture and calendar

- Newsletter is a mailto today: choose a tool (Odoo mailing list 39/40?).
- "Add to calendar": scripts/generate-ics.mjs still writes lste-2026.ics.
  Switching it to lste-2027.ics (25/11/2027 13:00-21:00, Hôtel Parc
  Belle-Vue) is a small change once approved.

## H. Content line

Stop the generic "insights" articles (src/news-queue, published every Tuesday
by .github/workflows/publish-weekly-news.yml). Replace with 2026 talk
summaries, interviews with transcripts, videos. Decision: pause the workflow?

## I. Sponsor media kit

/resources/ is a brand kit (noindex, fine). An audience/benefits PDF for
sponsors is missing: depends on A and C.
