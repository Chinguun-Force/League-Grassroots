-- 'clock': the statistician set the game clock by hand (it ran during a stoppage, or was stopped by mistake).
-- Its clock value is the corrected time; minutes on court restart from it.
alter table public.game_events drop constraint if exists game_events_type_check;
alter table public.game_events add constraint game_events_type_check check (type in (
  'p2','m2','p3','m3','p1','m1','or','dr','as','st','bl','to','pf',
  'sub','timeout','period_start','period_end','void','adj','clock'));
