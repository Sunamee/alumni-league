
## Shortened honor labels (January 1, 2027)
The 694 Arizona Republic honor notes were shortened for space, e.g.
"Arizona Republic All-Arizona first-team offense · Wide receiver" → "Arizona Republic All-Arizona 1st Team · WR".
first-team offense/defense → 1st Team · honorable mention → Honorable Mention · "(named as a 2023 awards nominee)" → "(2023 nominee)" ·
positions: QB RB WR TE OL C DL DE LB OLB DB S FS EDGE ATH K P KR PR RS LS APB FLEX.
The original wording is kept in private.awards_note_backup. To undo:
  update public.awards a set note = b.note from private.awards_note_backup b where a.id = b.award_id;

## Abbreviated positions (January 1, 2027)
Full-word positions were abbreviated for space (605 athletes). Football: QB RB WR TE OL C DL DE LB OLB DB S FS EDGE ATH K P KR PR RS LS APB FLEX
(two-way players keep both, e.g. WR/DB). Other sports: Forward → F, goalkeeper note → GK, Diving/Diver → DIV,
track groups Sprints SPR · Throws THR · Jumps JMP · Hurdles HUR · Distance DIST · Multi(s) MULTI.
Originals are in private.athlete_position_backup. To undo:
  update public.athletes a set position = b.position from private.athlete_position_backup b where a.id = b.athlete_id;
