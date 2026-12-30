ALTER TABLE public.pt_settings DROP CONSTRAINT pt_settings_day;
ALTER TABLE public.pt_settings ADD CONSTRAINT pt_settings_day CHECK (period_start_day BETWEEN 1 AND 31);