-- Explicit restrictive policies document that enquiry records and rate counters
-- are inaccessible to public visitors, including future permissive policy additions.
create policy snj_enquiries_are_private on public.snj_enquiries
  as restrictive for all to anon, authenticated using (false) with check (false);
create policy snj_request_limits_are_private on snj_private.request_limits
  as restrictive for all to anon, authenticated using (false) with check (false);
