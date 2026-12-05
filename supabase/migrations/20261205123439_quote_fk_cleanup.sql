-- =====================================================================
-- Drop single-column FKs now covered by the composite same-studio /
-- same-quote FKs from 20261205122638_quote_builder (identical ON DELETE
-- behaviour). Two FKs between the same tables make PostgREST embeds
-- ambiguous ("more than one relationship was found").
-- =====================================================================
alter table public.quotes       drop constraint quotes_lead_id_fkey;              -- -> quotes_lead_same_studio
alter table public.quote_events drop constraint quote_events_quote_id_fkey;       -- -> quote_events_quote_same_studio
alter table public.quote_lines  drop constraint quote_lines_quote_id_fkey;        -- -> quote_lines_quote_same_studio
alter table public.quote_lines  drop constraint quote_lines_quote_event_id_fkey;  -- -> quote_lines_event_same_quote
