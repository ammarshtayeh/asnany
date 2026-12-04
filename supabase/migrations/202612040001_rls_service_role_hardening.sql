-- Launch security: close open RLS policies that used USING (true) / WITH CHECK (true)
-- for "admin" write paths. App APIs use the service role key server-side.

-- Discount card members: public may INSERT requests only; no public read/update/delete
DROP POLICY IF EXISTS "admin all discount card members" ON discount_card_members;
CREATE POLICY "service role discount card members" ON discount_card_members
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "admin all discount card plans" ON discount_card_plans;
CREATE POLICY "service role discount card plans" ON discount_card_plans
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Subscription packages / requests / ticker: keep public reads; lock writes to service role
DROP POLICY IF EXISTS "admin all subscription packages" ON subscription_packages;
CREATE POLICY "service role subscription packages" ON subscription_packages
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "admin all doctor subscriptions" ON doctor_subscriptions;
CREATE POLICY "service role doctor subscriptions" ON doctor_subscriptions
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "admin all ticker items" ON news_ticker_items;
CREATE POLICY "service role ticker items" ON news_ticker_items
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Marketplace ads: keep public insert+read; remove broad authenticated write if present
DROP POLICY IF EXISTS "admin all marketplace ads" ON marketplace_ads;
CREATE POLICY "service role marketplace ads" ON marketplace_ads
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
