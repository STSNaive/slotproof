# Slotproof · v1 contract

One person works on at most one task at a time. Work can pause and resume at any
whole minute, with no setup cost. All intervals include their start and exclude
their end. Both availability and each task's allowed windows are unions. Overlap
never creates a second person. Every minute costs the same, with no priorities.

    day 2026-12-20 +08:00
    open 09:00 12:00 13:00 17:00
    task Lab 100 10:00 12:00
    task Draft 240 09:00 17:00

* One record per line. Blank lines and whole-line comments starting with # are
  ignored. Use spaces or tabs between fields. UTF-8, LF or CRLF, optional initial BOM. Non-comment records use at most 20,000 UTF-16 units.
* Optional single `day YYYY-MM-DD OFFSET` before any other records. It enables short
  HH:MM times for that day only and sets the display offset. Otherwise use full
  YYYY-MM-DDTHH:MMZ or YYYY-MM-DDTHH:MM±HH:MM. No implicit local time, daylight
  saving inference, fractions, seconds or 24:00. Use a full time for the next day.
* Offset Z or ±00:00 through ±14:00 with minutes 00–59. -00:00 (unknown)
  is rejected. Use Gregorian years 0001–9999. UTC instants must fit that range.
* One or more open records and one or more tasks. Each record has one or more
  start/end pairs. Every end must be strictly later than its paired start.
* Task IDs are 1–40 Unicode letters, decimal digits, combining marks, dots,
  underscores or hyphens. Start with a letter or digit. Case sensitive, NFC
  normalized. Demands are canonical positive integers up to 1,000,000 minutes.
* Limits per problem: 64 tasks, 256 interval pairs total, 2,048 lines, 96 KiB.
  A disjoint window is valid input. It may be impossible to finish the task.

A certificate starts with "slotproof 1", then chronologically ordered
"work ID START END" lines (full UTC times ending in Z). If some work cannot
fit, a final "cut ID ..." line names distinct tasks whose combined demand
exceeds their combined available minutes by **exactly** the unscheduled total.
A complete schedule needs no cut. Same text rules, at most 32,768 lines and
8 MiB per certificate. A certificate is always checked against the original
problem. A valid partial schedule alone is insufficient.

The program maximizes minutes assigned. It makes no promise about maximizing
the count or value of completed tasks, minimizing interruptions, or distributing
the shortage fairly. A cut can have several equally valid forms.
