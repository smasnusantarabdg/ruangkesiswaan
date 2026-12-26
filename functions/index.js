const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const bcrypt = require("bcryptjs");
initializeApp();
const db = getFirestore();
const bucket = getStorage().bucket();

const defaults = {
 portal_title:"RUANG KESISWAAN", school_name:"SMAS NUSANTARA BANDUNG",
 eyebrow:"STUDENT AFFAIRS WORKSPACE", welcome_title:"Selamat Datang di Ruang Kesiswaan",
 welcome_body:"Ruang kerja digital untuk mengelola, memantau, dan mengembangkan aktivitas kesiswaan secara terarah, profesional, dan berkelanjutan.",
 welcome_quote:"Membangun karakter, menggerakkan perubahan, mengantarkan generasi menuju masa depan.",
 admin_display_name:"Tim Kesiswaan", admin_display_role:"Bidang Kesiswaan", school_year:"2026/2027",
 instagram_label:"Instagram Sekolah", instagram_url:"", instagram_handle:"@smasnusantara.bdg",
 website_label:"Website Resmi Sekolah", website_url:"", footer_tagline:"Disiplin • Berkarakter • Berprestasi",
 copyright_text:"© 2026 SMAS Nusantara Bandung. All Rights Reserved.", font_family:"Manrope",
 primary_color:"#173B68",accent_color:"#5B8CCB",highlight_color:"#C8DDF5",card_radius:"22",grid_columns:"4",
 app_zone_top:"60",app_zone_left:"14",app_zone_right:"14",welcome_top:"45",room_brightness:"44",
 app_layout_json:"{}",room_background_mobile:"",photo_layout_json:"{}",
 sound_enabled:"true",sound_volume:"14",entrance_enabled:"true",show_gallery:"true"
};
const defaultApps=[
 {id:"presensi",name:"PRESENSI-KU",description:"Riwayat dan analisis kehadiran siswa.",url:"",icon:"calendar-check",tint:"#DCEAFE",access:"PUBLIC",order:1,active:true},
 {id:"ruang",name:"PORTAL KESISWAAN",description:"Administrasi, program kerja, dan arsip Kesiswaan.",url:"",icon:"briefcase-business",tint:"#E8EEF8",access:"PASSWORD",order:2,active:true},
 {id:"opini",name:"STUDENT OPINI",description:"Aspirasi, masukan, dan suara siswa.",url:"",icon:"messages-square",tint:"#EEE8FB",access:"PUBLIC",order:3,active:true},
 {id:"update",name:"NUSANTARA UPDATE",description:"Informasi prestasi dan catatan pelanggaran siswa.",url:"",icon:"trophy",tint:"#F8ECDD",access:"PUBLIC",order:4,active:true}
];
function admin(context){if(!context.auth || context.auth.token.admin !== true) throw new HttpsError("permission-denied","Akses administrator diperlukan.");}
function unpack(data){return Array.isArray(data.args)?data.args:[];}
exports.getPortalBootstrap=onCall({region:"asia-southeast1"},async(req)=>{
 const [sessionToken]=unpack(req.data||{});
 const isAdmin=!!(req.auth&&req.auth.token.admin===true);
 const s=await db.doc("portal/settings").get();
 const a=await db.collection("apps").orderBy("order").get();
 const apps=(a.empty?defaultApps:a.docs.map(d=>d.data())).filter(x=>x.active).map(x=>({...x,url:x.access==="PASSWORD"&&!isAdmin?"":x.url}));
 return {ok:true,settings:{...defaults,...(s.exists?s.data():{})},apps,isAdmin,configured:true};
});
exports.savePortalSettings=onCall({region:"asia-southeast1"},async(req)=>{
 admin(req);const [token,payload]=unpack(req.data||{});if(!payload||typeof payload!=="object")throw new HttpsError("invalid-argument","Pengaturan tidak valid.");
 const clean={};for(const [k,v] of Object.entries(payload)){if(!(k in defaults))continue;let value=String(v??"").trim();if(k.endsWith("_url")&&value&&!/^https:\/\//i.test(value))throw new HttpsError("invalid-argument","URL wajib HTTPS.");clean[k]=value;}
 await db.doc("portal/settings").set(clean,{merge:true});return {ok:true,settings:{...defaults,...clean},message:"Pengaturan berhasil disimpan."};
});
exports.saveApplication=onCall({region:"asia-southeast1"},async(req)=>{admin(req);const [,a]=unpack(req.data||{});if(!a||!/^[\w-]{2,40}$/.test(a.id)||!a.name)throw new HttpsError("invalid-argument","Data aplikasi tidak valid.");if(a.url&&!/^https:\/\//i.test(a.url))throw new HttpsError("invalid-argument","URL harus HTTPS.");await db.collection("apps").doc(a.id).set({...a,updatedAt:FieldValue.serverTimestamp()},{merge:true});const snap=await db.collection("apps").orderBy("order").get();return {ok:true,apps:snap.docs.map(d=>d.data()),message:"Kartu aplikasi disimpan."};});
exports.addApplication=onCall({region:"asia-southeast1"},async(req)=>{admin(req);const id="app_"+Math.random().toString(36).slice(2,12);await db.collection("apps").doc(id).set({id,name:"Aplikasi Baru",description:"Deskripsi aplikasi",url:"",icon:"app-window",tint:"#E8EEF8",access:"PUBLIC",order:99,active:true});return {ok:true,id,apps:(await db.collection("apps").get()).docs.map(d=>d.data())};});
exports.deleteApplication=onCall({region:"asia-southeast1"},async(req)=>{admin(req);const [,id]=unpack(req.data||{});await db.collection("apps").doc(String(id)).delete();return {ok:true,apps:(await db.collection("apps").get()).docs.map(d=>d.data()),message:"Kartu dihapus dari portal."};});
exports.getProtectedApplicationUrl=onCall({region:"asia-southeast1"},async(req)=>{const [password]=unpack(req.data||{});const s=await db.doc("portal/security").get();const hash=s.get("modulePasswordHash");if(!hash||!await bcrypt.compare(String(password||""),hash))return {ok:false,message:"Password tidak sesuai."};const a=await db.collection("apps").doc("ruang").get();if(!a.exists||!a.get("url"))return {ok:false,message:"URL PORTAL KESISWAAN belum diatur."};return {ok:true,url:a.get("url")};});
exports.updatePortalModulePassword=onCall({region:"asia-southeast1"},async(req)=>{admin(req);const [,password]=unpack(req.data||{});if(String(password).length<8)throw new HttpsError("invalid-argument","Password minimal 8 karakter.");await db.doc("portal/security").set({modulePasswordHash:await bcrypt.hash(String(password),12)},{merge:true});return {ok:true,message:"Password modul diperbarui."};});
exports.changeAdminPassword=onCall({region:"asia-southeast1"},async(req)=>{admin(req);throw new HttpsError("failed-precondition","Ganti password administrator dilakukan melalui Firebase Authentication.");});
exports.savePortalAsset=onCall({region:"asia-southeast1"},async(req)=>{admin(req);const [,key,b64,mime,name]=unpack(req.data||{});if(!/^(image\/(png|jpeg|webp))$/.test(String(mime)))throw new HttpsError("invalid-argument","Format gambar tidak didukung.");const bytes=Buffer.from(String(b64||""),"base64");if(!bytes.length||bytes.length>4*1024*1024)throw new HttpsError("invalid-argument","Ukuran gambar maksimal 4 MB.");const safe=String(key).replace(/[^a-zA-Z0-9_:-]/g,"_");const file=bucket.file("portal-assets/"+safe);await file.save(bytes,{metadata:{contentType:mime,metadata:{originalName:String(name||"asset")}}});await file.makePublic();const url=`https://storage.googleapis.com/${bucket.name}/${file.name}`;if(String(key).startsWith("app:")){const id=String(key).slice(4);await db.collection("apps").doc(id).set({logoUrl:url},{merge:true});}else await db.doc("portal/settings").set({[key]:url},{merge:true});return {ok:true,url,message:"Aset diunggah."};});
exports.deletePortalAsset=onCall({region:"asia-southeast1"},async(req)=>{admin(req);const [,key]=unpack(req.data||{});const safe=String(key).replace(/[^a-zA-Z0-9_:-]/g,"_");await bucket.file("portal-assets/"+safe).delete({ignoreNotFound:true});if(String(key).startsWith("app:"))await db.collection("apps").doc(String(key).slice(4)).set({logoUrl:""},{merge:true});else await db.doc("portal/settings").set({[key]:""},{merge:true});return {ok:true,message:"Aset dihapus."};});
exports.getPortalAsset=onCall({region:"asia-southeast1"},async(req)=>{const [key]=unpack(req.data||{});const safe=String(key).replace(/[^a-zA-Z0-9_:-]/g,"_");const [exists]=await bucket.file("portal-assets/"+safe).exists();if(!exists)return {ok:false};const [url]=await bucket.file("portal-assets/"+safe).getSignedUrl({action:"read",expires:Date.now()+3600000});return {ok:true,dataUrl:url};});
