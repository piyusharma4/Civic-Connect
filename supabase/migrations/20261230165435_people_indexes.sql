-- The scoreboard counts fixes per person, and deleting an account looks up both columns.
create index issues_fix_by on public.issues (fix_by);
create index issues_assignee on public.issues (assignee_id);
