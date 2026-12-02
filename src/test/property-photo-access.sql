-- Run with the database read-query tool. Exercises the installed policy expressions
-- against isolated SELECT-only fixtures; no accounts, listings or files are saved.
WITH policies AS (
  SELECT policyname,
    replace(replace(replace(qual, 'auth.uid()', 'objects.reader'),
      'is_admin(listing.institution_id)', '(objects.admin_institution = listing.institution_id)'),
      'is_admin(post.institution_id)', '(objects.admin_institution = post.institution_id)') AS expression
  FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname IN ('photo_read', 'photo_admin_read')
), fixtures AS (
  SELECT $fixtures$
WITH properties(id, owner_id, status, institution_id, name) AS (VALUES
  ('listing', 'alice', 'approved', 'campus', 'home'),
  ('pending', 'alice', 'pending', 'campus', 'unpublished'),
  ('attacker', 'mallory', 'approved', 'other', 'private/file')),
property_images(property_id, url) AS (VALUES
  ('listing', 'alice/listing/photo'),
  ('listing', 'alice/wrong/photo'),
  ('attacker', 'alice/private/photo'),
  ('listing', 'unrelated'),
  ('pending', 'alice/pending/photo')),
room_sharing_posts(user_id, status, institution_id, image_urls) AS (VALUES
  ('alice', 'approved', 'campus', ARRAY['alice/sharing/photo']),
  ('mallory', 'approved', 'other', ARRAY['alice/sharing/private']),
  ('alice', 'pending', 'campus', ARRAY['alice/sharing/pending'])),
objects(test, bucket_id, name, reader, admin_institution, public_expected, admin_expected) AS (VALUES
  ('uploader reads own unlinked photo', 'property-photos', 'alice/private/photo', 'alice', NULL, true, false),
  ('stranger cannot read private photo', 'property-photos', 'alice/private/photo', 'bob', NULL, false, false),
  ('anonymous cannot read private photo', 'property-photos', 'alice/private/photo', NULL, NULL, false, false),
  ('approved listing requires server-issued link', 'property-photos', 'alice/listing/photo', NULL, NULL, false, false),
  ('approved foreign reference denied', 'property-photos', 'alice/private/photo', 'bob', 'other', false, false),
  ('wrong property folder denied', 'property-photos', 'alice/wrong/photo', 'bob', 'campus', false, false),
  ('unrelated object name denied', 'property-photos', 'unrelated', 'bob', 'campus', false, false),
  ('approved sharing requires server-issued link', 'property-photos', 'alice/sharing/photo', NULL, NULL, false, false),
  ('foreign sharing reference denied', 'property-photos', 'alice/sharing/private', 'bob', 'other', false, false),
  ('pending listing private for strangers', 'property-photos', 'alice/pending/photo', 'bob', NULL, false, false),
  ('pending sharing private for strangers', 'property-photos', 'alice/sharing/pending', 'bob', NULL, false, false),
  ('moderator can review pending listing', 'property-photos', 'alice/pending/photo', 'moderator', 'campus', false, true),
  ('moderator can review pending sharing', 'property-photos', 'alice/sharing/pending', 'moderator', 'campus', false, true),
  ('other institution moderator denied', 'property-photos', 'alice/pending/photo', 'moderator', 'other', false, false),
  ('other bucket denied', 'verification-documents', 'alice/listing/photo', 'alice', 'campus', false, false))
SELECT test, coalesce((
$fixtures$ AS prefix
)
SELECT policyname,
  query_to_xml(prefix || expression || '), false) = ' ||
    CASE WHEN policyname = 'photo_read' THEN 'public_expected' ELSE 'admin_expected' END ||
    ' AS passed FROM objects', true, false, '') AS results
FROM policies CROSS JOIN fixtures;