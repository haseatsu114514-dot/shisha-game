import { CLOUD_SAVE_CONFLICT } from "./cloud-save-sync.js";

// クラウド保存を使う端末だけで読み込む（タイトルで開いたとき・Google でログインした端末がセーブしたとき・CLS02）。
// すべて同じ版の Firebase Web SDK を使う。
const SDK_BASE = "https://www.gstatic.com/firebasejs/12.12.0/";

export async function connectCloudSave(config) {
  const [appSdk, authSdk, dbSdk] = await Promise.all(
    ["app", "auth", "firestore"].map(name => import(`${SDK_BASE}firebase-${name}.js`)),
  );
  const app = appSdk.initializeApp(config, "suien-cloud-save");
  const auth = authSdk.getAuth(app);
  const db = dbSdk.getFirestore(app);
  const saveRef = uid => dbSdk.doc(db, "gameSaves", uid);
  await auth.authStateReady();
  return {
    async signIn() {
      const provider = new authSdk.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      // 以前のゲスト（匿名）は Google に連携して、同じ所に残ったセーブを引き継ぐ。新しいゲストは作らない（CLS01）
      const guest = auth.currentUser;
      if (!guest?.isAnonymous) {
        await authSdk.signInWithPopup(auth, provider);
        return;
      }
      try {
        await authSdk.linkWithPopup(guest, provider);
      } catch (error) {
        if (error.code !== "auth/credential-already-in-use") throw error;
        const credential = authSdk.GoogleAuthProvider.credentialFromError(error);
        if (!credential) throw error;
        await authSdk.signInWithCredential(auth, credential);
      }
    },
    signOut: () => authSdk.signOut(auth),
    onUser: listener => authSdk.onAuthStateChanged(auth, listener),
    currentUser: () => auth.currentUser,
    async read(uid) {
      const snapshot = await dbSdk.getDocFromServer(saveRef(uid));
      return snapshot.exists() ? snapshot.data() : null;
    },
    write(uid, expectedRevision, contents) {
      const ref = saveRef(uid);
      return dbSdk.runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        const revision = snapshot.exists() ? snapshot.data().revision : 0;
        if (revision !== expectedRevision) throw new Error(CLOUD_SAVE_CONFLICT);
        const next = revision + 1;
        transaction.set(ref, { ...contents, revision: next, updatedAt: dbSdk.serverTimestamp() });
        return next;
      });
    },
  };
}
