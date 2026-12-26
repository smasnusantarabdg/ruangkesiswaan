import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const functions = getFunctions(app, "asia-southeast1");
const callable = name => httpsCallable(functions, name);

const map = {
  getPortalBootstrap: "getPortalBootstrap",
  savePortalSettings: "savePortalSettings",
  saveApplication: "saveApplication",
  addApplication: "addApplication",
  deleteApplication: "deleteApplication",
  getProtectedApplicationUrl: "getProtectedApplicationUrl",
  updatePortalModulePassword: "updatePortalModulePassword",
  changeAdminPassword: "changeAdminPassword",
  savePortalAsset: "savePortalAsset",
  deletePortalAsset: "deletePortalAsset",
  getPortalAsset: "getPortalAsset"
};

async function call(method, args) {
  if (method === "adminLogin") {
    const [email, password] = args;
    const credential = await signInWithEmailAndPassword(auth, String(email), String(password));
    const token = await credential.user.getIdToken();
    sessionStorage.setItem("rk_firebase_admin", "1");
    return { ok: true, token, expiresIn: 3600, message: "Login administrator berhasil." };
  }
  if (method === "adminLogout") {
    await signOut(auth);
    sessionStorage.removeItem("rk_firebase_admin");
    return { ok: true };
  }
  const target = map[method];
  if (!target) throw new Error("Fungsi API tidak dikenal: " + method);
  const result = await callable(target)({ args });
  return result.data;
}
window.RK_API = { call };
