-- Clear known sequential *demo* WhatsApp/phone placeholders on doctors.
-- Safe to run in the Supabase SQL editor (no secrets, no row deletes).
-- Does NOT invent real numbers — only blanks fake patterns so wa.me stops
-- opening dead chats. After this, set real phones via /admin/doctors
-- (or match docs/doctors/palestine-doctors-contacts.json / nablus list).
--
-- Re-running is safe: rows that already have a non-placeholder number are left alone.
--
-- Preview first:
--   SELECT id, name, city, phone, whatsapp FROM doctors
--   WHERE regexp_replace(coalesce(phone, ''), '\D', '', 'g')
--         ~ '^(00)?(970)?599(000111|111222|222333|333444|555666|777888)$'
--      OR regexp_replace(coalesce(whatsapp, ''), '\D', '', 'g')
--         ~ '^(00)?(970)?599(000111|111222|222333|333444|555666|777888)$'
--      OR name ILIKE '%طارق كنعان%'
--      OR name ILIKE '%إياد السروجي%';

UPDATE doctors
SET phone = NULL, whatsapp = NULL
WHERE
  regexp_replace(coalesce(phone, ''), '\D', '', 'g')
    ~ '^(00)?(970)?599(000111|111222|222333|333444|555666|777888)$'
  OR regexp_replace(coalesce(whatsapp, ''), '\D', '', 'g')
    ~ '^(00)?(970)?599(000111|111222|222333|333444|555666|777888)$';

-- Optional: list Nablus rows that still need a real WhatsApp number
-- SELECT id, name, category, phone, whatsapp
-- FROM doctors
-- WHERE city ILIKE '%nablus%' OR city ILIKE '%نابلس%'
-- ORDER BY name;
