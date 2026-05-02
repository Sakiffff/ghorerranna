-- Make newly created chef profiles visible by default so their dishes appear in the catalog immediately.
ALTER TABLE public.chefs ALTER COLUMN verified SET DEFAULT true;

-- Also flip existing unverified, non-disabled chefs to visible so current posts show up.
UPDATE public.chefs SET verified = true WHERE verified = false AND disabled = false;