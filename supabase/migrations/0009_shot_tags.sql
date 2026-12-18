-- Shot tags for the official statistics: points in the paint and fast-break points.
-- The statistician tags a made shot after recording it, so the tag is its own append-only event:
-- type 'tag', ref_id = the shot, tags = the shot's tags from now on (the latest tag event wins; [] clears).
alter table public.game_events add column if not exists tags text[];
alter table public.game_events drop constraint if exists game_events_tags_check;
alter table public.game_events add constraint game_events_tags_check
  check (tags is null or tags <@ array['paint', 'fastbreak']::text[]);
alter table public.game_events drop constraint if exists game_events_type_check;
alter table public.game_events add constraint game_events_type_check check (type in (
  'p2','m2','p3','m3','p1','m1','or','dr','as','st','bl','to','pf',
  'sub','timeout','period_start','period_end','void','adj','clock','tag'));
