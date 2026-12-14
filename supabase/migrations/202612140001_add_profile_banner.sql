-- Bannière personnalisable pour les profils auteurs Book-A-Boo.
alter table public.profiles
  add column if not exists banner_url text
    check (banner_url is null or char_length(banner_url) <= 2048);
