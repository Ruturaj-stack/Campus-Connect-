ALTER TABLE public.verification_requests ADD COLUMN enrollment_number text;
UPDATE public.verification_requests v SET enrollment_number=p.enrollment_number FROM public.profiles p WHERE p.id=v.user_id;
CREATE INDEX verification_user_created ON public.verification_requests(user_id,created_at DESC);
CREATE INDEX verification_institution_status ON public.verification_requests(institution_id,status,created_at DESC);
CREATE INDEX properties_institution_created ON public.properties(institution_id,created_at DESC);
CREATE INDEX images_property_position ON public.property_images(property_id,position);
CREATE INDEX rooms_property ON public.rooms(property_id);
CREATE INDEX sharing_user_created ON public.room_sharing_posts(user_id,created_at DESC);
CREATE INDEX sharing_institution_status ON public.room_sharing_posts(institution_id,status,created_at DESC);
CREATE INDEX blocks_blocked ON public.blocks(blocked_id);
CREATE INDEX requests_post ON public.roommate_requests(post_id);
CREATE INDEX enquiries_user_created ON public.property_enquiries(user_id,created_at DESC);
CREATE INDEX enquiries_property_created ON public.property_enquiries(property_id,created_at DESC);
CREATE INDEX saved_property ON public.saved_properties(property_id);
CREATE INDEX participants_user_conversation ON public.conversation_participants(user_id,conversation_id);
CREATE INDEX messages_sender ON public.messages(sender_id);
CREATE INDEX reports_institution_created ON public.reports(institution_id,created_at DESC);
CREATE INDEX reports_reporter_created ON public.reports(reporter_id,created_at DESC);
CREATE INDEX reports_property ON public.reports(property_id);
CREATE INDEX reports_post ON public.reports(post_id);
CREATE INDEX reports_reported_user ON public.reports(reported_user_id);
CREATE INDEX audit_actor ON public.audit_logs(actor_id);
CREATE INDEX audit_institution_created ON public.audit_logs(institution_id,created_at DESC);
CREATE FUNCTION public.connection_blocked(other_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.blocks WHERE (blocker_id=auth.uid() AND blocked_id=other_user) OR (blocked_id=auth.uid() AND blocker_id=other_user)) $$;
REVOKE ALL ON FUNCTION public.connection_blocked(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.connection_blocked(uuid) TO authenticated,service_role;
ALTER POLICY request_create ON public.roommate_requests WITH CHECK(sender_id=(select auth.uid()) AND status='pending' AND (select public.active_user()) AND NOT public.connection_blocked(recipient_id));
ALTER POLICY message_create ON public.messages WITH CHECK(sender_id=(select auth.uid()) AND public.in_conversation(conversation_id) AND (select public.active_user()) AND NOT EXISTS(SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id=messages.conversation_id AND cp.user_id<>(select auth.uid()) AND public.connection_blocked(cp.user_id)));
ALTER POLICY enquiry_create ON public.property_enquiries WITH CHECK(user_id=(select auth.uid()) AND (select public.active_user()) AND status='pending' AND EXISTS(SELECT 1 FROM public.properties p WHERE p.id=property_id AND p.status='approved' AND p.owner_id<>(select auth.uid()) AND NOT public.connection_blocked(p.owner_id)));
REVOKE UPDATE ON public.notifications FROM authenticated;
GRANT UPDATE(read_at) ON public.notifications TO authenticated;
REVOKE UPDATE ON public.conversation_participants FROM authenticated;
GRANT UPDATE(last_read_at) ON public.conversation_participants TO authenticated;
REVOKE UPDATE ON public.property_enquiries FROM authenticated;
GRANT UPDATE(status) ON public.property_enquiries TO authenticated;
CREATE FUNCTION public.validate_backend_record() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE p public.profiles; listing public.properties; inst uuid;
BEGIN
 IF TG_TABLE_NAME='profiles' THEN
  IF length(NEW.full_name)>150 OR length(coalesce(NEW.enrollment_number,''))>100 OR length(coalesce(NEW.course,''))>150 THEN RAISE EXCEPTION 'Profile fields are too long'; END IF;
 ELSIF TG_TABLE_NAME='student_profiles' THEN
  IF length(NEW.bio)>500 OR length(NEW.preferred_location)>250 THEN RAISE EXCEPTION 'Preferences are too long'; END IF;
 ELSIF TG_TABLE_NAME='owner_profiles' THEN
  IF length(NEW.business_name)>150 OR length(NEW.bio)>2000 THEN RAISE EXCEPTION 'Owner profile fields are too long'; END IF;
 ELSIF TG_TABLE_NAME='properties' THEN
  IF length(trim(NEW.name)) NOT BETWEEN 1 AND 150 OR length(trim(NEW.location)) NOT BETWEEN 1 AND 500 OR length(NEW.description)>10000 OR length(NEW.rules)>5000 OR cardinality(NEW.amenities)>50 THEN RAISE EXCEPTION 'Invalid property details'; END IF;
  NEW.updated_at=now();
 ELSIF TG_TABLE_NAME='room_sharing_posts' THEN
  IF NEW.total_rent<0 OR NEW.deposit<0 OR length(trim(NEW.location)) NOT BETWEEN 1 AND 500 OR length(NEW.description)>10000 OR length(NEW.preferences)>5000 OR cardinality(NEW.image_urls)>8 THEN RAISE EXCEPTION 'Invalid shared room details'; END IF;
 ELSIF TG_TABLE_NAME='rooms' THEN
  IF NEW.available_beds>NEW.capacity OR length(trim(NEW.name)) NOT BETWEEN 1 AND 150 THEN RAISE EXCEPTION 'Invalid room capacity or name'; END IF;
 ELSIF TG_TABLE_NAME='messages' THEN
  IF length(trim(NEW.content)) NOT BETWEEN 1 AND 4000 THEN RAISE EXCEPTION 'Message must contain 1 to 4000 characters'; END IF;
 ELSIF TG_TABLE_NAME='property_enquiries' THEN
  IF length(trim(NEW.message)) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Enquiry must contain 1 to 1000 characters'; END IF;
 ELSIF TG_TABLE_NAME='reports' THEN
  IF length(trim(NEW.reason)) NOT BETWEEN 1 AND 2000 OR num_nonnulls(NEW.property_id,NEW.post_id,NEW.reported_user_id)<>1 THEN RAISE EXCEPTION 'Choose one report target and provide a reason'; END IF;
 END IF;
 IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME IN ('student_profiles','owner_profiles') THEN
  IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role=CASE WHEN TG_TABLE_NAME='student_profiles' THEN 'student'::public.app_role ELSE 'owner'::public.app_role END) THEN RAISE EXCEPTION 'This account type cannot save this profile'; END IF;
 ELSIF TG_TABLE_NAME='verification_requests' THEN
  SELECT * INTO p FROM public.profiles WHERE id=auth.uid();
  IF NEW.institution_id IS DISTINCT FROM p.institution_id OR p.institution_id IS NULL THEN RAISE EXCEPTION 'Verification institution must match your profile'; END IF;
  IF NEW.document_path IS NOT NULL AND (split_part(NEW.document_path,'/',1)<>auth.uid()::text OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='verification-documents' AND name=NEW.document_path)) THEN RAISE EXCEPTION 'Verification document must be your own uploaded file'; END IF;
  NEW.enrollment_number=p.enrollment_number;
 ELSIF TG_TABLE_NAME='room_sharing_posts' THEN
  IF EXISTS(SELECT 1 FROM unnest(NEW.image_urls) path WHERE split_part(path,'/',1)<>auth.uid()::text OR split_part(path,'/',2)<>'sharing') THEN RAISE EXCEPTION 'Shared room photos must belong to you'; END IF;
 ELSIF TG_TABLE_NAME IN ('property_images','rooms') THEN
  SELECT * INTO listing FROM public.properties WHERE id=NEW.property_id;
  IF listing.owner_id IS DISTINCT FROM auth.uid() OR NOT public.active_user() THEN RAISE EXCEPTION 'Listing is not available'; END IF;
  IF listing.status NOT IN ('draft','pending') THEN RAISE EXCEPTION 'Submit property changes for review before changing photos or rooms'; END IF;
  IF TG_TABLE_NAME='property_images' THEN
   IF split_part(NEW.url,'/',1)<>auth.uid()::text OR split_part(NEW.url,'/',2)<>NEW.property_id::text THEN RAISE EXCEPTION 'Photo must belong to this listing and uploader'; END IF;
   IF TG_OP='INSERT' AND (SELECT count(*) FROM public.property_images WHERE property_id=NEW.property_id)>=8 THEN RAISE EXCEPTION 'A property can have at most 8 photos'; END IF;
  END IF;
 ELSIF TG_TABLE_NAME='reports' THEN
  IF NEW.property_id IS NOT NULL THEN SELECT institution_id INTO inst FROM public.properties WHERE id=NEW.property_id AND status='approved';
  ELSIF NEW.post_id IS NOT NULL THEN SELECT institution_id INTO inst FROM public.room_sharing_posts WHERE id=NEW.post_id AND status='approved';
  ELSE SELECT institution_id INTO inst FROM public.profiles WHERE id=NEW.reported_user_id AND institution_id=(SELECT institution_id FROM public.profiles WHERE id=auth.uid()); END IF;
  IF inst IS NULL THEN RAISE EXCEPTION 'Report target is not available'; END IF;
  NEW.institution_id=inst;
 END IF;
 IF TG_OP='UPDATE' THEN
  IF TG_TABLE_NAME='properties' AND NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN RAISE EXCEPTION 'Listing owner cannot change'; END IF;
  IF TG_TABLE_NAME='room_sharing_posts' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'Post owner cannot change'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_profile_record BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_student_record BEFORE INSERT OR UPDATE ON public.student_profiles FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_owner_record BEFORE INSERT OR UPDATE ON public.owner_profiles FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_verification_record BEFORE INSERT ON public.verification_requests FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_property_record BEFORE INSERT OR UPDATE ON public.properties FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_sharing_record BEFORE INSERT OR UPDATE ON public.room_sharing_posts FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_image_record BEFORE INSERT OR UPDATE ON public.property_images FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_room_record BEFORE INSERT OR UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_message_record BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_enquiry_record BEFORE INSERT OR UPDATE ON public.property_enquiries FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE TRIGGER validate_report_record BEFORE INSERT ON public.reports FOR EACH ROW EXECUTE FUNCTION public.validate_backend_record();
