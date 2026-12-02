ALTER POLICY photo_read ON storage.objects TO authenticated USING (
  bucket_id = 'property-photos'
  AND (storage.foldername(objects.name))[1] = (SELECT auth.uid()::text)
);