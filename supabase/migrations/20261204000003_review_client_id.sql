-- Offline reviews carry a client-generated id so a retried or doubled sync stores each review once.
alter table public.review_logs add column client_id uuid unique;