CREATE OR REPLACE FUNCTION public.can_request_student(target uuid,post uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles me JOIN public.user_roles r ON r.user_id=me.id JOIN public.profiles them ON them.id=target JOIN public.user_roles tr ON tr.user_id=them.id LEFT JOIN public.student_profiles sp ON sp.user_id=target WHERE me.id=auth.uid() AND r.role='student' AND tr.role='student' AND NOT me.suspended AND NOT them.suspended AND them.institution_id=me.institution_id AND ((post IS NULL AND them.verification_status='approved' AND sp.discoverable) OR (post IS NOT NULL AND EXISTS(SELECT 1 FROM public.room_sharing_posts p WHERE p.id=post AND p.user_id=target AND p.status='approved')))) $$;
CREATE OR REPLACE FUNCTION public.discover_students() RETURNS TABLE(user_id uuid,full_name text,avatar_url text,course text,academic_year text,budget_min numeric,budget_max numeric,preferred_location text,food text,lifestyle text,sleep_schedule text,sharing text,bio text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT p.id,p.full_name,p.avatar_url,p.course,p.academic_year,s.budget_min,s.budget_max,s.preferred_location,s.food,s.lifestyle,s.sleep_schedule,s.sharing,s.bio FROM public.profiles p JOIN public.student_profiles s ON s.user_id=p.id JOIN public.user_roles r ON r.user_id=p.id WHERE auth.uid() IS NOT NULL AND public.active_user() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='student') AND r.role='student' AND p.id<>auth.uid() AND p.verification_status='approved' AND NOT p.suspended AND s.discoverable AND p.institution_id=(SELECT institution_id FROM public.profiles WHERE id=auth.uid()) AND NOT public.connection_blocked(p.id) ORDER BY p.created_at DESC LIMIT 100 $$;
CREATE OR REPLACE FUNCTION public.moderate(target_table text,target_id uuid,decision text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE inst uuid; recipient uuid; v public.verification_requests; p public.profiles; state text; BEGIN IF decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF; IF target_table='properties' THEN SELECT institution_id,owner_id,status INTO inst,recipient,state FROM public.properties WHERE id=target_id FOR UPDATE; ELSIF target_table='verification_requests' THEN SELECT * INTO v FROM public.verification_requests WHERE id=target_id FOR UPDATE; inst=v.institution_id; recipient=v.user_id; state=v.status; SELECT * INTO p FROM public.profiles WHERE id=recipient FOR UPDATE; IF p.institution_id IS DISTINCT FROM inst OR p.enrollment_number IS DISTINCT FROM v.enrollment_number THEN RAISE EXCEPTION 'Profile changed; submit a new verification request'; END IF; ELSIF target_table='room_sharing_posts' THEN SELECT institution_id,user_id,status INTO inst,recipient,state FROM public.room_sharing_posts WHERE id=target_id FOR UPDATE; ELSE RAISE EXCEPTION 'Invalid target'; END IF; IF recipient IS NULL OR NOT public.is_admin(inst) THEN RAISE EXCEPTION 'Forbidden'; END IF; IF state<>'pending' THEN RAISE EXCEPTION 'Submission is no longer pending'; END IF; IF target_table='properties' THEN UPDATE public.properties SET status=decision WHERE id=target_id; ELSIF target_table='verification_requests' THEN UPDATE public.verification_requests SET status=decision WHERE id=target_id; UPDATE public.profiles SET verification_status=decision WHERE id=recipient; ELSE UPDATE public.room_sharing_posts SET status=decision WHERE id=target_id; END IF; INSERT INTO public.audit_logs(actor_id,institution_id,action,target_id) VALUES(auth.uid(),inst,target_table||' '||decision,target_id); INSERT INTO public.notifications(user_id,title) VALUES(recipient,'Your '||replace(target_table,'_',' ')||' was '||decision); END $$;
CREATE FUNCTION public.submit_verification(document text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p public.profiles; vid uuid; BEGIN SELECT * INTO p FROM public.profiles WHERE id=auth.uid() FOR UPDATE; IF p.id IS NULL OR p.suspended OR p.institution_id IS NULL THEN RAISE EXCEPTION 'Complete your active profile first'; END IF; IF document IS NOT NULL AND (split_part(document,'/',1)<>p.id::text OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='verification-documents' AND name=document)) THEN RAISE EXCEPTION 'Document must be your own uploaded file'; END IF; IF p.verification_status='approved' THEN RETURN NULL; END IF; UPDATE public.verification_requests SET status='rejected' WHERE user_id=p.id AND status='pending' AND (institution_id IS DISTINCT FROM p.institution_id OR enrollment_number IS DISTINCT FROM p.enrollment_number); SELECT id INTO vid FROM public.verification_requests WHERE user_id=p.id AND status='pending' AND institution_id=p.institution_id ORDER BY created_at DESC LIMIT 1 FOR UPDATE; IF vid IS NULL THEN INSERT INTO public.verification_requests(user_id,institution_id,document_path,enrollment_number) VALUES(p.id,p.institution_id,document,p.enrollment_number) RETURNING id INTO vid; ELSIF document IS NOT NULL THEN UPDATE public.verification_requests SET document_path=document WHERE id=vid; END IF; RETURN vid; END $$;
REVOKE ALL ON FUNCTION public.submit_verification(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_verification(text) TO authenticated;
CREATE FUNCTION public.my_conversations() RETURNS TABLE(conversation_id uuid,last_read_at timestamptz,name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT cp.conversation_id,cp.last_read_at,coalesce(nullif(p.full_name,''),'Conversation') FROM public.conversation_participants cp JOIN public.conversation_participants other ON other.conversation_id=cp.conversation_id AND other.user_id<>cp.user_id JOIN public.profiles p ON p.id=other.user_id WHERE cp.user_id=auth.uid() AND public.active_user() ORDER BY (SELECT coalesce(max(m.created_at),'-infinity'::timestamptz) FROM public.messages m WHERE m.conversation_id=cp.conversation_id) DESC LIMIT 100 $$;
REVOKE ALL ON FUNCTION public.my_conversations() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_conversations() TO authenticated;
