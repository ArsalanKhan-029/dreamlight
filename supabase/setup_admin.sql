-- Dreamlight — one-time admin user setup
-- Run ONCE in the Supabase SQL editor (or via a server-side script with the service_role key).
-- Username "dreamlight" maps to this internal email; the password is entered by the owner,
-- never stored in the front end. Change the password after launch from the admin dashboard.
--
-- If a user with this email already exists, only the password is updated.
--
-- IMPORTANT: uses auth.encode() (scrypt) because Supabase Auth only verifies scrypt,
-- not bcrypt. Running this file with 'bf'/crypt() would LOCK the account out of login.

do $$
declare
  v_uid uuid;
  v_email text := 'dreamlight.theatre@gmail.com';
  v_password text := 'dream@light';
begin
  select id into v_uid from auth.users where email = v_email limit 1;

  if v_uid is null then
    v_uid := gen_random_uuid();
    insert into auth.users (
      id, instance_id, aud, role, email,
      encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) values (
      v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_email,
      auth.encode(v_password), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"username":"dreamlight"}'::jsonb,
      now(), now()
    );
  else
    -- update password with scrypt (auth.encode) so Supabase Auth can verify it
    update auth.users
       set encrypted_password = auth.encode(v_password),
           email_confirmed_at = coalesce(email_confirmed_at, now()),
           updated_at = now()
     where id = v_uid;
  end if;

  -- ensure an identity record ties the email to the user
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), v_uid,
         jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
         'email', v_uid::text, now(), now(), now()
  where not exists (
    select 1 from auth.identities i where i.user_id = v_uid and i.provider = 'email'
  );

  raise notice 'Admin user ready: % (uid %)', v_email, v_uid;
end;
$$;
