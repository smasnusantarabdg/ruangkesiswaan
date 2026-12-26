/* RUANG KESISWAAN — Supabase API adapter
 * Uses the Supabase browser SDK loaded by index.html.
 * Never place a service_role/secret key in this file.
 */
(function () {
  "use strict";
  const cfg = window.RK_SUPABASE_CONFIG;
  if (!cfg || !window.supabase || !window.supabase.createClient) {
    console.error("Supabase belum siap: periksa konfigurasi dan SDK.");
    return;
  }

  const client = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const SETTINGS_ASSETS = new Set([
    "school_logo", "admin_photo", "principal_photo", "teachers_photo",
    "room_background", "room_background_mobile", "instagram_banner", "website_banner"
  ]);
  const SETTINGS_DEFAULTS = {
    portal_title:"RUANG KESISWAAN", school_name:"SMAS NUSANTARA BANDUNG",
    eyebrow:"STUDENT AFFAIRS WORKSPACE", welcome_title:"Selamat Datang di Ruang Kesiswaan",
    welcome_body:"Ruang kerja digital untuk mengelola, memantau, dan mengembangkan aktivitas kesiswaan secara terarah, profesional, dan berkelanjutan.",
    welcome_quote:"Membangun karakter, menggerakkan perubahan, mengantarkan generasi menuju masa depan.",
    admin_display_name:"Tim Kesiswaan", admin_display_role:"Bidang Kesiswaan", school_year:"2026/2027",
    instagram_label:"Instagram Sekolah", instagram_url:"", instagram_handle:"@smasnusantara.bdg",
    website_label:"Website Resmi Sekolah", website_url:"",
    footer_tagline:"Disiplin • Berkarakter • Berprestasi",
    copyright_text:"© 2026 SMAS Nusantara Bandung. All Rights Reserved.",
    font_family:"Manrope", primary_color:"#173B68", accent_color:"#5B8CCB",
    highlight_color:"#C8DDF5", card_radius:"22", grid_columns:"4",
    app_zone_top:"60", app_zone_left:"14", app_zone_right:"14", welcome_top:"45",
    room_brightness:"44", app_layout_json:"{}", room_background_mobile:"",
    photo_layout_json:'{"principal":{"x":16.9,"y":20.7,"w":6.05,"h":18.4,"zoom":1,"focusX":50,"focusY":48},"admin":{"x":25.85,"y":20.7,"w":6.05,"h":18.4,"zoom":1,"focusX":50,"focusY":48},"teachers":{"x":68,"y":21.7,"w":16.9,"h":16.9,"zoom":1,"focusX":50,"focusY":50}}',
    sound_enabled:"true", sound_volume:"14", entrance_enabled:"true", show_gallery:"true",
    admin_photo_caption:"Kesiswaan", principal_photo_caption:"Kepala Sekolah",
    teachers_photo_caption:"Guru-Guru SMAS Nusantara"
  };

  function fail(error) { throw new Error(error && error.message ? error.message : String(error || "Terjadi kesalahan.")); }
  async function currentAdmin() {
    const { data:{session}, error } = await client.auth.getSession();
    if (error) fail(error);
    if (!session) return { session:null, isAdmin:false };
    const { data:{user}, error:userError } = await client.auth.getUser();
    if (userError) fail(userError);
    return { session, user, isAdmin:user?.app_metadata?.role === "admin" };
  }
  async function readSettings() {
    const { data, error } = await client.from("portal_settings").select("key,value");
    if (error) fail(error);
    const out = {...SETTINGS_DEFAULTS};
    (data || []).forEach(row => { out[row.key] = row.value == null ? "" : String(row.value); });
    return out;
  }
  async function readApps(isAdmin) {
    const { data, error } = await client.from("portal_apps").select("*").order("sort_order",{ascending:true});
    if (error) fail(error);
    return (data || []).filter(a => a.active || isAdmin).map(a => ({
      id:a.id, name:a.name, description:a.description || "", url:(a.access === "PASSWORD" && !isAdmin) ? "" : (a.url || ""),
      logoPath:a.logo_path || "", icon:a.icon || "app-window", tint:a.tint || "#E8EEF8",
      access:String(a.access || "PUBLIC").toUpperCase(), order:Number(a.sort_order || 0), active:!!a.active
    }));
  }
  async function getPortalBootstrap() {
    const auth = await currentAdmin();
    const [settings, apps] = await Promise.all([readSettings(), readApps(auth.isAdmin)]);
    return {ok:true,settings,apps,isAdmin:auth.isAdmin,configured:true};
  }
  async function savePortalSettings(payload) {
    const auth = await currentAdmin();
    if (!auth.isAdmin) return {ok:false,message:"Sesi administrator tidak valid."};
    const rows = Object.entries(payload || {}).map(([key,value]) => ({key,value:String(value == null ? "" : value),updated_at:new Date().toISOString()}));
    if (rows.length) {
      const {error} = await client.from("portal_settings").upsert(rows,{onConflict:"key"});
      if (error) fail(error);
    }
    return {ok:true,settings:await readSettings(),message:"Pengaturan portal berhasil disimpan."};
  }
  async function saveApplication(app) {
    const auth = await currentAdmin();
    if (!auth.isAdmin) return {ok:false,message:"Sesi administrator tidak valid."};
    const {data:old,error:oldError}=await client.from("portal_apps").select("logo_path").eq("id",app.id).maybeSingle();
    if(oldError) fail(oldError);
    const row={
      id:String(app.id),name:String(app.name || "").trim(),description:String(app.description || ""),
      url:String(app.url || ""),logo_path:old?.logo_path || "",icon:String(app.icon || "app-window"),
      tint:/^#[0-9a-f]{6}$/i.test(String(app.tint || ""))?app.tint:"#E8EEF8",
      access:app.access === "PASSWORD"?"PASSWORD":"PUBLIC",
      sort_order:Number(app.order)||1,active:!!app.active,updated_at:new Date().toISOString()
    };
    if(!row.name) return {ok:false,message:"Nama aplikasi wajib diisi."};
    if(row.url && !/^https:\/\//i.test(row.url)) return {ok:false,message:"URL aplikasi harus menggunakan https://"};
    const {error}=await client.from("portal_apps").upsert(row,{onConflict:"id"});
    if(error) fail(error);
    return {ok:true,apps:await readApps(true),message:"Kartu aplikasi berhasil disimpan."};
  }
  async function addApplication() {
    const auth=await currentAdmin(); if(!auth.isAdmin) return {ok:false,message:"Sesi administrator tidak valid."};
    const id="app_"+crypto.randomUUID().replace(/-/g,"").slice(0,10);
    const {data:apps,error:readError}=await client.from("portal_apps").select("sort_order");
    if(readError) fail(readError);
    const order=Math.max(0,...(apps||[]).map(x=>Number(x.sort_order)||0))+1;
    const {error}=await client.from("portal_apps").insert({id,name:"Aplikasi Baru",description:"Deskripsi aplikasi",url:"",logo_path:"",icon:"app-window",tint:"#E8EEF8",access:"PUBLIC",sort_order:order,active:true});
    if(error) fail(error);
    return {ok:true,id,apps:await readApps(true)};
  }
  async function deleteApplication(id) {
    const auth=await currentAdmin(); if(!auth.isAdmin) return {ok:false,message:"Sesi administrator tidak valid."};
    const {data:app,error:readError}=await client.from("portal_apps").select("logo_path").eq("id",id).maybeSingle();
    if(readError) fail(readError);
    if(app?.logo_path) await client.storage.from("portal-assets").remove([app.logo_path]);
    const {error}=await client.from("portal_apps").delete().eq("id",id);
    if(error) fail(error);
    await client.from("portal_assets").delete().eq("asset_key","app:"+id);
    return {ok:true,apps:await readApps(true),message:"Kartu aplikasi dihapus dari portal. Aplikasi dan databasenya tidak dihapus."};
  }
  async function getAssetUrl(key) {
    const {data,error}=await client.from("portal_assets").select("storage_path").eq("asset_key",key).maybeSingle();
    if(error) fail(error);
    if(!data?.storage_path) return {ok:false};
    const {data:{publicUrl}}=client.storage.from("portal-assets").getPublicUrl(data.storage_path);
    return {ok:true,dataUrl:publicUrl};
  }
  async function savePortalAsset(key,base64Data,mimeType,originalName) {
    const auth=await currentAdmin(); if(!auth.isAdmin) return {ok:false,message:"Sesi administrator tidak valid."};
    const appMatch=String(key).match(/^app:([a-zA-Z0-9_-]{2,40})$/);
    if(!SETTINGS_ASSETS.has(key) && !appMatch) return {ok:false,message:"Jenis aset tidak diizinkan."};
    if(!["image/png","image/jpeg","image/webp"].includes(String(mimeType).toLowerCase())) return {ok:false,message:"Format gambar harus PNG, JPG, atau WEBP."};
    const binary=atob(base64Data); const bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
    if(bytes.byteLength>4*1024*1024) return {ok:false,message:"Ukuran gambar maksimal 4 MB."};
    const {data:old,error:oldError}=await client.from("portal_assets").select("storage_path").eq("asset_key",key).maybeSingle();
    if(oldError) fail(oldError);
    const safeKey=String(key).replace(/[^a-zA-Z0-9_-]/g,"_");
    const ext=mimeType==="image/png"?"png":mimeType==="image/jpeg"?"jpg":"webp";
    const path=safeKey+"/"+crypto.randomUUID()+"."+ext;
    const {error:uploadError}=await client.storage.from("portal-assets").upload(path,new Blob([bytes],{type:mimeType}),{contentType:mimeType,upsert:false,cacheControl:"3600"});
    if(uploadError) fail(uploadError);
    const {error:metaError}=await client.from("portal_assets").upsert({asset_key:key,storage_path:path,mime_type:mimeType,updated_at:new Date().toISOString()},{onConflict:"asset_key"});
    if(metaError){await client.storage.from("portal-assets").remove([path]);fail(metaError);}
    if(SETTINGS_ASSETS.has(key)){
      const {error}=await client.from("portal_settings").upsert({key,value:path,updated_at:new Date().toISOString()},{onConflict:"key"});
      if(error) fail(error);
    } else {
      const {error}=await client.from("portal_apps").update({logo_path:path,updated_at:new Date().toISOString()}).eq("id",appMatch[1]);
      if(error) fail(error);
    }
    if(old?.storage_path) await client.storage.from("portal-assets").remove([old.storage_path]);
    const {data:{publicUrl}}=client.storage.from("portal-assets").getPublicUrl(path);
    return {ok:true,url:publicUrl,message:"Aset berhasil diunggah dan disimpan."};
  }
  async function deletePortalAsset(key) {
    const auth=await currentAdmin(); if(!auth.isAdmin) return {ok:false,message:"Sesi administrator tidak valid."};
    const {data:old,error:oldError}=await client.from("portal_assets").select("storage_path").eq("asset_key",key).maybeSingle();
    if(oldError) fail(oldError);
    if(old?.storage_path){const {error}=await client.storage.from("portal-assets").remove([old.storage_path]);if(error) fail(error);}
    const {error:metaError}=await client.from("portal_assets").delete().eq("asset_key",key);
    if(metaError) fail(metaError);
    if(SETTINGS_ASSETS.has(key)){
      const {error}=await client.from("portal_settings").upsert({key,value:"",updated_at:new Date().toISOString()},{onConflict:"key"});
      if(error) fail(error);
    } else {
      const m=String(key).match(/^app:([a-zA-Z0-9_-]{2,40})$/);
      if(m){const {error}=await client.from("portal_apps").update({logo_path:"",updated_at:new Date().toISOString()}).eq("id",m[1]);if(error) fail(error);}
    }
    return {ok:true,message:"Aset dihapus dari portal."};
  }
  async function updatePortalModulePassword(password) {
    const {data,error}=await client.rpc("update_portal_module_password",{p_password:String(password||"")});
    if(error) fail(error); return data;
  }
  async function getProtectedApplicationUrl(password) {
    const {data,error}=await client.rpc("verify_portal_module_password",{p_password:String(password||"")});
    if(error) fail(error); return data;
  }
  async function changeAdminPassword(currentPassword,newPassword) {
    const {data:{user},error:userError}=await client.auth.getUser(); if(userError) fail(userError);
    if(!user?.email) return {ok:false,message:"Sesi administrator tidak ditemukan."};
    const {error:verifyError}=await client.auth.signInWithPassword({email:user.email,password:String(currentPassword||"")});
    if(verifyError) return {ok:false,message:"Password lama tidak sesuai."};
    if(String(newPassword||"").length<12) return {ok:false,message:"Password administrator baru minimal 12 karakter."};
    const {error}=await client.auth.updateUser({password:String(newPassword)});
    if(error) fail(error);
    return {ok:true,message:"Password administrator diperbarui. Silakan masuk kembali."};
  }

  async function call(method,args) {
    args=Array.isArray(args)?args:[];
    switch(method){
      case "adminLogin": {
        const {data,error}=await client.auth.signInWithPassword({email:String(args[0]||"").trim(),password:String(args[1]||"")});
        if(error) return {ok:false,message:"Email atau password administrator tidak sesuai."};
        if(data.user?.app_metadata?.role!=="admin"){await client.auth.signOut();return {ok:false,message:"Akun ini belum memiliki hak akses ADMIN."};}
        return {ok:true,token:data.session.access_token,message:"Login administrator berhasil."};
      }
      case "adminLogout": {const {error}=await client.auth.signOut();if(error) fail(error);return {ok:true};}
      case "getPortalBootstrap": return await getPortalBootstrap();
      case "savePortalSettings": return await savePortalSettings(args[1]||{});
      case "saveApplication": return await saveApplication(args[1]||{});
      case "addApplication": return await addApplication();
      case "deleteApplication": return await deleteApplication(args[1]);
      case "getProtectedApplicationUrl": return await getProtectedApplicationUrl(args[0]);
      case "updatePortalModulePassword": return await updatePortalModulePassword(args[1]);
      case "changeAdminPassword": return await changeAdminPassword(args[1],args[2]);
      case "savePortalAsset": return await savePortalAsset(args[1],args[2],args[3],args[4]);
      case "deletePortalAsset": return await deletePortalAsset(args[1]);
      case "getPortalAsset": return await getAssetUrl(args[0]);
      default: throw new Error("Fungsi API tidak dikenal: "+method);
    }
  }
  window.RK_API={call,client};
})();
