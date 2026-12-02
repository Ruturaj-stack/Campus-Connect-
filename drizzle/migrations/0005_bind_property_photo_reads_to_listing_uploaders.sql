ALTER POLICY photo_read ON storage.objects USING (
  bucket_id = 'property-photos' AND (
    (storage.foldername(objects.name))[1] = (SELECT auth.uid()::text)
    OR EXISTS (
      SELECT 1 FROM public.property_images AS image
      JOIN public.properties AS listing ON listing.id = image.property_id
      WHERE image.url = objects.name
        AND listing.status = 'approved'
        AND listing.owner_id::text = (storage.foldername(objects.name))[1]
        AND listing.id::text = (storage.foldername(objects.name))[2]
    )
    OR EXISTS (
      SELECT 1 FROM public.room_sharing_posts AS post
      WHERE objects.name = ANY(post.image_urls)
        AND post.status = 'approved'
        AND post.user_id::text = (storage.foldername(objects.name))[1]
        AND (storage.foldername(objects.name))[2] = 'sharing'
    )
  )
);
ALTER POLICY photo_admin_read ON storage.objects USING (
  bucket_id = 'property-photos' AND (
    EXISTS (
      SELECT 1 FROM public.property_images AS image
      JOIN public.properties AS listing ON listing.id = image.property_id
      WHERE image.url = objects.name
        AND listing.owner_id::text = (storage.foldername(objects.name))[1]
        AND listing.id::text = (storage.foldername(objects.name))[2]
        AND public.is_admin(listing.institution_id)
    )
    OR EXISTS (
      SELECT 1 FROM public.room_sharing_posts AS post
      WHERE objects.name = ANY(post.image_urls)
        AND post.user_id::text = (storage.foldername(objects.name))[1]
        AND (storage.foldername(objects.name))[2] = 'sharing'
        AND public.is_admin(post.institution_id)
    )
  )
);