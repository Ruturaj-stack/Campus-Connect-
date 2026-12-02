REVOKE EXECUTE ON FUNCTION public.new_account(), public.request_notification(),public.message_notification(),public.enquiry_notification() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.new_account(),public.request_notification(),public.message_notification(),public.enquiry_notification() TO service_role;
REVOKE EXECUTE ON FUNCTION public.active_user(),public.can_request_student(uuid,uuid),public.in_conversation(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.active_user(),public.can_request_student(uuid,uuid),public.in_conversation(uuid) TO authenticated,service_role;
-- is_admin and owner_name deliberately remain callable in public listing policies; they return only caller-scoped permissions and public owner display names.
GRANT DELETE ON public.verification_requests TO authenticated;
CREATE POLICY verification_withdraw ON public.verification_requests FOR DELETE TO authenticated USING(user_id=(select auth.uid()) AND status='pending');
ALTER POLICY verify_institution_guard ON public.verification_requests WITH CHECK(institution_id=(SELECT institution_id FROM public.profiles WHERE id=(select auth.uid())));
ALTER POLICY property_institution_guard ON public.properties WITH CHECK(institution_id=(SELECT institution_id FROM public.profiles WHERE id=(select auth.uid())));
ALTER POLICY property_update_institution_guard ON public.properties WITH CHECK(institution_id=(SELECT institution_id FROM public.profiles WHERE id=(select auth.uid())));
ALTER POLICY sharing_student_guard ON public.room_sharing_posts WITH CHECK(institution_id=(SELECT institution_id FROM public.profiles WHERE id=(select auth.uid())) AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=(select auth.uid()) AND role='student'));
ALTER POLICY sharing_update_guard ON public.room_sharing_posts WITH CHECK(institution_id=(SELECT institution_id FROM public.profiles WHERE id=(select auth.uid())));