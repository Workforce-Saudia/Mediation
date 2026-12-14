-- =====================================================================
--  Update 005 – worker religion (+ age & religion sent to Zapier/webhooks)
--  Run ONCE in Supabase → SQL Editor, after migration-004.sql. Safe to re-run.
-- =====================================================================

alter table public.workers add column if not exists religion text;

do $$ begin
  alter table public.workers add constraint workers_religion_check
    check (religion is null or religion in ('muslim', 'non_muslim'));
exception when duplicate_object then null; end $$;

create index if not exists workers_religion_idx on public.workers (religion);
create index if not exists workers_age_idx on public.workers (age);

-- Webhook payload: include the worker's age and religion
create or replace function public.on_submission_created() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_worker jsonb;
begin
  if new.status = 'spam' then
    return new; -- flagged entry: stays in the dashboard for review, no automation
  end if;
  if new.worker_id is not null then
    select jsonb_build_object('id', w.id, 'worker_code', w.worker_code, 'name', w.name,
                              'age', w.age, 'religion', w.religion,
                              'country', c.name_en, 'country_code', c.code)
      into v_worker
      from public.workers w join public.countries c on c.id = w.country_id
     where w.id = new.worker_id;
  end if;
  perform public.fire_webhooks('submission.created', new.form_slug, jsonb_build_object(
    'event', 'submission.created',
    'id', new.id,
    'form', new.form_slug,
    'created_at', new.created_at,
    'lang', new.lang,
    'page_url', new.page_url,
    'utm', coalesce(new.utm, '{}'::jsonb),
    'worker', v_worker,
    'data', new.data
  ));
  return new;
end $$;
