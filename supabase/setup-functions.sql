-- RUANG KESISWAAN: secure PORTAL KESISWAAN password functions
-- Run this entire script in Supabase SQL Editor as project owner.

create extension if not exists pgcrypto with schema extensions;

-- Only an authenticated administrator (app_metadata.role = 'admin') may change the module password.
create or replace function public.update_portal_module_password(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Akses administrator diperlukan.';
  end if;
  if p_password is null or length(p_password) < 8 then
    raise exception 'Password minimal 8 karakter.';
  end if;

  insert into public.portal_secrets (id, module_password_hash, updated_at)
  values (1, extensions.crypt(p_password, extensions.gen_salt('bf')), now())
  on conflict (id) do update
    set module_password_hash = excluded.module_password_hash,
        updated_at = now();

  return jsonb_build_object('ok', true, 'message', 'Password akses PORTAL KESISWAAN berhasil diperbarui.');
end;
$$;

-- Public users may submit a password for verification, but never receive the stored hash.
create or replace function public.verify_portal_module_password(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  stored_hash text;
  target_url text;
begin
  select module_password_hash into stored_hash
  from public.portal_secrets where id = 1;

  if stored_hash is null or p_password is null
     or extensions.crypt(p_password, stored_hash) <> stored_hash then
    return jsonb_build_object('ok', false, 'message', 'Password PORTAL KESISWAAN tidak sesuai.');
  end if;

  select url into target_url
  from public.portal_apps
  where id = 'ruang' and active = true
  limit 1;

  if target_url is null or target_url !~* '^https://' then
    return jsonb_build_object('ok', false, 'message', 'Link PORTAL KESISWAAN belum diatur oleh administrator.');
  end if;

  return jsonb_build_object('ok', true, 'url', target_url);
end;
$$;

revoke all on function public.update_portal_module_password(text) from public, anon;
grant execute on function public.update_portal_module_password(text) to authenticated;

revoke all on function public.verify_portal_module_password(text) from public;
grant execute on function public.verify_portal_module_password(text) to anon, authenticated;
