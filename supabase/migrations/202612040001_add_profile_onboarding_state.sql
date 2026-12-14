alter table public.profiles
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists onboarding_intent text
    check (onboarding_intent is null or onboarding_intent in ('read', 'write', 'explore'));
